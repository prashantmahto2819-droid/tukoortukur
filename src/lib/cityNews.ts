import type { Endpoint } from 'payload'
import { PLACE_LIST } from './desk/flags'
import { articlePath, catOf, imgSrc, mediaOf } from './utils'

const SELECT = { title: true, slug: true, heroImage: true, category: true, publishedAt: true } as const
const store = new Map<string, { until: number; value: any }>()

/**
 * 📍 "आपके शहर की खबरें": latest published stories that name the reader's city / district
 * (in the dateline, headline or summary). The reader's choice stays in their own browser.
 * GET /api/articles/city?place=रायपुर&lang=hi
 */
export const cityEndpoint: Endpoint = {
  path: '/city',
  method: 'get',
  handler: async (req) => {
    const q = req.query as Record<string, string | undefined>
    const lang = q.lang === 'en' ? 'en' : 'hi'
    const place = PLACE_LIST.find((p) => p.name === String(q.place || ''))
    if (!place) return Response.json({ error: 'Unknown place' }, { status: 400 })
    const key = `${lang}:${place.name}`
    const hit = store.get(key)
    const items = hit && hit.until > Date.now() ? hit.value : await (async () => {
      const now = new Date(Date.now() + 60_000).toISOString()
      const res = await req.payload.find({
        collection: 'articles',
        locale: lang,
        depth: 1,
        limit: 6,
        sort: '-publishedAt',
        overrideAccess: false,
        select: SELECT,
        where: {
          and: [
            { _status: { equals: 'published' } },
            { publishedAt: { less_than_equal: now } },
            { or: place.terms.flatMap((w) => [{ location: { contains: w } }, { title: { contains: w } }, { excerpt: { contains: w } }]) },
          ],
        },
      })
      return res.docs.map((a: any) => ({
        id: a.id,
        title: a.title,
        href: articlePath(a, lang),
        img: imgSrc(a.heroImage, 320) || mediaOf(a.heroImage)?.url || null,
        alt: mediaOf(a.heroImage)?.alt || '',
        cat: catOf(a.category)?.name || '',
        at: a.publishedAt,
      }))
    })()
    if (!hit || hit.until <= Date.now()) store.set(key, { until: Date.now() + 120_000, value: items })
    return Response.json({ place: place.name, items }, { headers: { 'Cache-Control': 'public, max-age=120' } })
  },
}
