/**
 * The desk's heartbeat (cron, every minute): read the sources that are due, store new headlines,
 * group them into story cards, flag risks, spot breaking news, and send the morning digest.
 * Works within Workers limits: a few sources per run, every request with a timeout.
 */
import type { Payload } from 'payload'
import { sql } from '@payloadcms/db-d1-sqlite'
import { alertStaff } from '../push/server'
import { mailHtml, sendMail } from '../email'
import { getAI, getSettings, istDay, type DeskSettings } from './ai'
import { embedTitles, similar, tokens, jaccard, type Comparable } from './cluster'
import { discoverFeed, fetchText, isFeed, linkKey, parseFeed, parseLinks, peekLinks, robotsBlock, type FeedEntry } from './feeds'
import { detectPlace, guessCategory, isCG, sensitivity } from './flags'
import { autoDrafts } from './draft'

type Any = Record<string, any>
const OFFICIAL = new Set(['open', 'press', 'licensed'])
const H = 3600_000

/** "amarujala.com" for www.amarujala.com / feeds.amarujala.com links. */
const baseHost = (link?: string) => {
  try {
    return new URL(String(link)).hostname.split('.').slice(-2).join('.')
  } catch {
    return ''
  }
}

const backoff = (fails: number) => (fails >= 3 ? Math.min(2 ** (fails - 2), 16) : 1)

type RunCtx = {
  payload: Payload
  s: DeskSettings
  ai: any
  stories: (Comparable & Any)[] | null
  recentArticles: { id: any; tok: Set<string> }[] | null
  trends: (Comparable & { title: string })[] | null
  catIds: Map<string, number | string> | null
  orphans: (Comparable & Any)[] | null
  stats: { sources: number; newItems: number; newStories: number; errors: string[] }
}

async function loadStories(c: RunCtx) {
  if (c.stories) return c.stories
  const since = new Date(Date.now() - 36 * H).toISOString()
  const res = await c.payload.find({
    collection: 'news-stories' as any,
    where: { lastSeenAt: { greater_than: since } },
    sort: '-lastSeenAt',
    limit: 400,
    depth: 0,
    overrideAccess: true,
    select: { title: true, vec: true, sourceIds: true, sourceCount: true, officialCount: true, signalCount: true, firstSeenAt: true, isBreaking: true, region: true, status: true, needsVerification: true, sensitive: true, sensitiveReasons: true, trendHits: true, place: true, meta: true } as any,
  })
  c.stories = res.docs as any[]
  return c.stories
}

async function loadTrends(c: RunCtx) {
  if (c.trends) return c.trends
  const since = new Date(Date.now() - 30 * H).toISOString()
  const src = await c.payload.find({ collection: 'news-sources' as any, where: { kind: { equals: 'trends' } }, limit: 10, depth: 0, overrideAccess: true, select: { id: true } as any })
  const ids = src.docs.map((d: any) => d.id)
  if (!ids.length) return (c.trends = [])
  const res = await c.payload.find({
    collection: 'news-items' as any,
    where: { and: [{ source: { in: ids } }, { createdAt: { greater_than: since } }] },
    limit: 100,
    depth: 0,
    overrideAccess: true,
    select: { title: true, vec: true } as any,
  })
  c.trends = res.docs as any[]
  return c.trends
}

/** Trending searches that match a headline (word overlap or vectors). */
function trendMatches(c: RunCtx, item: Comparable) {
  const hits: string[] = []
  const words = tokens(item.title)
  for (const t of c.trends || []) {
    const tw = tokens(t.title)
    const allIn = tw.size > 0 && [...tw].every((w) => words.has(w))
    const sim = similar(item, t, { cosine: Math.max(0.7, c.s.clusterCosine - 0.08), words: 2 })
    if (allIn || (t.vec && item.vec && sim.match)) hits.push(t.title)
  }
  return [...new Set(hits)].slice(0, 4)
}

async function categoryId(c: RunCtx, slug: string) {
  if (!c.catIds) {
    const res = await c.payload.find({ collection: 'categories', limit: 200, depth: 0, overrideAccess: true, select: { slug: true } as any })
    c.catIds = new Map(res.docs.map((d: any) => [d.slug, d.id]))
  }
  return c.catIds.get(slug) ?? (slug === 'chhattisgarh' ? c.catIds.get('states') : undefined) ?? c.catIds.get('india') ?? null
}

async function dupArticle(c: RunCtx, title: string) {
  if (!c.recentArticles) {
    const res = await c.payload.find({
      collection: 'articles',
      where: { publishedAt: { greater_than: new Date(Date.now() - 72 * H).toISOString() } },
      limit: 300,
      depth: 0,
      overrideAccess: true,
      select: { title: true } as any,
    })
    c.recentArticles = res.docs.map((d: any) => ({ id: d.id, tok: tokens(String(d.title || '')) }))
  }
  const t = tokens(title)
  const hit = c.recentArticles.find((a) => jaccard(a.tok, t) >= 0.5)
  return hit ? hit.id : null
}

function scoreOf(st: Any, srcRate = 0.5) {
  let s = (st.officialCount || 0) * 3 + (st.sourceCount || 0) * 2
  if (st.isBreaking) s += 10
  if (st.region === 'cg') s += 4
  if (st.trendHits) s += 6
  if (st.needsVerification) s -= 2
  return Math.round(s * (0.5 + srcRate) * 10) / 10
}

const rateOf = (src: Any) => ((src.approvedCount || 0) + 1) / ((src.approvedCount || 0) + (src.rejectedCount || 0) + 2)

async function attachOrCreate(c: RunCtx, src: Any, item: Any, entry: FeedEntry) {
  const stories = await loadStories(c)
  const th = { cosine: c.s.clusterCosine, words: c.s.clusterWords }
  const me: Comparable = { title: item.title, vec: item.vec }
  let best: { st: Any; score: number } | null = null
  for (const st of stories) {
    if (st.status === 'expired') continue
    const r = similar(me, st, th)
    if (r.match && (!best || r.score > best.score)) best = { st, score: r.score }
  }
  const official = OFFICIAL.has(src.rights)
  const now = new Date().toISOString()
  const trendHits = trendMatches(c, me)

  if (best) {
    const st = best.st
    const ids: string[] = JSON.parse(st.sourceIds || '[]')
    const isNewSource = !ids.includes(String(src.id))
    if (isNewSource) ids.push(String(src.id))
    const data: Any = {
      sourceIds: JSON.stringify(ids),
      sourceCount: ids.length,
      officialCount: (st.officialCount || 0) + (official && isNewSource ? 1 : 0),
      signalCount: (st.signalCount || 0) + (!official && isNewSource ? 1 : 0),
      lastSeenAt: now,
    }
    if (!st.place) {
      const pl = detectPlace(item.title)
      if (pl) data.place = pl
    }
    if (official && st.needsVerification) {
      // first official source: its headline, region and category take over
      data.needsVerification = false
      data.title = item.title
      data.region = isCG(item.title) ? 'cg' : src.region
      const catSlug = src.defaultCategorySlug || guessCategory(`${item.title} ${entry.summary || ''}`, src.region, item.title)
      data.category = await categoryId(c, catSlug)
      if (entry.image && src.rights === 'open') {
        data.officialImageUrl = entry.image
        data.officialImageCredit = src.creditLine || src.name
      }
    }
    if (trendHits.length) data.trendHits = [...new Set([...(st.trendHits ? String(st.trendHits).split(' · ') : []), ...trendHits])].slice(0, 5).join(' · ')
    const fresh = Date.now() - Date.parse(st.firstSeenAt || now) < 2 * H
    if (!st.isBreaking && data.sourceCount >= 3 && fresh) data.isBreaking = true
    const merged = { ...st, ...data }
    data.score = scoreOf(merged, rateOf(src))
    await c.payload.update({ collection: 'news-stories' as any, id: st.id, data, depth: 0, overrideAccess: true, context: { desk: true } })
    Object.assign(st, data)
    await c.payload.update({ collection: 'news-items' as any, id: item.id, data: { story: st.id } as any, depth: 0, overrideAccess: true })
    if (data.isBreaking && !st.breakingAlertedAt && ['new', 'assigned'].includes(st.status)) {
      st.breakingAlertedAt = now
      await c.payload.update({ collection: 'news-stories' as any, id: st.id, data: { breakingAlertedAt: now } as any, depth: 0, overrideAccess: true })
      await alertStaff(c.payload, { title: `🔴 संभावित ब्रेकिंग: ${merged.title}`.slice(0, 120), body: `${data.sourceCount} स्रोत · AI News Desk`, url: `/admin/news-desk?story=${st.id}`, tag: `desk${st.id}` })
    }
    return false
  }

  const text = `${item.title} ${entry.summary || ''}`
  // A single newspaper headline is only a tip: it becomes a card when a second outlet reports
  // the same event, when it is Chhattisgarh news, or when people are searching for it.
  let partner: Any | null = null
  if (!official) {
    const orphans = await loadOrphans(c)
    let bestScore = 0
    const myHost = baseHost(item.link)
    for (const o of orphans) {
      // a second feed of the same newspaper is not a second outlet
      if (String(o.sourceId) === String(src.id) || baseHost(o.link) === myHost) continue
      const r = similar(me, o, th)
      if (r.match && r.score > bestScore) {
        partner = o
        bestScore = r.score
      }
    }
    if (!partner && !isCG(item.title) && !trendHits.length) {
      orphans.unshift({ id: item.id, title: item.title, vec: item.vec, sourceId: src.id, link: item.link })
      return false
    }
  }
  const risk = sensitivity(text)
  // a Chhattisgarh newspaper also prints national news: only official CG sources are CG by default
  const region = isCG(official ? text : item.title) ? 'cg' : !official && src.region === 'cg' ? 'national' : src.region
  const catSlug = src.defaultCategorySlug || guessCategory(text, region, item.title)
  const st: Any = {
    title: item.title,
    status: 'new',
    region,
    place: detectPlace(official ? text : item.title) || undefined,
    category: await categoryId(c, catSlug),
    sourceIds: JSON.stringify(partner ? [String(partner.sourceId), String(src.id)] : [String(src.id)]),
    sourceCount: partner ? 2 : 1,
    officialCount: official ? 1 : 0,
    signalCount: official ? 0 : partner ? 2 : 1,
    firstSeenAt: now,
    lastSeenAt: now,
    needsVerification: !official,
    sensitive: risk.sensitive,
    sensitiveReasons: risk.reasons.join(' | ') || undefined,
    trendHits: trendHits.join(' · ') || undefined,
    duplicateOf: await dupArticle(c, item.title),
    vec: item.vec || undefined,
    officialImageUrl: official && src.rights === 'open' && entry.image ? entry.image : undefined,
    officialImageCredit: official && src.rights === 'open' && entry.image ? src.creditLine || src.name : undefined,
  }
  st.score = scoreOf(st, rateOf(src))
  const doc: any = await createStory(c.payload, st)
  await c.payload.update({ collection: 'news-items' as any, id: item.id, data: { story: doc.id } as any, depth: 0, overrideAccess: true })
  if (partner) {
    await c.payload.update({ collection: 'news-items' as any, id: partner.id, data: { story: doc.id } as any, depth: 0, overrideAccess: true })
    c.orphans = (c.orphans || []).filter((o) => o.id !== partner!.id)
  }
  c.stories!.unshift({ ...st, id: doc.id })
  return true
}

/** Newspaper headlines from the last day that are not on any card yet. */
async function loadOrphans(c: RunCtx) {
  if (c.orphans) return c.orphans
  const res = await c.payload.find({
    collection: 'news-items' as any,
    where: { and: [{ rights: { equals: 'signal' } }, { story: { exists: false } }, { createdAt: { greater_than: new Date(Date.now() - 24 * H).toISOString() } }] },
    sort: '-createdAt',
    limit: 800,
    depth: 0,
    overrideAccess: true,
    select: { title: true, vec: true, source: true, link: true } as any,
  })
  c.orphans = (res.docs as Any[]).map((d) => ({ id: d.id, title: d.title, vec: d.vec, link: d.link, sourceId: typeof d.source === 'object' ? d.source?.id : d.source }))
  return c.orphans
}

/** Fact-check items mark matching stories (and are not stories themselves). */
async function markFactcheck(c: RunCtx, item: Any) {
  const stories = await loadStories(c)
  for (const st of stories) {
    if (similar({ title: item.title, vec: item.vec }, st, { cosine: c.s.clusterCosine - 0.05, words: c.s.clusterWords }).match) {
      await c.payload.update({ collection: 'news-stories' as any, id: st.id, data: { factcheckHit: item.title.slice(0, 200) } as any, depth: 0, overrideAccess: true })
    }
  }
}

async function authHeaders(src: Any): Promise<Record<string, string>> {
  if (!src.authSecret) return {}
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare')
    const { env } = await getCloudflareContext({ async: true })
    const v = (env as any)[src.authSecret] || (process.env as any)[src.authSecret]
    return v ? { authorization: String(v) } : {}
  } catch {
    return {}
  }
}

/** Reads one source. Returns entries (for the "test" button) and how many were new. */
export async function readSource(payload: Payload, src: Any, opts: { store: boolean; ctx?: RunCtx; timeout?: number }) {
  const blocked = await robotsBlock(src.url)
  if (blocked) throw new Error(`robots.txt is URL ko padhne se mana karta hai (Disallow: ${blocked})`)
  const headers = await authHeaders(src)
  let { text, url } = await fetchText(src.url, { headers, timeout: opts.timeout })
  let discovered: string | null = null
  let entries: FeedEntry[]
  if (src.feedType === 'page') {
    entries = parseLinks(text, url, src.linkPattern)
    // a page that opens but gives (almost) nothing: keep a look at its links, to correct the pattern
    if (entries.length < 3) {
      await import('../scores')
        .then((m) => m.cacheSet(payload, `peek:${src.id ?? src.name}`, { url, pattern: src.linkPattern || '', matched: entries.length, ...peekLinks(text, url) }))
        .catch(() => null)
    }
  }
  else {
    if (!isFeed(text)) {
      discovered = discoverFeed(text, url)
      if (!discovered) throw new Error('Is page par RSS feed nahi mila — "Web page" chunkar link pattern dein, ya sahi feed URL daalein')
      const b2 = await robotsBlock(discovered)
      if (b2) throw new Error(`robots.txt feed padhne se mana karta hai (Disallow: ${b2})`)
      ;({ text, url } = await fetchText(discovered, { headers, timeout: opts.timeout }))
      if (!isFeed(text)) throw new Error('Feed ka format samajh nahi aaya')
    }
    entries = parseFeed(text, url)
  }
  if (!opts.store) return { entries, discovered, fresh: 0 }

  const c = opts.ctx!
  // a notice is often dated a day or two before it reaches the website: list pages get four days, feeds two
  const cutoff = Date.now() - (src.feedType === 'page' ? 96 : 48) * H
  let skip: RegExp | null = null
  try {
    skip = src.skipPattern ? new RegExp(src.skipPattern, 'i') : null
  } catch {
    skip = null
  }
  entries = entries.filter((e) => (!e.published || Date.parse(e.published) > cutoff) && !(skip && skip.test(e.title))).slice(0, src.kind === 'trends' ? 25 : src.feedType === 'page' ? 60 : 20)
  const keyed = await Promise.all(entries.map(async (e) => ({ e, key: await linkKey(e.link) })))
  const existing = keyed.length
    ? await payload.find({ collection: 'news-items' as any, where: { key: { in: keyed.map((k) => k.key) } }, limit: keyed.length, depth: 0, overrideAccess: true, select: { key: true } as any })
    : { docs: [] }
  const have = new Set(existing.docs.map((d: any) => d.key))
  const fresh = keyed.filter((k) => !have.has(k.key))
  if (!fresh.length) return { entries, discovered, fresh: 0 }

  // List pages: what is "new"?  A link with its own date is judged by that date (old ones were dropped above).
  // A link without a date is new only when it was not on the page before — so the first read of a page, and a
  // read that suddenly finds many "new" links (the address or pattern was changed, the page was rebuilt), only
  // note what is there: no cards, no job notices, for things that may be months old.
  let baseline = false
  if (src.feedType === 'page') {
    const known = await payload.count({ collection: 'news-items' as any, where: { source: { equals: src.id } }, overrideAccess: true }).then((r) => r.totalDocs).catch(() => 1)
    baseline = known === 0 || fresh.filter((f) => !f.e.published).length >= 8
  }
  /** stored as "was already there": the date is unknown, so it gets one that no "recent" list will ever pick */
  const ALREADY = '2000-01-01T00:00:00.000Z'
  const vecs = await embedTitles(c.ai, fresh.map((f) => f.e.title))
  const official = OFFICIAL.has(src.rights)
  if (src.kind !== 'trends') await loadTrends(c)
  let created = 0
  for (const [i, { e, key }] of fresh.entries()) {
    let item: any
    try {
      item = await payload.create({
        collection: 'news-items' as any,
        overrideAccess: true,
        depth: 0,
        data: {
          key,
          source: src.id,
          title: e.title,
          link: e.link,
          rights: src.kind === 'trends' ? 'trend' : src.kind === 'factcheck' ? 'factcheck' : src.rights,
          // newspapers: headline + link only
          summary: official ? e.summary : undefined,
          imageUrl: official ? e.image : undefined,
          publishedAt: e.published || (baseline ? ALREADY : new Date().toISOString()),
          lang: src.lang,
          vec: vecs[i] || undefined,
        } as any,
      })
    } catch {
      continue // stored by a parallel run
    }
    c.stats.newItems++
    if (src.kind === 'trends') {
      c.trends?.push({ title: e.title, vec: vecs[i] })
      continue
    }
    // list pages have no dates: the first read only notes what is already there (no old cards)
    if (baseline && !e.published) continue
    if (src.kind === 'factcheck') {
      await markFactcheck(c, item)
      continue
    }
    try {
      if (await attachOrCreate(c, src, item, e)) {
        c.stats.newStories++
        created++
      }
    } catch (err: any) {
      // one bad headline must not stop the rest of the run
      const why = String(err?.cause?.message || err?.message || err).slice(-160)
      c.stats.errors.push(`${src.name}: ${why}`)
      payload.logger.error({ err, msg: 'desk: card failed' })
    }
  }
  return { entries, discovered, fresh: fresh.length, created }
}

async function ingest(c: RunCtx, src: Any) {
  const now = new Date().toISOString()
  try {
    const r = await readSource(c.payload, src, { store: true, ctx: c })
    await c.payload.update({
      collection: 'news-sources' as any,
      id: src.id,
      depth: 0,
      overrideAccess: true,
      data: {
        lastFetchedAt: now,
        lastOkAt: now,
        lastError: '',
        failCount: 0,
        itemsTotal: (src.itemsTotal || 0) + (r.fresh || 0),
        ...(r.discovered ? { url: r.discovered, discoveredFrom: src.url } : {}),
      } as any,
    })
  } catch (err: any) {
    const msg = String(err?.name === 'TimeoutError' ? 'Samay seema khatm (site dheemi / band)' : err?.message || err).slice(0, 200)
    c.stats.errors.push(`${src.name}: ${msg}`)
    await c.payload.update({
      collection: 'news-sources' as any,
      id: src.id,
      depth: 0,
      overrideAccess: true,
      data: { lastFetchedAt: now, lastError: msg, failCount: (src.failCount || 0) + 1 } as any,
    })
  }
}

async function housekeeping(payload: Payload) {
  const db = (payload.db as any).drizzle
  const old = new Date(Date.now() - 72 * H).toISOString()
  const month = new Date(Date.now() - 30 * 24 * H).toISOString()
  try {
    await db.run(sql`UPDATE news_stories SET status = 'expired' WHERE status IN ('new', 'assigned') AND last_seen_at < ${old}`)
    await db.run(sql`UPDATE news_items SET story_id = NULL WHERE story_id IN (SELECT id FROM news_stories WHERE status IN ('expired', 'rejected') AND updated_at < ${month})`)
    await db.run(sql`DELETE FROM news_stories WHERE status IN ('expired', 'rejected') AND updated_at < ${month}`)
    await db.run(sql`DELETE FROM news_items WHERE created_at < ${month}`)
  } catch (err) {
    payload.logger.error({ err, msg: 'desk housekeeping failed' })
  }
}

async function digest(payload: Payload, s: DeskSettings) {
  const nowIst = new Date(Date.now() + 5.5 * H)
  const today = istDay()
  if (!s.digestEnabled || nowIst.getUTCHours() !== s.digestHour || s.lastDigestDate === today) return
  await payload.updateGlobal({ slug: 'ai-desk' as any, data: { lastDigestDate: today } as any, overrideAccess: true, depth: 0 })
  const res = await payload.find({
    collection: 'news-stories' as any,
    where: { and: [{ status: { in: ['new', 'assigned', 'drafted'] } }, { lastSeenAt: { greater_than: new Date(Date.now() - 24 * H).toISOString() } }] },
    sort: '-score',
    limit: 20,
    depth: 0,
    overrideAccess: true,
    select: { title: true, sourceCount: true, officialCount: true, isBreaking: true, region: true, trendHits: true } as any,
  })
  if (!res.docs.length) return
  const site = (process.env.SITE_URL || 'https://tukoortukur.com').replace(/\/$/, '')
  const lines = res.docs.map((d: any, i: number) => `${i + 1}. ${d.isBreaking ? '🔴 ' : ''}${d.title} — ${d.sourceCount} स्रोत${d.officialCount ? `, ${d.officialCount} आधिकारिक` : ''}${d.trendHits ? ' · 🔥 ट्रेंड' : ''}`)
  const to = s.digestEmails
    .split(/[,\s]+/)
    .map((e) => e.trim())
    .filter(Boolean)
    .slice(0, 10)
  for (const addr of to) {
    await sendMail({
      to: addr,
      subject: `आज के ${res.docs.length} खबर सुझाव — AI News Desk`,
      text: `${lines.join('\n')}\n\n${site}/admin/news-desk`,
      html: mailHtml(`आज के ${res.docs.length} सुझाव`, lines, { label: 'AI News Desk खोलें', href: `${site}/admin/news-desk` }),
    })
  }
  await alertStaff(payload, { title: `☀️ आज के ${res.docs.length} खबर सुझाव तैयार`, body: res.docs[0] ? String((res.docs[0] as any).title).slice(0, 120) : undefined, url: '/admin/news-desk', tag: 'desk-digest' })
}

/** One run. force = staff pressed "refresh" (ignores intervals, reads more sources). */
/**
 * New story card. A normal Payload insert writes every column of this wide table in one query,
 * which goes past Cloudflare D1's limit of 100 values per query. So: insert the few required
 * columns directly, then fill in the rest with an update (which writes only the given fields).
 */
async function createStory(payload: Payload, st: Any): Promise<{ id: number }> {
  const db = (payload.db as any).drizzle
  const now = new Date().toISOString()
  const res: any = await db.run(
    sql`INSERT INTO news_stories (title, status, source_count, official_count, signal_count, first_seen_at, last_seen_at, updated_at, created_at)
        VALUES (${String(st.title).slice(0, 500)}, ${st.status || 'new'}, ${st.sourceCount || 0}, ${st.officialCount || 0}, ${st.signalCount || 0}, ${st.firstSeenAt || now}, ${st.lastSeenAt || now}, ${now}, ${now})`,
  )
  let id = Number(res?.meta?.last_row_id ?? res?.lastInsertRowid)
  if (!Number.isFinite(id) || !id) {
    const row: any = await db.get?.(sql`SELECT id FROM news_stories ORDER BY id DESC LIMIT 1`)
    id = Number(row?.id ?? row?.[0])
  }
  const rest: Any = {}
  for (const [k, v] of Object.entries(st)) if (v !== undefined && v !== null && !['title', 'status', 'sourceCount', 'officialCount', 'signalCount', 'firstSeenAt', 'lastSeenAt'].includes(k)) rest[k] = v
  if (Object.keys(rest).length) await payload.update({ collection: 'news-stories' as any, id, data: rest as any, depth: 0, overrideAccess: true, context: { desk: true } })
  return { id }
}

let schemaChecked = false
/**
 * Safety net: adds desk columns that a deploy may have missed (the migration pipeline once ran an
 * unfinished migration from a test branch). Runs once per worker instance; no-op when present.
 */
export async function ensureDeskSchema(payload: Payload) {
  if (schemaChecked) return
  schemaChecked = true
  const db = (payload.db as any).drizzle
  const add = async (stmt: any) => {
    try {
      await db.run(stmt)
    } catch (err: any) {
      const m = `${err?.message || ''} ${err?.cause?.message || ''}`
      if (!/duplicate column|already exists/i.test(m)) payload.logger.error({ err, msg: 'desk schema check' })
    }
  }
  await add(sql`ALTER TABLE news_stories ADD place text`)
  await add(sql`CREATE INDEX IF NOT EXISTS news_stories_place_idx ON news_stories (place)`)
  await add(sql`ALTER TABLE news_sources ADD skip_pattern text`)
  await add(sql`ALTER TABLE news_stories ADD meta text`)
}

export async function runDesk(payload: Payload, opts: { force?: boolean; sourceId?: number | string } = {}) {
  await ensureDeskSchema(payload)
  const s = await getSettings(payload)
  const stats = { sources: 0, newItems: 0, newStories: 0, errors: [] as string[], remaining: 0 }
  if (!s.enabled) return { ...stats, skipped: 'off' }
  const c: RunCtx = { payload, s, ai: await getAI(), stories: null, recentArticles: null, trends: null, catIds: null, orphans: null, stats }

  if (opts.force || s.autoFetch) {
    const res = await payload.find({
      collection: 'news-sources' as any,
      where: opts.sourceId ? { id: { equals: opts.sourceId } } : { active: { equals: true } },
      limit: 200,
      depth: 1,
      overrideAccess: true,
    })
    const now = Date.now()
    const due = (res.docs as Any[])
      .filter((src) => opts.sourceId || !src.lastFetchedAt || now - Date.parse(src.lastFetchedAt) >= (src.intervalMin || 15) * 60_000 * (opts.force ? 0 : backoff(src.failCount || 0)))
      // trends first (they boost the stories read after them), then the longest-waiting
      .sort((a, b) => (a.kind === 'trends' ? -1 : b.kind === 'trends' ? 1 : 0) || (Date.parse(a.lastFetchedAt || '1970') - Date.parse(b.lastFetchedAt || '1970')))
    const take = due.slice(0, 6)
    stats.remaining = due.length - take.length
    for (const src of take) {
      src.defaultCategorySlug = typeof src.defaultCategory === 'object' ? src.defaultCategory?.slug : undefined
      stats.sources++
      await ingest(c, src)
    }
  }
  if (!opts.sourceId && (opts.force || new Date().getUTCMinutes() % 5 === 0)) {
    try {
      const n = await fillCategories(c)
      stats.newStories += n
    } catch (err) {
      payload.logger.error({ err, msg: 'fill categories failed' })
    }
  }
  if (!opts.force && !opts.sourceId) {
    try {
      await autoDrafts(payload)
    } catch (err) {
      payload.logger.error({ err, msg: 'auto draft failed' })
    }
  }
  if (new Date().getUTCMinutes() % 30 === 0) await housekeeping(payload)
  try {
    await digest(payload, s)
  } catch (err) {
    payload.logger.error({ err, msg: 'desk digest failed' })
  }
  return stats
}

/** "➕ सुझाव बनाएँ" on a newspaper tip that no other outlet has reported (yet). */
export async function promoteTip(payload: Payload, itemId: number | string) {
  await ensureDeskSchema(payload)
  const it: Any = await payload.findByID({ collection: 'news-items' as any, id: itemId, depth: 2, overrideAccess: true })
  if (it.story) return typeof it.story === 'object' ? it.story.id : it.story
  const src: Any = (it.source as Any) || {}
  const srcCat = typeof src.defaultCategory === 'object' ? src.defaultCategory?.slug : undefined
  const c: RunCtx = { payload, s: await getSettings(payload), ai: null, stories: [], recentArticles: null, trends: [], catIds: null, orphans: [], stats: { sources: 0, newItems: 0, newStories: 0, errors: [] } }
  const risk = sensitivity(it.title)
  const region = isCG(it.title) ? 'cg' : src.region === 'cg' ? 'national' : src.region || 'national'
  const st: Any = {
    title: it.title,
    status: 'new',
    region,
    place: detectPlace(it.title) || undefined,
    category: await categoryId(c, srcCat || guessCategory(it.title, region, it.title)),
    sourceIds: JSON.stringify([String(src.id)]),
    sourceCount: 1,
    officialCount: 0,
    signalCount: 1,
    firstSeenAt: new Date().toISOString(),
    lastSeenAt: new Date().toISOString(),
    needsVerification: true,
    sensitive: risk.sensitive,
    sensitiveReasons: risk.reasons.join(' | ') || undefined,
    duplicateOf: await dupArticle(c, it.title),
    vec: it.vec || undefined,
  }
  st.score = scoreOf(st, rateOf(src))
  const doc: any = await createStory(payload, st)
  await payload.update({ collection: 'news-items' as any, id: it.id, data: { story: doc.id } as any, depth: 0, overrideAccess: true })
  return doc.id
}

/**
 * Every category should have suggestions: where a category has fewer than 3 open cards from the
 * last 24 hours, the newest newspaper tips of that category become cards (marked "पुष्टि ज़रूरी").
 */
async function fillCategories(c: RunCtx) {
  const payload = c.payload
  const since = new Date(Date.now() - 24 * H).toISOString()
  const cats = (await payload.find({ collection: 'categories', limit: 200, depth: 0, overrideAccess: true, select: { slug: true, parent: true } as any })).docs as Any[]
  const parents = new Set(cats.map((x) => (typeof x.parent === 'object' ? x.parent?.id : x.parent)).filter(Boolean).map(String))
  // categories that receive news (not "opinion", not parents whose children get the news)
  const wanted = cats.filter((x) => x.slug !== 'opinion' && !parents.has(String(x.id)))
  const open = await payload.find({
    collection: 'news-stories' as any,
    where: { and: [{ status: { in: ['new', 'assigned', 'drafted'] } }, { lastSeenAt: { greater_than: since } }] },
    limit: 1500,
    depth: 0,
    overrideAccess: true,
    select: { category: true } as any,
  })
  const have = new Map<string, number>()
  for (const d of open.docs as Any[]) {
    const id = String(typeof d.category === 'object' ? d.category?.id : d.category)
    have.set(id, (have.get(id) || 0) + 1)
  }
  const short = wanted.filter((x) => (have.get(String(x.id)) || 0) < 3)
  if (!short.length) return 0
  const slugOf = new Map(cats.map((x) => [String(x.id), x.slug]))
  const srcs = (await payload.find({ collection: 'news-sources' as any, limit: 500, depth: 0, overrideAccess: true, select: { defaultCategory: true } as any })).docs as Any[]
  const srcCat = new Map(srcs.map((x) => [String(x.id), slugOf.get(String(typeof x.defaultCategory === 'object' ? x.defaultCategory?.id : x.defaultCategory))]))
  const tips = await payload.find({
    collection: 'news-items' as any,
    where: { and: [{ rights: { equals: 'signal' } }, { story: { exists: false } }, { createdAt: { greater_than: since } }] },
    sort: '-publishedAt',
    limit: 600,
    depth: 0,
    overrideAccess: true,
    select: { title: true, source: true } as any,
  })
  let made = 0
  const need = new Map(short.map((x) => [x.slug, 3 - (have.get(String(x.id)) || 0)]))
  for (const t of tips.docs as Any[]) {
    if (made >= 12) break
    const sid = String(typeof t.source === 'object' ? t.source?.id : t.source)
    const slug = srcCat.get(sid) || guessCategory(t.title, null, t.title)
    const left = need.get(slug)
    if (!left) continue
    try {
      await promoteTip(payload, t.id)
      need.set(slug, left - 1)
      made++
    } catch (err) {
      payload.logger.error({ err, msg: 'fill category: promote failed' })
    }
  }
  return made
}
