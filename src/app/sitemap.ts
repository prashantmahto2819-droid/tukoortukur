import type { MetadataRoute } from 'next'
import { getPayload } from '@/lib/payload'
import { getAllCategories } from '@/lib/queries'
import { absUrl, articlePath } from '@/lib/utils'

/** Hindi URL + its English twin (hreflang) for every entry. */
const both = (path: string) => ({
  url: absUrl(path),
  alternates: { languages: { 'hi-IN': absUrl(path), 'en-IN': absUrl(path === '/' ? '/en' : `/en${path}`) } },
})

export const dynamic = 'force-dynamic'

/** Main sitemap (latest 1,000 articles + all sections). Google News uses /news-sitemap.xml. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const payload = await getPayload()
  const published = { _status: { equals: 'published' } } as const
  const [cats, articles, stories, pages, lives, cols] = await Promise.all([
    getAllCategories(),
    payload.find({
      collection: 'articles',
      where: { and: [published, { 'seo.noIndex': { not_equals: true } }] },
      limit: 1000, // D1 caps bound values per query; older news stays discoverable via category pages
      sort: '-publishedAt',
      depth: 1,
      select: { slug: true, category: true, updatedAt: true },
      pagination: false,
    }),
    payload.find({ collection: 'web-stories', where: published, limit: 1000, depth: 0, select: { slug: true, updatedAt: true }, pagination: false }),
    payload.find({ collection: 'pages', limit: 50, depth: 0, select: { slug: true, updatedAt: true }, pagination: false }),
    payload.find({ collection: 'live-blogs', where: published, limit: 200, depth: 0, select: { slug: true, updatedAt: true }, pagination: false }),
    payload.find({ collection: 'columns', where: { active: { equals: true } }, limit: 200, depth: 0, select: { slug: true, updatedAt: true }, pagination: false }),
  ])

  return [
    { ...both('/'), changeFrequency: 'always', priority: 1 },
    { ...both('/web-stories'), changeFrequency: 'hourly', priority: 0.6 },
    { ...both('/reels'), changeFrequency: 'hourly', priority: 0.5 },
    { ...both('/columns'), changeFrequency: 'daily', priority: 0.6 },
    { ...both('/write-for-us'), priority: 0.3 },
    ...cols.docs.map((c: any) => ({ ...both(`/columns/${c.slug}`), lastModified: c.updatedAt, priority: 0.5 })),
    ...cats.map((c) => ({ ...both(`/${c.slug}`), changeFrequency: 'hourly' as const, priority: 0.8 })),
    ...articles.docs.map((a: any) => ({
      ...both(articlePath(a)),
      lastModified: a.updatedAt,
    })),
    ...lives.docs.map((l: any) => ({ ...both(`/live/${l.slug}`), lastModified: l.updatedAt })),
    ...stories.docs.map((s: any) => ({ ...both(`/web-stories/${s.slug}`), lastModified: s.updatedAt })),
    ...pages.docs.map((p: any) => ({ ...both(`/${p.slug}`), lastModified: p.updatedAt, priority: 0.3 })),
  ]
}
