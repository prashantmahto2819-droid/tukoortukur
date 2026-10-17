import type { Payload, PayloadRequest } from 'payload'
import type { SlideData, SliderData, SlideImg } from './sliderTypes'
import { articlePath, imgSrc, imgSrcSet } from './utils'

type Lang = 'hi' | 'en'
type Any = Record<string, any>

const idOf = (v: any): number | string | null => (v == null || v === '' ? null : typeof v === 'object' ? (v.id ?? null) : v)
const str = (v: any) => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
const pick = <T extends string>(v: any, allowed: readonly T[], d: T): T => (allowed.includes(v) ? v : d)

const ASPECTS: Record<string, string> = { wide: '21 / 9', banner: '3 / 1', video: '16 / 9', classic: '4 / 3', hero: 'hero' }
const M_ASPECTS: Record<string, string> = { portrait: '4 / 5', square: '1 / 1', video: '16 / 9', story: '9 / 16' }

const toImg = (m: Any | undefined, alt?: string): SlideImg | undefined => {
  if (!m?.url) return undefined
  return {
    src: imgSrc(m, 1600) || m.url,
    srcSet: imgSrcSet(m, [480, 800, 1200, 1600]),
    w: m.width,
    h: m.height,
    alt: alt || m.alt || '',
  }
}

/** Load documents by id in one query each (uploads and articles in slides may be ids or objects). */
async function loadById(payload: Payload, collection: 'media' | 'articles', ids: (number | string)[], lang: Lang, req?: PayloadRequest) {
  const map = new Map<string, Any>()
  const unique = [...new Set(ids.map(String))]
  if (!unique.length) return map
  const res = await payload.find({
    collection,
    where: { id: { in: unique } },
    limit: unique.length,
    depth: 1,
    locale: lang,
    pagination: false,
    overrideAccess: true,
    req,
  })
  for (const d of res.docs as Any[]) map.set(String(d.id), d)
  return map
}

const fromArticle = (a: Any, lang: Lang, key: string): SlideData => {
  const cat = a.category && typeof a.category === 'object' ? a.category : null
  return {
    id: key,
    img: toImg(a.heroImage, a.title),
    mImg: a.heroImage?.url ? { src: imgSrc(a.heroImage, 800) || a.heroImage.url } : undefined,
    thumb: a.heroImage?.url ? imgSrc(a.heroImage, 320) || a.heroImage.url : undefined,
    badge: cat?.name,
    title: a.title,
    text: a.excerpt,
    href: articlePath(a, lang),
    buttons: [],
  }
}

/**
 * Turns a slider document (saved, or unsaved form data from the live preview) into plain props
 * for the <Slider> component: images resolved to resized URLs, article slides filled in.
 */
export async function resolveSlider(
  payload: Payload,
  s: Any,
  lang: Lang,
  req?: PayloadRequest,
  opts: { preview?: boolean } = {},
): Promise<SliderData | null> {
  if (!s) return null
  const source = pick(s.source, ['manual', 'latest', 'featured', 'trending', 'category'] as const, 'manual')
  let slides: SlideData[] = []

  if (source === 'manual') {
    const rows: Any[] = Array.isArray(s.slides) ? s.slides : []
    const mediaIds: (number | string)[] = []
    const articleIds: (number | string)[] = []
    for (const r of rows) {
      for (const k of ['image', 'mobileImage', 'video']) {
        const v = r?.[k]
        if (v && typeof v !== 'object') mediaIds.push(v)
      }
      if (r?.kind === 'article' && idOf(r.article) != null) articleIds.push(idOf(r.article)!)
    }
    const [media, articles] = await Promise.all([
      loadById(payload, 'media', mediaIds, lang, req),
      loadById(payload, 'articles', articleIds, lang, req),
    ])
    const m = (v: any): Any | undefined => (v && typeof v === 'object' ? v : v != null ? media.get(String(v)) : undefined)

    rows.forEach((r, i) => {
      const key = String(r?.id || i)
      const buttons: SlideData['buttons'] = []
      if (str(r?.buttonText) && str(r?.buttonLink)) buttons.push({ label: r.buttonText.trim(), href: r.buttonLink.trim() })
      if (str(r?.button2Text) && str(r?.button2Link)) buttons.push({ label: r.button2Text.trim(), href: r.button2Link.trim(), alt: true })

      if (r?.kind === 'article') {
        const a = articles.get(String(idOf(r.article)))
        // Public pages only link to stories that are published and whose publish time has come
        const notYet = a?.publishedAt && new Date(a.publishedAt).getTime() > Date.now()
        if (!a || (!opts.preview && (a._status !== 'published' || notYet))) return
        const base = fromArticle(a, lang, key)
        const img = m(r.image)
        slides.push({
          ...base,
          img: toImg(img, a.title) || base.img,
          badge: str(r.badge) || base.badge,
          title: str(r.title) || base.title,
          text: str(r.text) || base.text,
          buttons,
        })
        return
      }
      const img = m(r?.image)
      const mob = m(r?.mobileImage)
      const vid = m(r?.video)
      if (!img && !vid) return
      slides.push({
        id: key,
        img: toImg(img, str(r?.title)),
        mImg: mob?.url ? { src: imgSrc(mob, 800) || mob.url } : img?.url ? { src: imgSrc(img, 800) || img.url } : undefined,
        thumb: img?.url ? imgSrc(img, 320) || img.url : undefined,
        video: vid?.url && String(vid.mimeType || '').startsWith('video') ? vid.url : undefined,
        badge: str(r?.badge),
        title: str(r?.title),
        text: str(r?.text),
        href: !buttons.length ? str(r?.buttonLink) : undefined,
        buttons,
      })
    })
  } else {
    const count = Math.min(10, Math.max(2, Number(s.count) || 5))
    const and: Any[] = [
      { _status: { equals: 'published' } },
      { or: [{ publishedAt: { less_than_equal: new Date().toISOString() } }, { publishedAt: { exists: false } }] },
    ]
    let sort = '-publishedAt'
    if (source === 'featured') and.push({ isFeatured: { equals: true } })
    if (source === 'trending') {
      and.push({ publishedAt: { greater_than: new Date(Date.now() - 72 * 3600 * 1000).toISOString() } })
      sort = '-views'
    }
    if (source === 'category' && idOf(s.category) != null) and.push({ category: { equals: idOf(s.category) } })
    const res = await payload.find({
      collection: 'articles',
      where: { and },
      sort,
      limit: count,
      depth: 1,
      locale: lang,
      overrideAccess: true,
      req,
      select: { title: true, slug: true, excerpt: true, heroImage: true, category: true, publishedAt: true },
    })
    slides = (res.docs as Any[]).map((a, i) => fromArticle(a, lang, `a${a.id}-${i}`))
  }

  const accent = /^#[0-9a-f]{3,8}$/i.test(String(s.accent || '')) ? String(s.accent) : '#e1262d'
  return {
    id: String(s.id ?? 'preview'),
    name: str(s.name) || 'Slider',
    effect: pick(s.effect, ['slide', 'fade', 'kenburns', 'cards'] as const, 'slide'),
    aspect: ASPECTS[s.aspect] || ASPECTS.video,
    mAspect: M_ASPECTS[s.mAspect] || M_ASPECTS.portrait,
    autoplay: s.autoplay !== false,
    interval: Math.min(20, Math.max(2, Number(s.interval) || 5)),
    speed: Math.min(2000, Math.max(200, Number(s.speed) || 700)),
    arrows: s.arrows !== false,
    dots: s.dots !== false,
    progress: s.progress !== false,
    thumbs: Boolean(s.thumbs),
    counter: Boolean(s.counter),
    loop: s.loop !== false,
    pauseOnHover: s.pauseOnHover !== false,
    textPos: pick(s.textPos, ['bottom-left', 'bottom-center', 'center', 'middle-left'] as const, 'bottom-left'),
    overlay: pick(s.overlay, ['none', 'soft', 'dark', 'gradient', 'brand'] as const, 'gradient'),
    textAnim: pick(s.textAnim, ['rise', 'fade', 'zoom', 'none'] as const, 'rise'),
    rounded: s.rounded !== false,
    accent,
    slides,
  }
}
