import { getPayload } from '@/lib/payload'
import { getSettings } from '@/lib/queries'
import { absUrl, articlePath, escapeXml } from '@/lib/utils'

export const dynamic = 'force-dynamic'

/** Google News sitemap: only articles from the last 48 hours (max 1,000), as Google requires. */
export async function GET() {
  const payload = await getPayload()
  const since = new Date(Date.now() - 48 * 3600 * 1000).toISOString()
  const [settings, res] = await Promise.all([
    getSettings(),
    payload.find({
      collection: 'articles',
      where: {
        and: [
          { _status: { equals: 'published' } },
          { publishedAt: { greater_than: since } },
          { 'seo.noIndex': { not_equals: true } },
        ],
      },
      sort: '-publishedAt',
      limit: 1000,
      depth: 1,
      select: { title: true, slug: true, category: true, publishedAt: true },
      pagination: false,
    }),
  ])
  const name = escapeXml(settings?.siteName || 'Tukur Tukoor')

  const items = res.docs
    .map(
      (a: any) => `  <url>
    <loc>${escapeXml(absUrl(articlePath(a)))}</loc>
    <news:news>
      <news:publication><news:name>${name}</news:name><news:language>hi</news:language></news:publication>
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
