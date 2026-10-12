import { cache } from 'react'
import type { Where } from 'payload'
import { getPayload } from './payload'
import { getLang } from './i18n'

const PUBLISHED: Where = { _status: { equals: 'published' } }
const and = (...w: (Where | undefined)[]): Where => ({ and: w.filter(Boolean) as Where[] })

/** Fields needed for any article card (keeps D1 reads small). */
export const CARD_SELECT = {
  title: true,
  slug: true,
  excerpt: true,
  heroImage: true,
  category: true,
  publishedAt: true,
  isBreaking: true,
  readingTime: true,
  videoUrl: true,
  isSponsored: true,
  location: true,
  articleType: true,
  column: true,
  author: true,
} as const

export const getSettings = cache(async () => {
  const payload = await getPayload()
  return (await payload.findGlobal({ slug: 'site-settings', depth: 1, locale: await getLang() })) as any
})

export const getAllCategories = cache(async () => {
  const payload = await getPayload()
  const res = await payload.find({
    locale: await getLang(), collection: 'categories', limit: 200, sort: 'order', depth: 0 })
  return res.docs as any[]
})

export const getMenuCategories = cache(async () =>
  (await getAllCategories()).filter((c) => c.showInMenu && !c.parent),
)

export const getCategoryBySlug = cache(async (slug: string) =>
  (await getAllCategories()).find((c) => c.slug === slug) || null,
)

export const getChildCategories = async (id: number | string) =>
  (await getAllCategories()).filter((c) => (typeof c.parent === 'object' ? c.parent?.id : c.parent) === id)

type ListOpts = { where?: Where; limit?: number; page?: number; sort?: string }

export const listArticles = async ({ where, limit = 12, page = 1, sort = '-publishedAt' }: ListOpts = {}) => {
  const payload = await getPayload()
  return payload.find({
    locale: await getLang(),
    collection: 'articles',
    where: and(PUBLISHED, where),
    limit,
    page,
    sort,
    depth: 1,
    select: CARD_SELECT,
  })
}

export const getLatest = (limit = 12) => listArticles({ limit })

export const getFeatured = (limit = 5) => listArticles({ where: { isFeatured: { equals: true } }, limit })

export const getBreaking = async () => {
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
  return (
    await listArticles({
      where: and({ isBreaking: { equals: true } }, { publishedAt: { greater_than: since } }),
      limit: 8,
    })
  ).docs
}

/** Pinned trending first, then most-viewed in the last 48 hours. */
export const getTrending = cache(async (limit = 8) => {
  const since = new Date(Date.now() - 48 * 3600 * 1000).toISOString()
  const [pinned, viewed] = await Promise.all([
    listArticles({ where: { isTrending: { equals: true } }, limit: 3 }),
    listArticles({ where: { publishedAt: { greater_than: since } }, sort: '-views', limit }),
  ])
  const seen = new Set<number | string>()
  return [...pinned.docs, ...viewed.docs].filter((a) => !seen.has(a.id) && seen.add(a.id)).slice(0, limit)
})

/** A category page also shows its sub-categories' news. */
export const listByCategory = async (cat: any, page = 1, limit = 15) => {
  const children = await getChildCategories(cat.id)
  const ids = [cat.id, ...children.map((c) => c.id)]
  return listArticles({ where: { category: { in: ids } }, page, limit })
}

export const getArticle = async (slug: string, draft = false) => {
  const payload = await getPayload()
  const res = await payload.find({
    locale: await getLang(),
    collection: 'articles',
    where: draft ? { slug: { equals: slug } } : and(PUBLISHED, { slug: { equals: slug } }),
    limit: 1,
    depth: 2,
    draft,
  })
  return (res.docs[0] as any) || null
}

export const getRelated = async (article: any, limit = 6) => {
  const catId = typeof article.category === 'object' ? article.category?.id : article.category
  return (
    await listArticles({
      where: and({ category: { equals: catId } }, { id: { not_equals: article.id } }),
      limit,
    })
  ).docs
}

export const listStories = async (limit = 12, where?: Where) => {
  const payload = await getPayload()
  return (
    await payload.find({
    locale: await getLang(),
      collection: 'web-stories',
      where: and(PUBLISHED, where),
      limit,
      sort: '-publishedAt',
      depth: 1,
      select: { title: true, slug: true, cover: true, category: true, publishedAt: true },
    })
  ).docs as any[]
}

export const listReels = async (limit = 20, where?: Where) => {
  const payload = await getPayload()
  return (
    await payload.find({
    locale: await getLang(),
      collection: 'reels',
      where: and(PUBLISHED, where),
      limit,
      sort: '-publishedAt',
      depth: 2,
    })
  ).docs as any[]
}

export const listLive = async (limit = 5) => {
  const payload = await getPayload()
  return (
    await payload.find({
    locale: await getLang(),
      collection: 'live-blogs',
      where: and(PUBLISHED, { isLive: { equals: true } }),
      limit,
      sort: '-updatedAt',
      depth: 1,
      select: { title: true, slug: true, isLive: true, updatedAt: true },
    })
  ).docs as any[]
}

export const getFooterPages = cache(async () => {
  const payload = await getPayload()
  return (
    await payload.find({
    locale: await getLang(),
      collection: 'pages',
      where: { showInFooter: { equals: true } },
      limit: 20,
      depth: 0,
      select: { title: true, slug: true },
    })
  ).docs as any[]
})

/** Active columns (स्तंभ) with columnist, plus each column's latest piece. */
export const listColumns = cache(async (limit = 12) => {
  const payload = await getPayload()
  const lang = await getLang()
  const cols = (
    await payload.find({
      locale: lang,
      collection: 'columns',
      where: { active: { equals: true } },
      sort: 'order',
      limit,
      depth: 2,
    })
  ).docs as any[]
  if (!cols.length) return []
  const latest = await listArticles({ where: { column: { in: cols.map((c) => c.id) } }, limit: 40 })
  return cols.map((c) => ({
    ...c,
    latest: latest.docs.find((a: any) => (typeof a.column === 'object' ? a.column?.id : a.column) === c.id) || null,
  }))
})

export const getColumnBySlug = cache(async (slug: string) => {
  const payload = await getPayload()
  const res = await payload.find({
    locale: await getLang(),
    collection: 'columns',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 2,
  })
  return (res.docs[0] as any) || null
})

export const listOpinion = (limit = 8, page = 1) =>
  listArticles({ where: { articleType: { in: ['column', 'opinion'] } }, limit, page })
