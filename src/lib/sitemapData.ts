import { getPayload } from './payload'
import { getAllCategories, listTeam, memo } from './queries'
import { absUrl, articlePath } from './utils'

/**
 * Sitemaps, split so Google gets every story however many there are:
 *   /sitemap.xml                 → index
 *   /sitemaps/main.xml           → sections, categories, pages, columns, tags, authors, stories…
 *   /sitemaps/articles-1.xml …   → 1,000 stories per file, newest first
 */
export const PER_FILE = 1000

type Entry = { url: string; lastmod?: string; changefreq?: string; priority?: number; alt?: Record<string, string> }

const enPath = (path: string) => (path === '/' ? '/en' : `/en${path}`)
const both = (path: string, extra: Partial<Entry> = {}): Entry[] => {
  const alt = { 'hi-IN': absUrl(path), 'en-IN': absUrl(enPath(path)) }
  return [
    { url: absUrl(path), alt, ...extra },
    { url: absUrl(enPath(path)), alt, ...extra },
  ]
}
const hiOnly = (path: string, extra: Partial<Entry> = {}): Entry[] => [{ url: absUrl(path), ...extra }]

const liveWhere = () => {
  const now = new Date().toISOString()
  return {
    and: [{ _status: { equals: 'published' } }, { publishedAt: { less_than_equal: now } }, { 'seo.noIndex': { not_equals: true } }],
  } as any
}

export const articleFiles = () =>
  memo('sitemap:count', 300, async () => {
    const payload = await getPayload()
    const r = await payload.count({ collection: 'articles', where: liveWhere() })
    return Math.max(1, Math.ceil(r.totalDocs / PER_FILE))
  })

export async function articleEntries(file: number): Promise<Entry[]> {
  const payload = await getPayload()
  const common = { collection: 'articles' as const, where: liveWhere(), limit: PER_FILE, page: file, sort: '-publishedAt' }
  const [hi, en] = await Promise.all([
    payload.find({ ...common, depth: 1, select: { slug: true, category: true, updatedAt: true } }),
    // same stories in English without the Hindi fallback → is there a real translation?
    payload.find({ ...common, locale: 'en', fallbackLocale: false as any, depth: 0, select: { title: true, slug: true } }),
  ])
  const enOk = new Set(
    (en.docs as any[]).filter((a) => typeof a.title === 'string' && a.title.trim() && !/[ऀ-ॿ]{4,}/.test(a.title)).map((a) => a.slug),
  )
  return (hi.docs as any[]).flatMap((a) =>
    enOk.has(a.slug) ? both(articlePath(a), { lastmod: a.updatedAt }) : hiOnly(articlePath(a), { lastmod: a.updatedAt }),
  )
}

export async function mainEntries(): Promise<Entry[]> {
  const payload = await getPayload()
  const published = { _status: { equals: 'published' } } as const
  const sel = { slug: true, updatedAt: true } as const
  const [cats, recent, stories, pages, lives, cols, tags, reels, team] = await Promise.all([
    getAllCategories(),
    payload.find({ collection: 'articles', where: liveWhere(), limit: PER_FILE, sort: '-publishedAt', depth: 0, select: { tags: true } }),
    payload.find({ collection: 'web-stories', where: published, limit: 1000, depth: 0, select: sel, pagination: false }),
    payload.find({ collection: 'pages', where: { 'seo.noIndex': { not_equals: true } }, limit: 100, depth: 0, select: sel, pagination: false }),
    payload.find({ collection: 'live-blogs', where: published, limit: 300, depth: 0, select: sel, pagination: false }),
    payload.find({ collection: 'columns', where: { active: { equals: true } }, limit: 200, depth: 0, select: sel, pagination: false }),
    payload.find({ collection: 'tags', limit: 1000, depth: 0, select: sel, pagination: false }),
    payload.find({ collection: 'reels', where: published, limit: 1000, depth: 0, select: sel, pagination: false }),
    listTeam(),
  ])
  const usedTags = new Set<string>()
  for (const a of recent.docs as any[]) for (const t of a.tags || []) usedTags.add(String(typeof t === 'object' ? t?.id : t))

  return [
    ...both('/', { changefreq: 'always', priority: 1 }),
    ...both('/latest', { changefreq: 'always', priority: 0.9 }),
    ...both('/web-stories', { changefreq: 'hourly', priority: 0.6 }),
    ...both('/reels', { changefreq: 'hourly', priority: 0.5 }),
    ...both('/live', { changefreq: 'hourly', priority: 0.6 }),
    ...both('/columns', { changefreq: 'daily', priority: 0.6 }),
    ...both('/team', { priority: 0.4 }),
    ...both('/write-for-us', { priority: 0.3 }),
    ...both('/subscribe', { priority: 0.3 }),
    ...both('/advertise', { priority: 0.3 }),
    ...both('/grievance', { priority: 0.3 }),
    ...both('/send-news', { priority: 0.4 }),
    ...both('/scores', { priority: 0.6 }),
    ...both('/city', { priority: 0.6 }),
    ...both('/epaper', { priority: 0.6, changefreq: 'daily' }),
    ...both('/aaj', { priority: 0.8, changefreq: 'daily' }),
    ...both('/jobs', { priority: 0.7, changefreq: 'daily' }),
    ...both('/fact-check', { priority: 0.6, changefreq: 'daily' }),
    ...both('/rashifal', { priority: 0.7, changefreq: 'daily' }),
    ...both('/photos', { priority: 0.5 }),
    ...cats.filter((c: any) => !c.seo?.noIndex).flatMap((c: any) => both(`/${c.slug}`, { changefreq: 'hourly', priority: 0.8 })),
    ...(lives.docs as any[]).flatMap((l) => hiOnly(`/live/${l.slug}`, { lastmod: l.updatedAt })),
    ...(stories.docs as any[]).flatMap((s) => hiOnly(`/web-stories/${s.slug}`, { lastmod: s.updatedAt })),
    ...(reels.docs as any[]).flatMap((r) => hiOnly(`/reels/${r.slug}`, { lastmod: r.updatedAt })),
    ...(cols.docs as any[]).flatMap((c) => both(`/columns/${c.slug}`, { lastmod: c.updatedAt, priority: 0.5 })),
    ...(tags.docs as any[]).filter((t) => usedTags.has(String(t.id))).flatMap((t) => hiOnly(`/tag/${t.slug}`, { priority: 0.4 })),
    ...team.filter((u: any) => u.slug).flatMap((u: any) => hiOnly(`/author/${u.slug}`, { priority: 0.4 })),
    ...(pages.docs as any[]).flatMap((p) => both(`/${p.slug}`, { lastmod: p.updatedAt, priority: 0.3 })),
  ]
}

const x = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const urlsetXml = (entries: Entry[]) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries
    .map(
      (e) =>
        `<url><loc>${x(e.url)}</loc>${e.lastmod ? `<lastmod>${x(new Date(e.lastmod).toISOString())}</lastmod>` : ''}${e.changefreq ? `<changefreq>${e.changefreq}</changefreq>` : ''}${e.priority != null ? `<priority>${e.priority}</priority>` : ''}${
          e.alt ? Object.entries(e.alt).map(([l, h]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${x(h)}"/>`).join('') : ''
        }</url>`,
    )
    .join('\n')}\n</urlset>\n`

export const xmlResponse = (body: string) =>
  new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' } })
