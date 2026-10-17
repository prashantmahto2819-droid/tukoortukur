import { cache } from 'react'
import type { Where } from 'payload'
import { getPayload } from './payload'
import { getLang } from './i18n'

const and = (...w: (Where | undefined)[]): Where => ({ and: w.filter(Boolean) as Where[] })

/** Published AND its publish time has come (a story scheduled for later stays hidden). */
// rounded UP to the next minute so a story published this minute shows at once
const nowMinute = () => new Date(Math.ceil((Date.now() + 1) / 60000) * 60000).toISOString()
const LIVE_NOW = (): Where =>
  and({ _status: { equals: 'published' } }, { or: [{ publishedAt: { less_than_equal: nowMinute() } }, { publishedAt: { exists: false } }] })
const PUBLISHED: Where = { _status: { equals: 'published' } }

/**
 * Small in-memory cache shared by requests on the same Cloudflare isolate. A viral story can
 * get thousands of hits a minute; without this every page view ran ~100 D1 queries.
 * Only finished values are stored (never pending promises — not allowed across requests).
 */
const store = new Map<string, { until: number; value: unknown }>()
export async function memo<T>(key: string, ttlSec: number, fn: () => Promise<T>): Promise<T> {
  const now = Date.now()
  const hit = store.get(key)
  if (hit && hit.until > now) return hit.value as T
  const value = await fn()
  if (store.size > 800) {
    for (const [k, v] of store) if (v.until <= now) store.delete(k)
    if (store.size > 800) store.clear()
  }
  store.set(key, { until: now + ttlSec * 1000, value })
  return value
}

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
  const lang = await getLang()
  return memo(`settings:${lang}`, 60, async () => {
    const payload = await getPayload()
    return (await payload.findGlobal({ slug: 'site-settings', depth: 1, locale: lang })) as any
  })
})

export const getAllCategories = cache(async () => {
  const lang = await getLang()
  return memo(`cats:${lang}`, 60, async () => {
    const payload = await getPayload()
    const res = await payload.find({ locale: lang, collection: 'categories', limit: 200, sort: 'order', depth: 0 })
    return res.docs as any[]
  })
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
  const lang = await getLang()
  const key = `list:${lang}:${limit}:${page}:${sort}:${JSON.stringify(where || {})}`
  return memo(key, 20, async () => {
    const payload = await getPayload()
    return payload.find({
      locale: lang,
      collection: 'articles',
      where: and(LIVE_NOW(), where),
      limit,
      page,
      sort,
      depth: 1,
      select: CARD_SELECT,
    })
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
  const lang = await getLang()
  const run = async () => {
    const payload = await getPayload()
    const res = await payload.find({
      locale: lang,
      collection: 'articles',
      where: draft ? { slug: { equals: slug } } : and(LIVE_NOW(), { slug: { equals: slug } }),
      limit: 1,
      depth: 2,
      draft,
    })
    return (res.docs[0] as any) || null
  }
  // Drafts (preview) are never cached; published stories for 30 s
  return draft ? run() : memo(`article:${lang}:${slug}`, 30, run)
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
  const lang = await getLang()
  return memo(`stories:${lang}:${limit}:${JSON.stringify(where || {})}`, 30, async () => {
    const payload = await getPayload()
    return (
      await payload.find({
        locale: lang,
        collection: 'web-stories',
        where: and(PUBLISHED, where),
        limit,
        sort: '-publishedAt',
        depth: 1,
        select: { title: true, slug: true, cover: true, category: true, publishedAt: true },
      })
    ).docs as any[]
  })
}

export const listReels = async (limit = 20, where?: Where) => {
  const lang = await getLang()
  return memo(`reels:${lang}:${limit}:${JSON.stringify(where || {})}`, 30, async () => {
    const payload = await getPayload()
    return (
      await payload.find({
        locale: lang,
        collection: 'reels',
        where: and(PUBLISHED, where),
        limit,
        sort: '-publishedAt',
        depth: 2,
      })
    ).docs as any[]
  })
}

export const listLive = async (limit = 5) => {
  const lang = await getLang()
  return memo(`live:${lang}:${limit}`, 20, async () => {
    const payload = await getPayload()
    return (
      await payload.find({
        locale: lang,
        collection: 'live-blogs',
        where: and(PUBLISHED, { isLive: { equals: true } }),
        limit,
        sort: '-updatedAt',
        depth: 1,
        select: { title: true, slug: true, isLive: true, updatedAt: true, heroImage: true, summary: true },
      })
    ).docs as any[]
  })
}

/** All live blogs (running first), for the /live index page. */
export const listAllLive = async (limit = 30) => {
  const lang = await getLang()
  return memo(`live-all:${lang}:${limit}`, 30, async () => {
    const payload = await getPayload()
    return (
      await payload.find({
        locale: lang,
        collection: 'live-blogs',
        where: PUBLISHED,
        limit,
        sort: '-updatedAt',
        depth: 1,
        select: { title: true, slug: true, isLive: true, updatedAt: true, heroImage: true, summary: true },
      })
    ).docs as any[]
  })
}

export const getFooterPages = cache(async () => {
  const lang = await getLang()
  return memo(`footer:${lang}`, 300, async () => {
    const payload = await getPayload()
    return (
      await payload.find({
        locale: lang,
        collection: 'pages',
        where: { showInFooter: { equals: true } },
        limit: 20,
        depth: 0,
        select: { title: true, slug: true },
      })
    ).docs as any[]
  })
})

/** Active columns (स्तंभ) with columnist, plus each column's latest piece. */
export const listColumns = cache(async (limit = 12) => {
  const lang = await getLang()
  return memo(`columns:${lang}:${limit}`, 120, async () => {
    const payload = await getPayload()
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
})

/** Active staff for the public team page (no private fields). */
export const listTeam = cache(async () => {
  return memo('team', 300, async () => {
    const payload = await getPayload()
    return (
      await payload.find({
        collection: 'users',
        where: { or: [{ status: { equals: 'active' } }, { status: { exists: false } }] },
        sort: 'name',
        limit: 100,
        depth: 1,
        overrideAccess: true,
        select: { name: true, slug: true, photo: true, designation: true, bio: true, role: true },
      })
    ).docs as any[]
  })
})

export const getColumnBySlug = cache(async (slug: string) => {
  const payload = await getPayload()
  const res = await payload.find({
    locale: await getLang(),
    collection: 'columns',
    where: { and: [{ slug: { equals: slug } }, { active: { equals: true } }] },
    limit: 1,
    depth: 2,
  })
  return (res.docs[0] as any) || null
})

export const listOpinion = (limit = 8, page = 1) =>
  listArticles({ where: { articleType: { in: ['column', 'opinion'] } }, limit, page })
