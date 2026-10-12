import { getSettings, listArticles } from '@/lib/queries'
import { absUrl, articlePath, catOf, escapeXml as e, mediaOf } from '@/lib/utils'

export const dynamic = 'force-dynamic'

/** RSS feed — used by Google News, aggregators (Dailyhunt etc.) and auto-posting tools. */
export async function GET() {
  const [s, list] = await Promise.all([getSettings(), listArticles({ limit: 50 })])
  const name = s?.siteName || 'Tukur Tukoor'
  const items = list.docs
    .map((a: any) => {
      const img = mediaOf(a.heroImage)
      const url = absUrl(articlePath(a))
      return `<item>
  <title>${e(a.title)}</title>
  <link>${e(url)}</link>
  <guid isPermaLink="true">${e(url)}</guid>
  <pubDate>${new Date(a.publishedAt).toUTCString()}</pubDate>
  ${catOf(a.category) ? `<category>${e(catOf(a.category)!.name)}</category>` : ''}
  <description>${e(a.excerpt || '')}</description>
  ${img ? `<media:content url="${e(absUrl(img.url))}" medium="image"${img.width ? ` width="${img.width}"` : ''}${img.height ? ` height="${img.height}"` : ''} />` : ''}
</item>`
    })
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>${e(name)}</title>
  <link>${e(absUrl('/'))}</link>
  <description>${e(s?.homeSeoDescription || name)}</description>
  <language>hi</language>
  <atom:link href="${e(absUrl('/feed.xml'))}" rel="self" type="application/rss+xml" />
${items}
</channel>
</rss>`
  return new Response(xml, {
    headers: { 'content-type': 'application/rss+xml; charset=utf-8', 'cache-control': 'public, max-age=300' },
  })
}
