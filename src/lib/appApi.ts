/**
 * Data for the Android app (android/): the same published news the site shows, as small JSON.
 * Read-only and public — nothing here that the website does not already show to every reader
 * (no staff details beyond name / designation, no drafts, no comments, no reader data).
 */
import type { Where } from 'payload'
import { getPayload } from './payload'
import { memo } from './queries'
import { absUrl, articlePath, catOf, imgSrc, mediaOf, youtubeId } from './utils'
import { tidyMarkdown } from './lexical'
import { verdictOf } from './fact'
import { panchang } from './panchang'
import { getWeather, symbol } from './weather'
import { getKundali } from './kundali'

export type Lang = 'hi' | 'en'
const and = (...w: (Where | undefined)[]): Where => ({ and: w.filter(Boolean) as Where[] })
const nowMinute = () => new Date(Math.ceil((Date.now() + 1) / 60000) * 60000).toISOString()
const LIVE = (): Where => and({ _status: { equals: 'published' } }, { or: [{ publishedAt: { less_than_equal: nowMinute() } }, { publishedAt: { exists: false } }] })

const CARD = { title: true, slug: true, excerpt: true, heroImage: true, category: true, publishedAt: true, isBreaking: true, readingTime: true, videoUrl: true, location: true, isSponsored: true } as const

const img = (m: any, w: number) => {
  const s = imgSrc(m, w) || mediaOf(m)?.url
  return s ? absUrl(s) : ''
}

export const card = (a: any, lang: Lang) => {
  const c = catOf(a.category)
  const yt = youtubeId(a.videoUrl)
  return {
    id: a.id,
    slug: a.slug,
    title: a.title || '',
    excerpt: a.excerpt || '',
    cat: c ? { slug: c.slug, name: c.name, color: c.color || '#0A4BA0' } : null,
    img: img(a.heroImage, 800) || (yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : ''),
    thumb: img(a.heroImage, 320) || (yt ? `https://i.ytimg.com/vi/${yt}/mqdefault.jpg` : ''),
    at: a.publishedAt || a.createdAt || null,
    breaking: !!a.isBreaking,
    video: !!a.videoUrl,
    loc: a.location || '',
    mins: a.readingTime || 0,
    sponsored: !!a.isSponsored,
    url: absUrl(articlePath(a, lang)),
  }
}

const list = async (lang: Lang, where: Where | undefined, limit: number, page = 1, sort = '-publishedAt') => {
  const payload = await getPayload()
  const r = await payload.find({ locale: lang, collection: 'articles', where: and(LIVE(), where), limit, page, sort, depth: 1, select: CARD as any })
  return { items: r.docs.map((a: any) => card(a, lang)), more: !!r.hasNextPage, page: r.page || page }
}

const cats = (lang: Lang) =>
  memo(`app:cats:${lang}`, 120, async () => {
    const payload = await getPayload()
    const r = await payload.find({ locale: lang, collection: 'categories', limit: 200, sort: 'order', depth: 0 })
    return r.docs as any[]
  })

export const home = (lang: Lang) =>
  memo(`app:home:${lang}`, 45, async () => {
    const since = new Date(Date.now() - 24 * 3600_000).toISOString()
    const [all, latest, featured, breaking] = await Promise.all([
      cats(lang),
      list(lang, undefined, 30),
      list(lang, { isFeatured: { equals: true } }, 5),
      list(lang, and({ isBreaking: { equals: true } }, { publishedAt: { greater_than: since } }), 6),
    ])
    return {
      at: Date.now(),
      cats: all.filter((c) => c.showInMenu && !c.parent).map((c) => ({ id: c.id, slug: c.slug, name: c.name, color: c.color || '#0A4BA0', icon: c.icon || '' })),
      breaking: breaking.items,
      featured: featured.items,
      latest: latest.items,
      more: latest.more,
    }
  })

export const feed = (lang: Lang, o: { cat?: string; q?: string; page?: number }) => {
  const page = Math.min(Math.max(1, Number(o.page) || 1), 50)
  const q = (o.q || '').trim().slice(0, 60)
  return memo(`app:list:${lang}:${o.cat || ''}:${q}:${page}`, 45, async () => {
    if (q) return list(lang, { or: [{ title: { like: q } }, { excerpt: { like: q } }] }, 20, page)
    if (o.cat) {
      const all = await cats(lang)
      const c = all.find((x) => x.slug === o.cat)
      if (!c) return { items: [], more: false, page }
      const ids = [c.id, ...all.filter((x) => (typeof x.parent === 'object' ? x.parent?.id : x.parent) === c.id).map((x) => x.id)].slice(0, 25)
      return list(lang, { category: { in: ids } }, 20, page)
    }
    return list(lang, undefined, 20, page)
  })
}

/* ── story text: the editor's rich text → plain blocks the app draws itself ── */
type Span = { x: string; b?: 1; i?: 1; href?: string }
type Block =
  | { t: 'p' | 'h' | 'quote'; spans: Span[]; level?: number }
  | { t: 'li'; spans: Span[]; n?: number }
  | { t: 'img'; url: string; caption?: string; w?: number; h?: number }
  | { t: 'embed'; url: string; caption?: string; yt?: string }
  | { t: 'hr' }

const linkOf = (node: any, lang: Lang, catSlug: Map<string, string>): string => {
  const f = node?.fields || {}
  if (f.linkType !== 'internal') return typeof f.url === 'string' ? f.url : ''
  const doc = f.doc?.value && typeof f.doc.value === 'object' ? f.doc.value : null
  if (!doc?.slug) return ''
  const pre = lang === 'en' ? '/en' : ''
  switch (f.doc?.relationTo) {
    case 'articles': {
      const c = doc.category
      const slug = c && typeof c === 'object' ? c.slug : catSlug.get(String(c))
      return absUrl(`${pre}/${slug || 'news'}/${doc.slug}`)
    }
    case 'web-stories':
      return absUrl(`${pre}/web-stories/${doc.slug}`)
    case 'reels':
      return absUrl(`${pre}/reels/${doc.slug}`)
    case 'live-blogs':
      return absUrl(`${pre}/live/${doc.slug}`)
    case 'columns':
      return absUrl(`${pre}/columns/${doc.slug}`)
    default:
      return absUrl(`${pre}/${doc.slug}`)
  }
}

const spansOf = (nodes: any[], lang: Lang, catSlug: Map<string, string>, href?: string): Span[] => {
  const out: Span[] = []
  for (const n of nodes || []) {
    if (!n) continue
    if (n.type === 'text') {
      if (!n.text) continue
      const s: Span = { x: String(n.text) }
      const f = Number(n.format) || 0
      if (f & 1) s.b = 1
      if (f & 2) s.i = 1
      if (href) s.href = href
      out.push(s)
    } else if (n.type === 'linebreak') {
      out.push({ x: '\n' })
    } else if (n.type === 'link' || n.type === 'autolink') {
      out.push(...spansOf(n.children, lang, catSlug, linkOf(n, lang, catSlug) || href))
    } else if (Array.isArray(n.children)) {
      out.push(...spansOf(n.children, lang, catSlug, href))
    }
  }
  return out
}

export const blocksOf = (content: any, lang: Lang, catSlug: Map<string, string>): Block[] => {
  const out: Block[] = []
  const walk = (nodes: any[]) => {
    for (const n of nodes || []) {
      if (!n) continue
      switch (n.type) {
        case 'paragraph': {
          const spans = spansOf(n.children, lang, catSlug)
          if (spans.some((s) => s.x.trim())) out.push({ t: 'p', spans })
          break
        }
        case 'heading': {
          const spans = spansOf(n.children, lang, catSlug)
          if (spans.length) out.push({ t: 'h', spans, level: Number(String(n.tag || 'h2').slice(1)) || 2 })
          break
        }
        case 'quote': {
          const spans = spansOf(n.children, lang, catSlug)
          if (spans.length) out.push({ t: 'quote', spans })
          break
        }
        case 'list': {
          let i = Number(n.start) || 1
          for (const li of n.children || []) {
            const inner = (li?.children || []).filter((c: any) => c?.type !== 'list')
            const spans = spansOf(inner, lang, catSlug)
            if (spans.length) out.push(n.listType === 'number' ? { t: 'li', spans, n: i++ } : { t: 'li', spans })
            // a list inside a list is shown as more points
            walk((li?.children || []).filter((c: any) => c?.type === 'list'))
          }
          break
        }
        case 'upload': {
          const m = n.value && typeof n.value === 'object' ? n.value : null
          const url = m ? img(m, 1200) : ''
          if (url) out.push({ t: 'img', url, caption: m.caption || m.alt || '', w: m.width || 0, h: m.height || 0 })
          break
        }
        case 'block': {
          const f = n.fields || {}
          if (f.blockType === 'embed' && typeof f.url === 'string') out.push({ t: 'embed', url: f.url, caption: f.caption || '', yt: youtubeId(f.url) || '' })
          break
        }
        case 'horizontalrule':
          out.push({ t: 'hr' })
          break
        default:
          if (Array.isArray(n.children)) walk(n.children)
      }
    }
  }
  walk(tidyMarkdown(content)?.root?.children || [])
  return out
}

const full = (a: any, lang: Lang, catSlug: Map<string, string>, hideAi: boolean) => {
  const author = a.author && typeof a.author === 'object' ? a.author : null
  const hero = mediaOf(a.heroImage)
  const fact = verdictOf(a)
  const yt = youtubeId(a.videoUrl)
  return {
    ...card(a, lang),
    blocks: blocksOf(a.content, lang, catSlug),
    highlights: (Array.isArray(a.highlights) ? a.highlights : []).map((h: any) => h?.point).filter(Boolean),
    gallery: (Array.isArray(a.gallery) ? a.gallery : []).map((g: any) => ({ url: img(g?.image, 1200), caption: g?.caption || mediaOf(g?.image)?.alt || '' })).filter((g: any) => g.url),
    hero: hero ? { caption: (a.heroImage as any)?.caption || hero.alt || '', credit: hero.credit || '', ai: !!(a.heroImage as any)?.aiGenerated, w: hero.width || 0, h: hero.height || 0 } : null,
    yt: yt || '',
    videoUrl: a.videoUrl || '',
    author: author ? { name: author.name || '', role: author.designation || '', photo: img(author.photo, 160) } : null,
    updated: a.updatedAt || null,
    tags: (Array.isArray(a.tags) ? a.tags : []).filter((x: any) => x && typeof x === 'object' && x.name).map((x: any) => x.name),
    source: a.sourceName || a.sourceUrl ? { name: a.sourceName || '', url: a.sourceUrl || '' } : null,
    fact: fact ? { claim: a.factClaim, label: lang === 'hi' ? fact.hi : fact.en, icon: fact.icon, kind: fact.cls } : null,
    correction: a.correction || '',
    type: a.articleType || 'news',
    ai: !!a.aiAssisted && !hideAi,
    translated: !!a.autoTranslated,
    comments: !a.sensitiveCase,
  }
}

const hideAiNote = () =>
  memo('app:hideAi', 120, async () => {
    const payload = await getPayload()
    const s: any = await payload.findGlobal({ slug: 'site-settings', depth: 0 }).catch(() => null)
    return !!s?.hideAiNote
  })

export const article = (lang: Lang, slug: string) =>
  memo(`app:article:${lang}:${slug}`, 45, async () => {
    const payload = await getPayload()
    const r = await payload.find({ locale: lang, collection: 'articles', where: and(LIVE(), { slug: { equals: slug } }), limit: 1, depth: 2 })
    const a: any = r.docs[0]
    if (!a) return null
    const [all, hideAi] = await Promise.all([cats(lang), hideAiNote()])
    const catSlug = new Map(all.map((c: any) => [String(c.id), c.slug]))
    const catId = typeof a.category === 'object' ? a.category?.id : a.category
    const related = catId ? (await list(lang, and({ category: { equals: catId } }, { id: { not_equals: a.id } }), 6)).items : []
    return { ...full(a, lang, catSlug, hideAi), related }
  })

/** The newest stories with their full text, 10 a page — what the app keeps for reading without a network. */
export const offline = (lang: Lang, page: number) => {
  const p = Math.min(Math.max(1, Number(page) || 1), 5)
  return memo(`app:offline:${lang}:${p}`, 120, async () => {
    const payload = await getPayload()
    const r = await payload.find({ locale: lang, collection: 'articles', where: LIVE(), limit: 10, page: p, sort: '-publishedAt', depth: 2 })
    const [all, hideAi] = await Promise.all([cats(lang), hideAiNote()])
    const catSlug = new Map(all.map((c: any) => [String(c.id), c.slug]))
    return { items: r.docs.map((a: any) => ({ ...full(a, lang, catSlug, hideAi), related: [] })), more: !!r.hasNextPage && p < 5, page: p }
  })
}

export const reels = (lang: Lang) =>
  memo(`app:reels:${lang}`, 60, async () => {
    const payload = await getPayload()
    const r = await payload.find({ locale: lang, collection: 'reels', where: { _status: { equals: 'published' } }, limit: 30, sort: '-publishedAt', depth: 2 })
    const items = (r.docs as any[])
      .map((x) => {
        let src = ''
        if (x.source === 'youtube') src = youtubeId(x.youtubeUrl) || ''
        else if (x.source === 'upload') src = mediaOf(x.video)?.url ? absUrl(mediaOf(x.video)!.url) : ''
        else if (x.source === 'stream') src = String(x.streamId || '').trim()
        if (!src) return null
        const art = x.relatedArticle && typeof x.relatedArticle === 'object' && x.relatedArticle.slug ? x.relatedArticle : null
        return {
          id: x.id,
          slug: x.slug,
          title: x.title || '',
          caption: x.caption || '',
          kind: x.source,
          src,
          poster: img(x.poster, 800) || (x.source === 'youtube' ? `https://i.ytimg.com/vi/${src}/oardefault.jpg` : ''),
          article: art ? art.slug : '',
          url: absUrl(`${lang === 'en' ? '/en' : ''}/reels/${x.slug}`),
        }
      })
      .filter(Boolean)
    return { items }
  })

const IST = 5.5 * 3600_000
export const jobs = (lang: Lang) =>
  memo(`app:jobs:${lang}`, 120, async () => {
    const payload = await getPayload()
    const r = await payload.find({ collection: 'notices' as any, where: { active: { equals: true } }, limit: 300, depth: 1, sort: '-createdAt', locale: lang as any })
    const today = Math.floor((Date.now() + IST) / 86400_000)
    const left = (iso: string) => Math.floor((Date.parse(iso) + IST) / 86400_000) - today
    const items = (r.docs as any[])
      .filter((n) => !n.lastDate || left(n.lastDate) >= 0)
      .sort((a, b) => (a.lastDate ? Date.parse(a.lastDate) : Infinity) - (b.lastDate ? Date.parse(b.lastDate) : Infinity) || Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, 150)
      .map((n) => ({
        id: n.id,
        title: n.title || '',
        kind: n.kind || 'job',
        org: n.org || '',
        posts: n.posts || 0,
        qualification: n.qualification || '',
        start: n.startDate || null,
        last: n.lastDate || null,
        left: n.lastDate ? left(n.lastDate) : null,
        link: typeof n.link === 'string' ? n.link : '',
        details: n.details || '',
        article: n.article && typeof n.article === 'object' && n.article.slug ? n.article.slug : '',
      }))
    return { items }
  })

const clock = (ms: number, hi: boolean) => new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }).format(new Date(ms))
const hm = (t: string | undefined, hi: boolean) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(t || '')
  return m ? clock(Date.UTC(2026, 0, 1, Number(m[1]), Number(m[2])) - 19800000, hi) : t || ''
}

/** "आज": panchang, weather, rates — as ready-to-show rows (label, value). */
export const today = (lang: Lang) =>
  memo(`app:today:${lang}`, 120, async () => {
    const hi = lang === 'hi'
    const payload = await getPayload()
    const [weather, kundali, rates] = await Promise.all([
      getWeather(payload).catch(() => null),
      getKundali(payload).catch(() => null),
      payload.findGlobal({ slug: 'daily-rates' as any, depth: 0 }).catch(() => null) as Promise<any>,
    ])
    const p = panchang(Date.now())
    const k: any = kundali?.panchang || null
    const span = (x?: any) => (x?.start && x?.end ? `${hm(x.start, hi)} – ${hm(x.end, hi)}` : '')
    const till = (name?: string, ends?: string) => (!name ? '' : !ends ? name : hi ? `${name} — ${hm(ends, hi)} तक` : `${name} — till ${hm(ends, hi)}`)
    const rows = (x: [string, string | undefined][]) => x.filter((r) => r[1]).map(([k1, v]) => ({ k: k1, v: String(v) }))
    const kRows = !k
      ? []
      : rows([
          [hi ? 'वार' : 'Day', hi ? k.vara_hi : k.vara],
          [hi ? 'मास' : 'Month', hi ? k.masa_purnimanta_hi : k.masa_purnimanta],
          [hi ? 'पक्ष' : 'Paksha', hi ? k.paksha_hi : k.paksha],
          [hi ? 'तिथि' : 'Tithi', till(hi ? k.tithi_hi : k.tithi, k.tithi_ends)],
          [hi ? 'नक्षत्र' : 'Nakshatra', till(hi ? k.nakshatra_hi : k.nakshatra, k.nakshatra_ends)],
          [hi ? 'योग' : 'Yoga', till(hi ? k.yoga_hi : k.yoga, k.yoga_ends)],
          [hi ? 'करण' : 'Karana', till(hi ? k.karana_hi : k.karana, k.karana_ends)],
          [hi ? 'चंद्र राशि' : 'Moon sign', hi ? k.moon_sign_hi : k.moon_sign],
          [hi ? 'सूर्य राशि' : 'Sun sign', hi ? k.sun_sign_hi : k.sun_sign],
          [hi ? 'विक्रम संवत' : 'Vikram Samvat', k.vikram_samvat ? String(k.vikram_samvat) : ''],
          [hi ? 'सूर्योदय' : 'Sunrise', hm(k.sunrise, hi)],
          [hi ? 'सूर्यास्त' : 'Sunset', hm(k.sunset, hi)],
          [hi ? 'चंद्रोदय' : 'Moonrise', hm(k.moonrise, hi)],
          [hi ? 'दिशा शूल' : 'Disha shool', hi ? k.disha_shool_hi : k.disha_shool],
        ])
    const own = rows(
      hi
        ? [
            ['वार', p.vara],
            ['पक्ष', p.paksha],
            ['तिथि', `${p.tithi} — ${clock(p.tithiEnds, hi)} तक, फिर ${p.tithiNext}`],
            ['नक्षत्र', `${p.nakshatra} — ${clock(p.nakshatraEnds, hi)} तक, फिर ${p.nakshatraNext}`],
            ['योग', p.yoga],
            ['करण', p.karana],
            ['चंद्र राशि', p.moonRashi],
            ['सूर्य राशि', p.sunRashi],
            ['सूर्योदय', clock(p.sunrise, hi)],
            ['सूर्यास्त', clock(p.sunset, hi)],
            ['राहुकाल', `${clock(p.rahuStart, hi)} – ${clock(p.rahuEnd, hi)}`],
            ['अभिजीत मुहूर्त', `${clock(p.abhijitStart, hi)} – ${clock(p.abhijitEnd, hi)}`],
          ]
        : [
            ['Day', p.varaEn],
            ['Paksha', p.pakshaEn],
            ['Tithi', `${p.tithiEn} — till ${clock(p.tithiEnds, hi)}, then ${p.tithiNextEn}`],
            ['Nakshatra', `${p.nakshatraEn} — till ${clock(p.nakshatraEnds, hi)}, then ${p.nakshatraNextEn}`],
            ['Yoga', p.yoga],
            ['Karana', p.karana],
            ['Moon sign', p.moonRashi],
            ['Sun sign', p.sunRashi],
            ['Sunrise', clock(p.sunrise, hi)],
            ['Sunset', clock(p.sunset, hi)],
            ['Rahu kaal', `${clock(p.rahuStart, hi)} – ${clock(p.rahuEnd, hi)}`],
            ['Abhijit muhurat', `${clock(p.abhijitStart, hi)} – ${clock(p.abhijitEnd, hi)}`],
          ],
    )
    const sections: { title: string; note?: string; rows: { k: string; v: string }[] }[] = []
    sections.push({ title: hi ? '🕉️ आज का पंचांग (रायपुर)' : "🕉️ Today's panchang (Raipur)", rows: kRows.length >= 8 ? kRows : own, note: hi ? 'व्रत, त्योहार और मुहूर्त की पुष्टि छपे पंचांग से कर लें।' : 'Confirm fasts, festivals and muhurat with a printed panchang.' })
    if (k) {
      const good = rows([
        [hi ? 'अभिजीत मुहूर्त' : 'Abhijit muhurat', span(k.abhijit)],
        [hi ? 'अमृत काल' : 'Amrit kalam', span(k.amrit_kalam)],
        ...((k.good_choghadiya || []) as any[]).map((c) => [hi ? `चौघड़िया: ${c.name_hi}` : `Choghadiya: ${c.name}`, span(c)] as [string, string]),
      ])
      const bad = rows([
        [hi ? 'राहुकाल' : 'Rahu kaal', span(k.rahu_kaal)],
        [hi ? 'यमगंड' : 'Yamaganda', span(k.yamaganda)],
        [hi ? 'गुलिक काल' : 'Gulika', span(k.gulika)],
      ])
      if (good.length) sections.push({ title: hi ? '✅ शुभ समय' : '✅ Good times', rows: good })
      if (bad.length) sections.push({ title: hi ? '⛔ अशुभ समय' : '⛔ Times to avoid', rows: bad })
    }
    const fests = ((kundali?.festivals || []) as any[]).slice(0, 8)
    if (fests.length) {
      const fDate = (iso: string) => new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(iso))
      sections.push({ title: hi ? '🎉 आने वाले व्रत-त्योहार' : '🎉 Coming festivals', rows: fests.map((f) => ({ k: fDate(f.date), v: hi ? f.name_hi : f.name_en })) })
    }
    if (weather?.cities?.length) {
      sections.push({
        title: hi ? '🌦️ छत्तीसगढ़ का मौसम' : '🌦️ Chhattisgarh weather',
        note: hi ? 'पूर्वानुमान: MET Norway (CC BY 4.0)। चेतावनी के लिए मौसम विभाग (IMD) देखें।' : 'Forecast: MET Norway (CC BY 4.0). For warnings see IMD.',
        rows: weather.cities.map((c: any) => {
          const s = symbol(c.now.code)
          const d0 = c.days?.[0]
          return { k: hi ? c.name : c.en, v: `${s.icon} ${c.now.temp}°C${d0 ? `  ·  ${d0.max}° / ${d0.min}°` : ''}${s.hi ? `  ·  ${hi ? s.hi : s.en}` : ''}` }
        }),
      })
    }
    const fresh = rates?.rateDate && Date.now() - Date.parse(rates.rateDate) < 2.5 * 86400_000
    if (fresh) {
      const rupee = (n: number) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
      const rr = (
        [
          [hi ? 'सोना 24 कैरेट (10 ग्राम)' : 'Gold 24K (10 g)', rates.gold24],
          [hi ? 'सोना 22 कैरेट (10 ग्राम)' : 'Gold 22K (10 g)', rates.gold22],
          [hi ? 'चाँदी (1 किलो)' : 'Silver (1 kg)', rates.silver],
          [hi ? 'पेट्रोल (1 लीटर)' : 'Petrol (1 litre)', rates.petrol],
          [hi ? 'डीज़ल (1 लीटर)' : 'Diesel (1 litre)', rates.diesel],
          [hi ? 'रसोई गैस (14.2 kg)' : 'LPG cylinder (14.2 kg)', rates.lpg],
        ] as [string, number | undefined][]
      )
        .filter((x) => x[1])
        .map(([k1, v]) => ({ k: k1, v: rupee(v as number) }))
      if (rr.length) sections.push({ title: hi ? `💰 आज के भाव${rates.city ? ` (${rates.city})` : ''}` : `💰 Today's rates${rates.city ? ` (${rates.city})` : ''}`, rows: rr, note: hi ? 'दुकान / पंप पर भाव थोड़ा अलग हो सकता है।' : 'Shop / pump prices may differ a little.' })
    }
    const date = new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())
    return { date, sections }
  })

/** What the app's background check reads every 15 minutes: the ten newest headlines. */
export const fresh = (lang: Lang) => memo(`app:fresh:${lang}`, 45, async () => ({ items: (await list(lang, undefined, 10)).items }))
