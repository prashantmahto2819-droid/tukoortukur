import { getPayload } from './payload'
import { memo } from './queries'

const IST = 5.5 * 3600_000
/** hour (IST, 0-23) at which the day's e-paper comes out; Cloudflare variable EPAPER_HOUR, default 17 (5 PM) */
export const releaseHour = () => {
  const h = Number(process.env.EPAPER_HOUR)
  return Number.isFinite(h) && h >= 0 && h <= 23 && process.env.EPAPER_HOUR !== undefined && process.env.EPAPER_HOUR !== '' ? Math.floor(h) : 17
}
export const istDate = (ms = Date.now()) => new Date(ms + IST).toISOString().slice(0, 10)
/** start of an Indian calendar day, as a UTC timestamp */
export const dayStart = (date: string) => Date.parse(`${date}T00:00:00Z`) - IST
export const validDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`))

/** the newest edition that is already out */
export function latestEdition(now = Date.now()) {
  const today = istDate(now)
  return now >= dayStart(today) + releaseHour() * 3600_000 ? today : istDate(now - 86400_000)
}
export const isOut = (date: string, now = Date.now()) => validDate(date) && now >= dayStart(date) + releaseHour() * 3600_000

/** Stories of one edition: published from the previous release time up to this one, grouped by section. */
export const getEdition = (date: string, lang: 'hi' | 'en') =>
  memo(`epaper:${lang}:${date}`, 300, async () => {
    const end = dayStart(date) + releaseHour() * 3600_000
    const start = end - 86400_000
    const payload = await getPayload()
    const res = await payload.find({
      collection: 'articles',
      locale: lang,
      depth: 1,
      limit: 40,
      sort: '-publishedAt',
      select: { title: true, slug: true, excerpt: true, heroImage: true, category: true, publishedAt: true, isBreaking: true, isFeatured: true, views: true, location: true, sensitiveCase: true } as any,
      where: {
        and: [{ _status: { equals: 'published' } }, { publishedAt: { greater_than: new Date(start).toISOString() } }, { publishedAt: { less_than_equal: new Date(end).toISOString() } }],
      },
    })
    const docs = (res.docs as any[]).filter((a) => a.title && a.slug)
    const rank = (a: any) => Number(Boolean(a.isBreaking)) * 4 + Number(Boolean(a.isFeatured)) * 2
    const sorted = [...docs].sort((a, b) => rank(b) - rank(a) || (b.views || 0) - (a.views || 0) || Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    const lead = sorted[0] || null
    const sections = new Map<string, { name: string; slug: string; items: any[] }>()
    for (const a of sorted.slice(1)) {
      const c = typeof a.category === 'object' && a.category ? a.category : null
      const key = c?.slug || 'news'
      const s = sections.get(key) || { name: c?.name || (lang === 'hi' ? 'खबरें' : 'News'), slug: key, items: [] }
      s.items.push(a)
      sections.set(key, s)
    }
    return { lead, sections: [...sections.values()], total: docs.length, start, end }
  })
