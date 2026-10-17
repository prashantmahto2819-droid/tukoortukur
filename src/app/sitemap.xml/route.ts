import { articleFiles, xmlResponse } from '@/lib/sitemapData'
import { absUrl } from '@/lib/utils'

export const dynamic = 'force-dynamic'

/** Sitemap index: main pages + story files of 1,000 each. */
export async function GET() {
  const n = await articleFiles()
  const now = new Date().toISOString()
  const files = ['main', ...Array.from({ length: n }, (_, i) => `articles-${i + 1}`)]
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${files
    .map((f) => `<sitemap><loc>${absUrl(`/sitemaps/${f}.xml`)}</loc><lastmod>${now}</lastmod></sitemap>`)
    .join('\n')}\n</sitemapindex>\n`
  return xmlResponse(body)
}
