import type { MetadataRoute } from 'next'
import { getPayload } from '@/lib/payload'
import { getAllCategories, listTeam } from '@/lib/queries'
import { absUrl, articlePath } from '@/lib/utils'

const enPath = (path: string) => (path === '/' ? '/en' : `/en${path}`)
type Entry = MetadataRoute.Sitemap[number]

/** One entry per language (Hindi + English), each listing the other as its hreflang twin. */
const both = (path: string, extra: Partial<Entry> = {}): Entry[] => {
  const languages = { 'hi-IN': absUrl(path), 'en-IN': absUrl(enPath(path)) }
  return [
    { url: absUrl(path), alternates: { languages }, ...extra },
    { url: absUrl(enPath(path)), alternates: { languages }, ...extra },
  ]
}
const hiOnly = (path: string, extra: Partial<Entry> = {}): Entry[] => [{ url: absUrl(path), ...extra }]

export const dynamic = 'force-dynamic'

/** Main sitemap (latest 1,000 articles + all sections). Google News uses /news-sitemap.xml. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const payload = await getPayload()
  const now = new Date().toISOString()
  const published = { _status: { equals: 'published' } } as const
  const sel = { slug: true, updatedAt: true } as const
  const [cats, articles, articlesEn, stories, pages, lives, cols, tags, reels, team] = await Promise.all([
    getAllCategories(),
    payload.find({
      collection: 'articles',
      where: { and: [published, { publishedAt: { less_than_equal: now } }, { 'seo.noIndex': { not_equals: true } }] },
      limit: 1000, // D1 caps bound values per query; older news stays discoverable via category pages
      sort: '-publishedAt',
      depth: 1,
      select: { slug: true, category: true, updatedAt: true, tags: true },
      pagination: false,
    }),
    // English versions that really exist (not the Hindi fallback)
    payload.find({
      collection: 'articles',
      locale: 'en',
      fallbackLocale: false as any,
      where: { and: [published, { publishedAt: { less_than_equal: now } }, { autoTranslated: { exists: true } }] },
      limit: 1000,
      sort: '-publishedAt',
      depth: 0,
      select: { title: true, slug: true },
      pagination: false,
    }),
    payload.find({ collection: 'web-stories', where: published, limit: 1000, depth: 0, select: sel, pagination: false }),
    payload.find({ collection: 'pages', where: { 'seo.noIndex': { not_equals: true } }, limit: 50, depth: 0, select: sel, pagination: false }),
    payload.find({ collection: 'live-blogs', where: published, limit: 200, depth: 0, select: sel, pagination: false }),
    payload.find({ collection: 'columns', where: { active: { equals: true } }, limit: 200, depth: 0, select: sel, pagination: false }),
    payload.find({ collection: 'tags', limit: 500, depth: 0, select: sel, pagination: false }),
    payload.find({ collection: 'reels', where: published, limit: 500, depth: 0, select: sel, pagination: false }),
    listTeam(),
  ])
  const enOk = new Set(
    (articlesEn.docs as any[]).filter((a) => typeof a.title === 'string' && !/[ऀ-ॿ]{4,}/.test(a.title)).map((a) => a.slug),
  )

  const usedTags = new Set<string>()
  for (const a of articles.docs as any[]) for (const t of a.tags || []) usedTags.add(String(typeof t === 'object' ? t?.id : t))

  return [
    ...both('/', { changeFrequency: 'always', priority: 1 }),
    ...both('/latest', { changeFrequency: 'always', priority: 0.9 }),
    ...both('/web-stories', { changeFrequency: 'hourly', priority: 0.6 }),
    ...both('/reels', { changeFrequency: 'hourly', priority: 0.5 }),
    ...both('/live', { changeFrequency: 'hourly', priority: 0.6 }),
    ...both('/columns', { changeFrequency: 'daily', priority: 0.6 }),
    ...both('/team', { priority: 0.4 }),
    ...both('/write-for-us', { priority: 0.3 }),
    ...both('/advertise', { priority: 0.3 }),
    ...both('/grievance', { priority: 0.3 }),
    ...cats
      .filter((c: any) => !c.seo?.noIndex)
      .flatMap((c: any) => both(`/${c.slug}`, { changeFrequency: 'hourly', priority: 0.8 })),
    ...(articles.docs as any[]).flatMap((a) =>
      enOk.has(a.slug) ? both(articlePath(a), { lastModified: a.updatedAt }) : hiOnly(articlePath(a), { lastModified: a.updatedAt }),
    ),
    ...(lives.docs as any[]).flatMap((l) => hiOnly(`/live/${l.slug}`, { lastModified: l.updatedAt })),
    ...(stories.docs as any[]).flatMap((s) => hiOnly(`/web-stories/${s.slug}`, { lastModified: s.updatedAt })),
    ...(reels.docs as any[]).flatMap((r) => hiOnly(`/reels/${r.slug}`, { lastModified: r.updatedAt })),
    ...(cols.docs as any[]).flatMap((c) => both(`/columns/${c.slug}`, { lastModified: c.updatedAt, priority: 0.5 })),
    // only tags that actually have stories (empty tag pages are thin content)
    ...(tags.docs as any[]).filter((t) => usedTags.has(String(t.id))).flatMap((t) => hiOnly(`/tag/${t.slug}`, { priority: 0.4 })),
    ...team.filter((u: any) => u.slug).flatMap((u: any) => hiOnly(`/author/${u.slug}`, { priority: 0.4 })),
    ...(pages.docs as any[]).flatMap((p) => both(`/${p.slug}`, { lastModified: p.updatedAt, priority: 0.3 })),
  ]
}
