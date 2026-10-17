import { getPayload } from '@/lib/payload'
import { getSettings } from '@/lib/queries'
import { absUrl, articlePath, escapeXml } from '@/lib/utils'

export const dynamic = 'force-dynamic'

/** Google News sitemap: only articles from the last 48 hours (max 1,000), as Google requires. */
export async function GET() {
  const payload = await getPayload()
  const since = new Date(Date.now() - 48 * 3600 * 1000).toISOString()
  const now = new Date().toISOString()
  const [settings, res, resEn] = await Promise.all([
    getSettings(),
    payload.find({
      collection: 'articles',
      where: {
        and: [
          { _status: { equals: 'published' } },
          { publishedAt: { greater_than: since } },
          { publishedAt: { less_than_equal: now } },
          { 'seo.noIndex': { not_equals: true } },
        ],
      },
      sort: '-publishedAt',
      limit: 500,
      depth: 1,
      select: { title: true, slug: true, category: true, publishedAt: true },
      pagination: false,
    }),
    // English editions that were really translated (no Hindi fallback)
    payload.find({
      collection: 'articles',
      locale: 'en',
      fallbackLocale: false as any,
      where: {
        and: [
          { _status: { equals: 'published' } },
          { publishedAt: { greater_than: since } },
          { publishedAt: { less_than_equal: now } },
          { 'seo.noIndex': { not_equals: true } },
        ],
      },
      sort: '-publishedAt',
      limit: 500,
      depth: 1,
      select: { title: true, slug: true, category: true, publishedAt: true },
      pagination: false,
    }),
  ])
  const name = escapeXml(settings?.siteName || 'Tukoor Tukur')

  const en = (resEn.docs as any[])
    .filter((a) => typeof a.title === 'string' && a.title.trim() && !/[\u0900-\u097F]{4,}/.test(a.title))
    .map((a) => ({ ...a, _lang: 'en' }))
  const items = [...(res.docs as any[]).map((a) => ({ ...a, _lang: 'hi' })), ...en]
    .map(
      (a: any) => `  <url>
    <loc>${escapeXml(absUrl(articlePath(a, a._lang)))}</loc>
    <news:news>
      <news:publication><news:name>${name}</news:name><news:language>${a._lang}</news:language></news:publication>
      <news:publication_date>${new Date(a.publishedAt).toISOString()}</news:publication_date>
      <news:title>${escapeXml(a.title)}</news:title>
    </news:news>
  </url>`,
    )
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${items}
</urlset>`
  return new Response(xml, {
    headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=300' },
  })
}
