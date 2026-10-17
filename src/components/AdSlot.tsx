import { cache } from 'react'
import { getPayload } from '@/lib/payload'
import { getSettings, memo } from '@/lib/queries'
import { getLang, t } from '@/lib/i18n'
import { fitsSize, PLACEMENTS, RESERVE, type PlacementKey } from '@/lib/adSizes'
import { mediaOf } from '@/lib/utils'
import { AdPush } from './client/AdPush'
import { AdView } from './client/AdView'
import { StickyAd } from './client/StickyAd'

/** All running direct ads — one query per minute per server (not per page view). */
const getLiveAds = cache(async () => {
  const docs = await memo('ads:active', 60, async () => {
    const payload = await getPayload()
    const res = await payload.find({
      collection: 'ads',
      where: { active: { equals: true } },
      limit: 200,
      depth: 1,
      overrideAccess: true,
      // only what the banner needs (not the private notes/advertiser contact)
      select: { placements: true, desktopImage: true, mobileImage: true, url: true, altText: true, language: true, categories: true, startDate: true, endDate: true, weight: true, name: true },
    })
    return res.docs as any[]
  })
  const now = Date.now()
  return docs.filter(
    (a) => (!a.startDate || new Date(a.startDate).getTime() <= now) && (!a.endDate || new Date(a.endDate).getTime() >= now),
  )
})

const pickWeighted = (ads: any[]) => {
  const total = ads.reduce((n, a) => n + (a.weight || 1), 0)
  let r = Math.random() * total
  for (const a of ads) {
    r -= a.weight || 1
    if (r <= 0) return a
  }
  return ads[0]
}

const idOf = (v: any) => (v && typeof v === 'object' ? v.id : v)

const matchAds = (ads: any[], pos: PlacementKey, lang: string, categoryId?: number | string) =>
  ads.filter((a) => {
    if (!(a.placements || []).includes(pos)) return false
    if (a.language && a.language !== 'all' && a.language !== lang) return false
    const cats = (a.categories || []).map(idOf)
    if (cats.length && (!categoryId || !cats.includes(categoryId))) return false
    return true
  })

/** Mobile bottom banner — only when a direct ad is booked for it. */
export async function MobileStickyAd() {
  const [lang, ads] = await Promise.all([getLang(), getLiveAds()])
  if (!matchAds(ads, 'mobileSticky', lang).length) return null
  return (
    <StickyAd closeLabel={lang === 'en' ? 'Close ad' : 'विज्ञापन बंद करें'}>
      <AdSlot pos="mobileSticky" />
    </StickyAd>
  )
}

/**
 * One ad position. Order of preference:
 *  1. a running direct ad (Admin → Advertising) for this position, language and category
 *  2. the AdSense unit from Site Settings (if ads are enabled)
 *  3. nothing (development shows a dashed placeholder with the expected sizes)
 */
export async function AdSlot({ pos, categoryId }: { pos: PlacementKey; categoryId?: number | string }) {
  const [s, lang, ads] = await Promise.all([getSettings(), getLang(), getLiveAds()])
  const spec = PLACEMENTS[pos]
  const reserve = RESERVE[pos]

  const candidates = matchAds(ads, pos, lang, categoryId)

  if (candidates.length) {
    const ad = pickWeighted(candidates)
    const desk = mediaOf(ad.desktopImage)
    const mobRaw = mediaOf(ad.mobileImage)
    const mob =
      mobRaw || (desk && desk.width && desk.height && fitsSize(desk.width, desk.height, spec.mobile) ? desk : null)
    const showDesk = Boolean(desk && spec.desktop.length)
    const cls = ['ad', 'ad-direct', !mob ? 'ad-desktop-only' : '', !showDesk ? 'ad-mobile-only' : ''].filter(Boolean).join(' ')
    const main = showDesk ? desk! : mob!
    return (
      <div className={cls} data-pos={pos}>
        <div className="ad-label">{t(lang, 'ad')}</div>
        <a href={`/api/ads/${ad.id}/click`} target="_blank" rel="sponsored noopener" aria-label={ad.altText || ad.advertiser || t(lang, 'ad')}>
          <picture>
            {showDesk && mob && mob !== desk && <source media="(max-width: 767px)" srcSet={mob.url} width={mob.width} height={mob.height} />}
            <img
              src={main.url}
              alt={ad.altText || ad.advertiser || ''}
              width={main.width}
              height={main.height}
              loading={pos === 'header' ? 'eager' : 'lazy'}
              className="ad-img"
            />
          </picture>
        </a>
        <AdView id={ad.id} />
      </div>
    )
  }

  // ---- AdSense fallback ----
  const slot = s?.adSlots?.[spec.adsense]
  const on = s?.adsEnabled && s?.adsenseClient && slot
  const style = { ['--ad-h' as any]: `${reserve.d}px`, ['--ad-hm' as any]: `${reserve.m}px` } as any

  if (!on) {
    if (process.env.NODE_ENV !== 'production') {
      const fmt = (x: [number, number][]) => x.map(([w, h]) => `${w}×${h}`).join(' / ')
      return (
        <div className="ad" style={style}>
          <div className="ad-ph">
            Ad: {spec.label} — D {fmt(spec.desktop as any)} · M {fmt(spec.mobile as any)}
          </div>
        </div>
      )
    }
    return null
  }

  return (
    <div className="ad ad-adsense" style={style} data-pos={pos}>
      <div className="ad-label">{t(lang, 'ad')}</div>
      <ins
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={s.adsenseClient}
        data-ad-slot={slot}
        data-ad-format={spec.adsense === 'inArticle' ? 'fluid' : 'auto'}
        data-ad-layout={spec.adsense === 'inArticle' ? 'in-article' : undefined}
        data-full-width-responsive="true"
      />
      <AdPush />
    </div>
  )
}
