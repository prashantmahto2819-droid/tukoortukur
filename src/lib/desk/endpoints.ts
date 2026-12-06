/**
 * REST endpoints behind the AI News Desk page (/admin/news-desk), mounted on the news-stories
 * collection: /api/news-stories/<path>. Editors/Admin do everything; a Reporter can see the desk
 * and work on the cards assigned to them.
 */
import type { Endpoint, PayloadRequest } from 'payload'
import { hasRole, isActiveUser } from '../../access'
import { getSettings, keyStatus, usageSummary } from './ai'
import { addOfficialLink, approveStory, blankDraft, bumpSources, relId, saveOfficialImage, type ApproveInput , similarTips, attachTip, addOutletLink} from './approve'
import { draftStory, reporterBrief } from './draft'
import { ensureDeskSchema, promoteTip, readSource, runDesk } from './runner'
import { detectPlace, guessCategory } from './flags'
import { SEED_SOURCES } from './seedSources'
import { PACKS } from './sourcePacks'

type Any = Record<string, any>
const H = 3600_000

const json = (data: unknown, status = 200) => Response.json(data, { status })
/** Error text for the desk: the database's own reason first (it sits at the end of long query errors). */
const errText = (err: any) => {
  const cause = err?.cause?.message || err?.cause
  const msg = String(err?.message || err)
  return (cause && !msg.includes(String(cause)) ? `${cause} — ${msg}` : /^Failed query/.test(msg) ? msg.slice(-300) : msg).slice(0, 400)
}
const fail = (err: unknown, status = 400) => json({ error: errText(err) }, status)

const isMgr = (req: PayloadRequest) => isActiveUser(req.user) && hasRole(req.user, 'admin', 'editor')
const isStaff = (req: PayloadRequest) => isActiveUser(req.user) && hasRole(req.user, 'admin', 'editor', 'author')

async function body(req: PayloadRequest): Promise<Any> {
  try {
    return (await (req as any).json?.()) || {}
  } catch {
    return {}
  }
}

export async function deskToken(): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`tt-desk-run:${process.env.PAYLOAD_SECRET || ''}`))
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** May this user work on this card? Managers: any. Reporter: only cards assigned to them. */
async function canWork(req: PayloadRequest, id: string | number) {
  if (isMgr(req)) return true
  if (!isStaff(req)) return false
  const st: Any = await req.payload.findByID({ collection: 'news-stories' as any, id, depth: 0, overrideAccess: true }).catch(() => null)
  const who = st && (typeof st.assignedTo === 'object' ? st.assignedTo?.id : st.assignedTo)
  return Boolean(who && String(who) === String(req.user!.id))
}

const VIEWS: Record<string, (uid: any) => Any> = {
  inbox: () => ({ status: { in: ['new', 'assigned', 'drafted'] } }),
  breaking: () => ({ and: [{ isBreaking: { equals: true } }, { status: { in: ['new', 'assigned', 'drafted'] } }] }),
  cg: () => ({ and: [{ region: { equals: 'cg' } }, { status: { in: ['new', 'assigned', 'drafted'] } }] }),
  national: () => ({ and: [{ region: { equals: 'national' } }, { status: { in: ['new', 'assigned', 'drafted'] } }] }),
  world: () => ({ and: [{ region: { equals: 'world' } }, { status: { in: ['new', 'assigned', 'drafted'] } }] }),
  sports: () => ({ and: [{ region: { equals: 'sports' } }, { status: { in: ['new', 'assigned', 'drafted'] } }] }),
  trending: () => ({ and: [{ trendHits: { exists: true } }, { trendHits: { not_equals: '' } }, { status: { in: ['new', 'assigned', 'drafted'] } }] }),
  election: () => ({
    and: [
      { status: { in: ['new', 'assigned', 'drafted'] } },
      { or: ['चुनाव', 'निर्वाचन', 'मतदान', 'मतदाता', 'प्रत्याशी', 'election', 'poll', 'voter', 'EVM'].map((w) => ({ title: { like: w } })) },
    ],
  }),
  official: () => ({ and: [{ officialCount: { greater_than: 0 } }, { status: { in: ['new', 'assigned', 'drafted'] } }] }),
  drafted: () => ({ status: { equals: 'drafted' } }),
  mine: (uid) => ({ and: [{ assignedTo: { equals: uid } }, { status: { in: ['assigned', 'drafted', 'new'] } }] }),
  approved: () => ({ status: { equals: 'approved' } }),
  rejected: () => ({ status: { equals: 'rejected' } }),
}

const CARD_FIELDS = {
  title: true, status: true, region: true, place: true, category: true, score: true, sourceCount: true, officialCount: true, signalCount: true,
  firstSeenAt: true, lastSeenAt: true, isBreaking: true, needsVerification: true, sensitive: true, sensitiveReasons: true,
  duplicateOf: true, trendHits: true, officialImageUrl: true, headline: true, excerpt: true, body: true, imagePrompts: true,
  image: true, article: true, assignedTo: true, rejectReason: true, meta: true,
} as any

async function cardItems(req: PayloadRequest, ids: (number | string)[]) {
  if (!ids.length) return new Map<string, Any[]>()
  // 25 ids at a time: D1 takes at most 100 values per query and Payload repeats the list in its count query
  const all: Any[] = []
  for (let i = 0; i < ids.length; i += 25) {
    const res = await req.payload.find({
      collection: 'news-items' as any,
      where: { story: { in: ids.slice(i, i + 25) } },
      sort: '-publishedAt',
      limit: 250,
      depth: 1,
      pagination: false,
      overrideAccess: true,
      select: { title: true, link: true, rights: true, publishedAt: true, story: true, source: true, summary: true } as any,
    })
    all.push(...(res.docs as Any[]))
  }
  const map = new Map<string, Any[]>()
  for (const it of all) {
    const sid = String(typeof it.story === 'object' ? it.story?.id : it.story)
    const src = (it.source as Any) || {}
    const row = { id: it.id, title: it.title, link: it.link, rights: it.rights, publishedAt: it.publishedAt, source: src.name, kind: src.kind, summary: it.rights === 'signal' ? undefined : it.summary }
    map.set(sid, [...(map.get(sid) || []), row])
  }
  return map
}

async function aiFolder(req: PayloadRequest) {
  try {
    const found = await req.payload.find({ collection: 'payload-folders' as any, where: { name: { equals: 'AI चित्रण' } }, limit: 1, depth: 0, overrideAccess: true })
    if (found.docs[0]) return found.docs[0].id
    for (const data of [{ name: 'AI चित्रण', folderType: ['media'] }, { name: 'AI चित्रण' }]) {
      try {
        const f = await req.payload.create({ collection: 'payload-folders' as any, data: data as any, overrideAccess: true })
        return f.id
      } catch {
        /* try the simpler shape */
      }
    }
  } catch {
    /* folders not available */
  }
  return null
}

const mediaCard = (m: Any) =>
  m && typeof m === 'object'
    ? { id: m.id, alt: m.alt, credit: m.credit, aiGenerated: m.aiGenerated, url: m.url, thumb: m.filename && !/\.(gif|svg)$/i.test(m.filename) ? `/img/320/${encodeURIComponent(m.filename)}` : m.url }
    : null

export const deskEndpoints: Endpoint[] = [
  {
    path: '/desk',
    method: 'get',
    handler: async (req) => {
      if (!isStaff(req)) return fail('Login karein', 401)
      await ensureDeskSchema(req.payload)
      const q = new URL(req.url || 'http://x').searchParams
      const view = VIEWS[q.get('view') || 'inbox'] ? q.get('view') || 'inbox' : 'inbox'
      const hours = Math.min(168, Math.max(6, Number(q.get('hours')) || 48))
      const page = Math.max(1, Number(q.get('page')) || 1)
      const text = (q.get('q') || '').trim()
      const and: Any[] = [VIEWS[view](req.user!.id)]
      if (!['approved', 'rejected', 'mine'].includes(view)) and.push({ lastSeenAt: { greater_than: new Date(Date.now() - hours * H).toISOString() } })
      if (text) and.push({ or: [{ title: { like: text } }, { headline: { like: text } }] })
      const place = (q.get('place') || '').trim()
      if (place) and.push({ place: { equals: place } })
      const catQ = (q.get('category') || '').trim()
      if (catQ) and.push({ category: { equals: relId(catQ) } })
      if (!isMgr(req) && view !== 'mine') and.push({ assignedTo: { equals: req.user!.id } })
      const one = q.get('story')
      const where = one ? { id: { equals: one } } : { and }
      const sortQ = q.get('sort') || 'priority'
      const sort = view === 'approved' || view === 'rejected' ? '-reviewedAt' : sortQ === 'new' ? '-lastSeenAt' : sortQ === 'sources' ? '-sourceCount' : '-score'
      // section-wise: the best few of every category on one screen (only when no single story / category is asked for)
      const grouped = q.get('group') === '1' && !one && !catQ && !['approved', 'rejected'].includes(view)
      const PER_SECTION = 5
      const sectionCount: Record<string, number> = {}
      let res: Any
      let docs: Any[]
      if (grouped) {
        // 1) light pass: which stories are the best few of each category  2) load only those in full
        // (two steps keep every query under D1's 100-value limit)
        const light = await req.payload.find({
          collection: 'news-stories' as any,
          where,
          sort: '-score',
          limit: 200,
          depth: 0,
          overrideAccess: true,
          select: { category: true, score: true } as any,
        })
        const ids: (number | string)[] = []
        for (const d of light.docs as Any[]) {
          const cid = String(typeof d.category === 'object' ? d.category?.id ?? '' : d.category ?? '')
          sectionCount[cid] = (sectionCount[cid] || 0) + 1
          if (sectionCount[cid] <= PER_SECTION && ids.length < 60) ids.push(d.id)
        }
        docs = []
        for (let i = 0; i < ids.length; i += 25) {
          const part = await req.payload.find({ collection: 'news-stories' as any, where: { id: { in: ids.slice(i, i + 25) } }, limit: 25, depth: 1, pagination: false, overrideAccess: true, select: CARD_FIELDS })
          docs.push(...(part.docs as Any[]))
        }
        docs.sort((x, y) => (Number(y.score) || 0) - (Number(x.score) || 0))
        res = { docs, totalDocs: light.totalDocs, totalPages: 1 }
      } else {
        res = await req.payload.find({ collection: 'news-stories' as any, where, sort, limit: 20, page, depth: 1, overrideAccess: true, select: CARD_FIELDS })
        docs = res.docs as Any[]
      }
      // priority tier from where a card's score stands among the cards on screen
      const scores = docs.map((d) => Number(d.score) || 0).sort((x, y) => y - x)
      const hiCut = scores[Math.max(0, Math.ceil(scores.length * 0.2) - 1)] ?? 0
      const midCut = scores[Math.max(0, Math.ceil(scores.length * 0.55) - 1)] ?? 0
      const prioOf = (d: Any) => {
        const sc = Number(d.score) || 0
        if (d.isBreaking || (sc >= hiCut && sc > 0)) return 'high'
        return sc >= midCut && sc > 0 ? 'mid' : 'low'
      }
      const whyOf = (d: Any) =>
        [
          d.isBreaking ? 'ब्रेकिंग' : '',
          d.officialCount > 0 ? 'आधिकारिक स्रोत' : '',
          d.sourceCount >= 3 ? `${d.sourceCount} जगह छपी` : '',
          d.trendHits ? 'लोग खोज रहे हैं' : '',
          d.region === 'cg' ? 'छत्तीसगढ़' : '',
          Date.now() - Date.parse(d.firstSeenAt || d.lastSeenAt || 0) < 2 * H ? 'अभी-अभी' : '',
        ]
          .filter(Boolean)
          .slice(0, 4)
      const items = await cardItems(req, docs.map((d: any) => d.id))
      const stories = docs.map((d) => ({
        prio: prioOf(d),
        why: whyOf(d),
        ...d,
        category: typeof d.category === 'object' ? d.category?.id : d.category,
        image: mediaCard(d.image),
        article: d.article && typeof d.article === 'object' ? { id: d.article.id, title: d.article.title, slug: d.article.slug, status: d.article._status } : d.article,
        duplicateOf: d.duplicateOf && typeof d.duplicateOf === 'object' ? { id: d.duplicateOf.id, title: d.duplicateOf.title } : d.duplicateOf,
        assignedTo: d.assignedTo && typeof d.assignedTo === 'object' ? { id: d.assignedTo.id, name: d.assignedTo.name } : d.assignedTo,
        items: items.get(String(d.id)) || [],
      }))

      const since = new Date(Date.now() - 24 * H).toISOString()
      const open = { status: { in: ['new', 'assigned', 'drafted'] } }
      const count = (where: Any) => req.payload.count({ collection: 'news-stories' as any, where, overrideAccess: true }).then((r) => r.totalDocs).catch(() => 0)
      const [inbox, breaking, cg, drafted, mine, approvedToday, trending] = await Promise.all([
        count({ and: [open, { lastSeenAt: { greater_than: since } }] }),
        count({ and: [open, { isBreaking: { equals: true } }, { lastSeenAt: { greater_than: since } }] }),
        count({ and: [open, { region: { equals: 'cg' } }, { lastSeenAt: { greater_than: since } }] }),
        count({ status: { equals: 'drafted' } }),
        count({ and: [{ assignedTo: { equals: req.user!.id } }, { status: { in: ['assigned', 'drafted', 'new'] } }] }),
        count({ and: [{ status: { equals: 'approved' } }, { reviewedAt: { greater_than: since } }] }),
        count({ and: [open, { trendHits: { exists: true } }, { trendHits: { not_equals: '' } }, { lastSeenAt: { greater_than: since } }] }),
      ])
      // places named in open suggestions, for the city / district filter
      const placeRows = await req.payload
        .find({
          collection: 'news-stories' as any,
          where: { and: [open, { lastSeenAt: { greater_than: new Date(Date.now() - hours * H).toISOString() } }] },
          limit: 1000,
          depth: 0,
          overrideAccess: true,
          select: { place: true, category: true } as any,
        })
        .then((r) => r.docs as Any[])
        .catch(() => [] as Any[])
      const placeCount = new Map<string, number>()
      const catCount: Record<string, number> = {}
      for (const r of placeRows) {
        if (r.place) placeCount.set(r.place, (placeCount.get(r.place) || 0) + 1)
        const cid = String(typeof r.category === 'object' ? r.category?.id : r.category)
        catCount[cid] = (catCount[cid] || 0) + 1
      }
      const places = [...placeCount.entries()].sort((a, b) => b[1] - a[1])
      const tips = await req.payload
        .count({ collection: 'news-items' as any, where: { and: [{ rights: { equals: 'signal' } }, { story: { exists: false } }, { createdAt: { greater_than: since } }] }, overrideAccess: true })
        .then((r) => r.totalDocs)
        .catch(() => 0)
      const s = await getSettings(req.payload)
      const [cats, staff, usage, keys, folder, sourceCount] = await Promise.all([
        req.payload.find({ collection: 'categories', limit: 200, depth: 0, overrideAccess: true, sort: 'order', select: { name: true, slug: true, parent: true } as any }).then((r) => r.docs),
        isMgr(req)
          ? req.payload
              .find({ collection: 'users', where: { or: [{ status: { equals: 'active' } }, { status: { exists: false } }] }, limit: 100, depth: 0, overrideAccess: true, select: { name: true, role: true } as any })
              .then((r) => r.docs)
          : Promise.resolve([]),
        usageSummary(req.payload, s),
        keyStatus(),
        aiFolder(req),
        req.payload.count({ collection: 'news-sources' as any, overrideAccess: true }).then((r) => r.totalDocs),
      ])
      return json({
        view,
        page,
        totalPages: grouped ? 1 : res.totalPages,
        total: res.totalDocs,
        stories,
        grouped,
        sectionCount: grouped ? sectionCount : undefined,
        sort: sortQ,
        counts: { inbox, breaking, cg, drafted, mine, approvedToday, trending, tips },
        places,
        catCount,
        categories: cats,
        staff,
        folder,
        sourceCount,
        me: { id: req.user!.id, role: (req.user as Any).role, name: (req.user as Any).name },
        settings: {
          enabled: s.enabled,
          autoFetch: s.autoFetch,
          provider: s.provider,
          model: s.provider === 'gemini' ? s.geminiModel : s.provider === 'openai' ? s.openaiModel : s.provider === 'groq' ? s.groqModel : s.provider === 'openrouter' ? s.openrouterModel : s.workersModel,
          strongModel: s.geminiStrongModel,
          fallback: s.fallbackToWorkers,
          keys,
          usdInr: s.usdInr,
          todayDrafts: usage.todayDrafts,
          dailyLimit: s.dailyDraftLimit,
          monthUsd: usage.monthUsd,
          monthBudget: s.monthlyBudgetUsd,
        },
      })
    },
  },
  {
    path: '/:id/draft',
    method: 'post',
    handler: async (req) => {
      const id = req.routeParams?.id as string
      if (!(await canWork(req, id))) return fail('Anumati nahi', 403)
      const b = await body(req)
      try {
        await draftStory(req.payload, id, { userId: req.user!.id, strong: Boolean(b.strong), fromHeadlines: Boolean(b.fromHeadlines) })
        return json({ ok: true })
      } catch (err) {
        return fail(err)
      }
    },
  },
  {
    path: '/:id/brief',
    method: 'post',
    handler: async (req) => {
      const id = req.routeParams?.id as string
      if (!(await canWork(req, id))) return fail('Anumati nahi', 403)
      try {
        await reporterBrief(req.payload, id, req.user!.id)
        return json({ ok: true })
      } catch (err) {
        return fail(err)
      }
    },
  },
  {
    // save edits made on the card (without approving)
    path: '/:id/save',
    method: 'post',
    handler: async (req) => {
      const id = req.routeParams?.id as string
      if (!(await canWork(req, id))) return fail('Anumati nahi', 403)
      const b = await body(req)
      const allowed = ['headline', 'excerpt', 'body', 'highlights', 'location', 'tags', 'seoTitle', 'metaDescription', 'focusKeyword', 'keywords', 'slugEn', 'socialWhatsapp', 'socialX', 'category', 'image']
      const data: Any = {}
      for (const k of allowed) if (k in b) data[k] = b[k] === '' ? null : k === 'category' || k === 'image' ? (relId(b[k]) ?? null) : b[k]
      try {
        await req.payload.update({ collection: 'news-stories' as any, id, data, depth: 0, overrideAccess: true })
        return json({ ok: true })
      } catch (err) {
        return fail(err)
      }
    },
  },
  {
    path: '/:id/approve',
    method: 'post',
    handler: async (req) => {
      const id = req.routeParams?.id as string
      const b = (await body(req)) as ApproveInput
      // Reporters may only turn their assigned card into a draft article (an editor publishes it)
      if (!isMgr(req)) {
        if (!(await canWork(req, id))) return fail('Anumati nahi', 403)
        b.mode = 'draft'
      }
      try {
        const art: Any = await approveStory(req, id, b)
        return json({ ok: true, article: { id: art.id, slug: art.slug, status: art._status }, edit: `/admin/collections/articles/${art.id}` })
      } catch (err) {
        return fail(err)
      }
    },
  },
  {
    path: '/:id/reject',
    method: 'post',
    handler: async (req) => {
      if (!isMgr(req)) return fail('Sirf Editor/Admin', 403)
      const id = req.routeParams?.id as string
      const b = await body(req)
      const reason = ['duplicate', 'minor', 'unverified', 'risky', 'offbeat', 'other'].includes(b.reason) ? b.reason : 'other'
      try {
        await req.payload.update({
          collection: 'news-stories' as any,
          id,
          data: { status: 'rejected', rejectReason: reason, rejectNote: String(b.note || '').slice(0, 200), reviewedBy: req.user!.id, reviewedAt: new Date().toISOString() } as any,
          depth: 0,
          overrideAccess: true,
        })
        if (['minor', 'unverified', 'offbeat'].includes(reason)) {
          const items = (await req.payload.find({ collection: 'news-items' as any, where: { story: { equals: id } }, limit: 30, depth: 1, overrideAccess: true })).docs
          await bumpSources(req.payload, items as Any[], 'rejectedCount')
        }
        return json({ ok: true })
      } catch (err) {
        return fail(err)
      }
    },
  },
  {
    path: '/:id/add-link',
    method: 'post',
    handler: async (req) => {
      const id = req.routeParams?.id as string
      if (!(await canWork(req, id))) return fail('Anumati nahi', 403)
      const b = await body(req)
      try {
        const r = await addOfficialLink(req, id, b.url, b.text)
        return json({ ok: true, ...r })
      } catch (err) {
        return fail(err)
      }
    },
  },
  {
    // the source site blocked us: the editor pastes the press release text by hand
    path: '/:id/item-text',
    method: 'post',
    handler: async (req) => {
      const id = req.routeParams?.id as string
      if (!(await canWork(req, id))) return fail('Anumati nahi', 403)
      const b = await body(req)
      const text = String(b.text || '').trim()
      if (text.length < 100) return fail('Kam se kam 2-3 line ka text chipkaayein')
      const it: Any = await req.payload.findByID({ collection: 'news-items' as any, id: b.itemId, depth: 0, overrideAccess: true }).catch(() => null)
      const sid = it && (typeof it.story === 'object' ? it.story?.id : it.story)
      if (!it || String(sid) !== String(id)) return fail('Ye srot is sujhav ka nahi')
      if (it.rights === 'signal') return fail('Akhbaar ka text istemal nahi ho sakta')
      await req.payload.update({ collection: 'news-items' as any, id: it.id, data: { body: text.slice(0, 9000) } as any, depth: 0, overrideAccess: true })
      return json({ ok: true })
    },
  },
  {
    // 🔎 same event in other newspapers (headline + link only)
    path: '/:id/similar',
    method: 'get',
    handler: async (req) => {
      const id = req.routeParams?.id as string
      if (!(await canWork(req, id))) return fail('Anumati nahi', 403)
      try {
        return json({ items: await similarTips(req, id) })
      } catch (err) {
        return fail(err)
      }
    },
  },
  {
    path: '/:id/attach-tip',
    method: 'post',
    handler: async (req) => {
      const id = req.routeParams?.id as string
      if (!(await canWork(req, id))) return fail('Anumati nahi', 403)
      try {
        const b: Any = await (req as any).json?.().catch(() => ({}))
        return json({ ok: true, ...(await attachTip(req, id, b.itemId)) })
      } catch (err) {
        return fail(err)
      }
    },
  },
  {
    path: '/:id/add-outlet',
    method: 'post',
    handler: async (req) => {
      const id = req.routeParams?.id as string
      if (!(await canWork(req, id))) return fail('Anumati nahi', 403)
      try {
        const b: Any = await (req as any).json?.().catch(() => ({}))
        return json({ ok: true, ...(await addOutletLink(req, id, b.url, b.title)) })
      } catch (err) {
        return fail(err)
      }
    },
  },
  {
    path: '/:id/blank-draft',
    method: 'post',
    handler: async (req) => {
      const id = req.routeParams?.id as string
      if (!(await canWork(req, id))) return fail('Anumati nahi', 403)
      try {
        const art: Any = await blankDraft(req, id)
        return json({ ok: true, edit: `/admin/collections/articles/${art.id}` })
      } catch (err) {
        return fail(err)
      }
    },
  },
  {
    path: '/:id/restore',
    method: 'post',
    handler: async (req) => {
      if (!isMgr(req)) return fail('Sirf Editor/Admin', 403)
      const id = req.routeParams?.id as string
      const st: Any = await req.payload.findByID({ collection: 'news-stories' as any, id, depth: 0, overrideAccess: true })
      await req.payload.update({ collection: 'news-stories' as any, id, data: { status: st.headline ? 'drafted' : 'new', lastSeenAt: new Date().toISOString() } as any, depth: 0, overrideAccess: true })
      return json({ ok: true })
    },
  },
  {
    path: '/:id/assign',
    method: 'post',
    handler: async (req) => {
      if (!isMgr(req)) return fail('Sirf Editor/Admin', 403)
      const id = req.routeParams?.id as string
      const b = await body(req)
      const uid = relId(b.userId) ?? null
      try {
        const st: Any = await req.payload.findByID({ collection: 'news-stories' as any, id, depth: 0, overrideAccess: true })
        await req.payload.update({
          collection: 'news-stories' as any,
          id,
          data: { assignedTo: uid, status: uid ? (st.status === 'new' ? 'assigned' : st.status) : st.status === 'assigned' ? 'new' : st.status } as any,
          depth: 0,
          overrideAccess: true,
        })
        // the reporter is told on WhatsApp (only when the story really went to someone new)
        const before = st.assignedTo && typeof st.assignedTo === 'object' ? st.assignedTo.id : st.assignedTo
        let wa: Any = null
        if (uid && String(uid) !== String(before ?? '')) {
          const { notifyAssigned } = await import('../staffWhatsapp')
          wa = await notifyAssigned(req.payload, st, uid, (req.user as Any)?.name || 'डेस्क').catch((err: Any) => ({ ok: false, error: String(err?.message || err) }))
        }
        return json({ ok: true, wa })
      } catch (err) {
        return fail(err)
      }
    },
  },
  {
    path: '/:id/official-image',
    method: 'post',
    handler: async (req) => {
      const id = req.routeParams?.id as string
      if (!(await canWork(req, id))) return fail('Anumati nahi', 403)
      try {
        const m = await saveOfficialImage(req, id)
        return json({ ok: true, media: mediaCard(m) })
      } catch (err) {
        return fail(err)
      }
    },
  },
  {
    path: '/:id/set-image',
    method: 'post',
    handler: async (req) => {
      const id = req.routeParams?.id as string
      if (!(await canWork(req, id))) return fail('Anumati nahi', 403)
      const b = await body(req)
      try {
        await req.payload.update({ collection: 'news-stories' as any, id, data: { image: relId(b.mediaId) ?? null } as any, depth: 0, overrideAccess: true })
        const m = b.mediaId ? await req.payload.findByID({ collection: 'media', id: b.mediaId, depth: 0, overrideAccess: true }) : null
        return json({ ok: true, media: mediaCard(m) })
      } catch (err) {
        return fail(err)
      }
    },
  },
  {
    // newspaper headlines no other outlet has reported yet (not shown as cards)
    path: '/tips',
    method: 'get',
    handler: async (req) => {
      if (!isMgr(req)) return fail('Sirf Editor/Admin', 403)
      const q = new URL(req.url || 'http://x').searchParams
      const hours = Math.min(72, Math.max(3, Number(q.get('hours')) || 24))
      const text = (q.get('q') || '').trim()
      const page = Math.max(1, Number(q.get('page')) || 1)
      const and: Any[] = [{ rights: { equals: 'signal' } }, { story: { exists: false } }, { createdAt: { greater_than: new Date(Date.now() - hours * H).toISOString() } }]
      if (text) and.push({ title: { like: text } })
      const res = await req.payload.find({
        collection: 'news-items' as any,
        where: { and },
        sort: '-publishedAt',
        limit: 60,
        page,
        depth: 1,
        overrideAccess: true,
        select: { title: true, link: true, publishedAt: true, source: true } as any,
      })
      const place = (q.get('place') || '').trim()
      let tips = (res.docs as Any[]).map((it) => ({
        id: it.id,
        title: it.title,
        link: it.link,
        publishedAt: it.publishedAt,
        source: (it.source as Any)?.name,
        place: detectPlace(it.title),
        category: guessCategory(it.title, null, it.title),
      }))
      if (place) tips = tips.filter((t) => t.place === place)
      return json({ tips, total: res.totalDocs, totalPages: res.totalPages, page })
    },
  },
  {
    path: '/tips/:itemId/promote',
    method: 'post',
    handler: async (req) => {
      if (!isMgr(req)) return fail('Sirf Editor/Admin', 403)
      try {
        const id = await promoteTip(req.payload, req.routeParams?.itemId as string)
        return json({ ok: true, story: id })
      } catch (err) {
        return fail(err)
      }
    },
  },
  {
    path: '/media-search',
    method: 'get',
    handler: async (req) => {
      if (!isStaff(req)) return fail('Login karein', 401)
      const q = (new URL(req.url || 'http://x').searchParams.get('q') || '').trim()
      const where: Any = q ? { or: [{ alt: { like: q } }, { caption: { like: q } }, { filename: { like: q } }, { credit: { like: q } }] } : { mimeType: { like: 'image' } }
      const res = await req.payload.find({ collection: 'media', where, sort: '-createdAt', limit: 18, depth: 0, overrideAccess: true })
      return json({ media: res.docs.filter((m: Any) => String(m.mimeType || '').startsWith('image')).map(mediaCard) })
    },
  },
  {
    // cron (internal token) or staff "refresh now"
    path: '/run',
    method: 'post',
    handler: async (req) => {
      const internal = req.headers.get('x-tt-internal') === (await deskToken())
      if (!internal && !isMgr(req)) return fail('Anumati nahi', 403)
      if (internal) {
        // 📊 live scorecards (election tally every 3 min, cricket when due) ride on the same cron
        await import('../scores').then((m) => m.tickScores(req.payload)).catch((err) => req.payload.logger.error({ err, msg: 'scores failed' }))
      }
      if (internal && new Date().getUTCMinutes() % 5 === 0) {
        // 🗞️ the daily bulletin rides on the same cron (checked every 5 minutes)
        await import('../relay').then((m) => m.maybeSendBulletin(req.payload)).catch((err) => req.payload.logger.error({ err, msg: 'bulletin failed' }))
        // 📩 the email newsletter rides on it too (sends in small batches until everyone has it)
        await import('../newsletter').then((m) => m.maybeSendNewsletter(req.payload)).catch((err) => req.payload.logger.error({ err, msg: 'newsletter failed' }))
      }
      try {
        const r = await runDesk(req.payload, { force: !internal })
        return json({ ok: true, ...r })
      } catch (err) {
        req.payload.logger.error({ err, msg: 'desk run failed' })
        return fail(err, 500)
      }
    },
  },
  {
    path: '/sources',
    method: 'get',
    handler: async (req) => {
      if (!isMgr(req)) return fail('Sirf Editor/Admin', 403)
      try {
        const res = await req.payload.find({ collection: 'news-sources' as any, limit: 300, depth: 0, sort: 'name', overrideAccess: true })
        return json({ sources: res.docs })
      } catch (err: any) {
        req.payload.logger.error({ err, msg: 'list sources failed' })
        return fail(`Srot list nahi khuli — ${String(err?.cause?.message || err?.message || err).slice(0, 300)}`, 500)
      }
    },
  },
  {
    path: '/sources/seed',
    method: 'post',
    handler: async (req) => {
      if (!hasRole(req.user, 'admin') || !isActiveUser(req.user)) return fail('Sirf Admin', 403)
      try {
      const have = await req.payload.find({ collection: 'news-sources' as any, limit: 500, depth: 0, overrideAccess: true, select: { url: true, name: true, discoveredFrom: true } as any })
      const known = new Set(have.docs.flatMap((d: Any) => [d.url, d.discoveredFrom, d.name]).filter(Boolean))
      const cats = await req.payload.find({ collection: 'categories', limit: 200, depth: 0, overrideAccess: true, select: { slug: true } as any })
      const catId = new Map(cats.docs.map((c: Any) => [c.slug, c.id]))
      let added = 0
      const errors: string[] = []
      for (const s of SEED_SOURCES) {
        if (known.has(s.url) || known.has(s.name)) continue
        try {
        await req.payload.create({
          collection: 'news-sources' as any,
          overrideAccess: true,
          data: {
            name: s.name,
            kind: s.kind,
            region: s.region,
            rights: s.rights,
            url: s.url,
            feedType: s.feedType || 'rss',
            linkPattern: s.linkPattern,
            skipPattern: s.skipPattern,
            lang: s.lang,
            creditLine: s.creditLine,
            defaultCategory: s.category ? catId.get(s.category) || (s.category === 'chhattisgarh' ? catId.get('states') : undefined) : undefined,
            intervalMin: s.intervalMin || 15,
            active: s.active !== false,
          } as any,
        })
        added++
        } catch (err: any) {
          req.payload.logger.error({ err, msg: `seed source failed: ${s.name}` })
          errors.push(`${s.name}: ${String(err?.cause?.message || err?.message || err).slice(0, 200)}`)
        }
      }
      if (!added && errors.length) return fail(`Srot nahi jude — ${errors[0]}`, 500)
      return json({ ok: true, added, errors })
      } catch (err: any) {
        req.payload.logger.error({ err, msg: 'seed sources failed' })
        return fail(`Srot list load nahi hui — ${String(err?.cause?.message || err?.message || err).slice(0, 300)}`, 500)
      }
    },
  },
  {
    path: '/sources/packs',
    method: 'get',
    handler: async (req) => {
      if (!isMgr(req)) return fail('Sirf Editor/Admin', 403)
      return json({ packs: PACKS.map((p) => ({ id: p.id, label: p.label, note: p.note, count: p.candidates.length })) })
    },
  },
  {
    // tries the candidate addresses of a pack from the live server; adds the ones that work
    path: '/sources/discover',
    method: 'post',
    handler: async (req) => {
      if (!hasRole(req.user, 'admin') || !isActiveUser(req.user)) return fail('Sirf Admin', 403)
      const b = await body(req)
      const pack = PACKS.find((p) => p.id === b.pack)
      if (!pack) return fail('Pack nahi mila')
      const offset = Math.max(0, Number(b.offset) || 0)
      const batch = pack.candidates.slice(offset, offset + 4)
      const have = await req.payload.find({ collection: 'news-sources' as any, limit: 1000, depth: 0, overrideAccess: true, select: { name: true } as any })
      const names = new Set(have.docs.map((d: Any) => d.name))
      const cats = await req.payload.find({ collection: 'categories', limit: 200, depth: 0, overrideAccess: true, select: { slug: true } as any })
      const catId = new Map(cats.docs.map((c: Any) => [c.slug, c.id]))
      const results = await Promise.all(
        batch.map(async (c) => {
          if (names.has(c.name)) return { name: c.name, ok: true, note: 'पहले से जुड़ा' }
          let lastErr = ''
          for (const t of c.tries) {
            try {
              const probe = { name: c.name, url: t.url, feedType: t.feedType, linkPattern: t.linkPattern, rights: c.rights, kind: c.kind }
              const r = await readSource(req.payload, probe, { store: false, timeout: 9000 })
              if (r.entries.length < (t.feedType === 'page' ? 3 : 1)) {
                lastErr = 'खबरों की सूची नहीं मिली'
                continue
              }
              await req.payload.create({
                collection: 'news-sources' as any,
                overrideAccess: true,
                data: {
                  name: c.name,
                  kind: c.kind,
                  region: c.region,
                  rights: c.rights,
                  url: r.discovered || t.url,
                  ...(r.discovered ? { discoveredFrom: t.url } : {}),
                  feedType: r.discovered ? 'rss' : t.feedType,
                  linkPattern: t.linkPattern,
                  lang: c.lang,
                  creditLine: c.creditLine,
                  defaultCategory: c.category ? catId.get(c.category) || (c.category === 'chhattisgarh' ? catId.get('states') : undefined) : undefined,
                  intervalMin: c.intervalMin || 15,
                  active: true,
                } as any,
              })
              return { name: c.name, ok: true, url: r.discovered || t.url, count: r.entries.length, sample: r.entries[0]?.title }
            } catch (err: any) {
              lastErr = err?.name === 'TimeoutError' ? 'साइट ने समय पर जवाब नहीं दिया' : String(err?.message || err).slice(0, 120)
            }
          }
          return { name: c.name, ok: false, error: lastErr }
        }),
      )
      const next = offset + batch.length < pack.candidates.length ? offset + batch.length : null
      return json({ results, next, total: pack.candidates.length })
    },
  },
  {
    path: '/sources/:sid/test',
    method: 'post',
    handler: async (req) => {
      if (!isMgr(req)) return fail('Sirf Editor/Admin', 403)
      const src: Any = await req.payload.findByID({ collection: 'news-sources' as any, id: req.routeParams?.sid as string, depth: 0, overrideAccess: true })
      try {
        const r = await readSource(req.payload, src, { store: false })
        return json({ ok: true, count: r.entries.length, discovered: r.discovered, sample: r.entries.slice(0, 6).map((e) => ({ title: e.title, link: e.link, published: e.published, image: Boolean(e.image) })) })
      } catch (err) {
        return fail(err)
      }
    },
  },
  {
    path: '/sources/:sid/fetch',
    method: 'post',
    handler: async (req) => {
      if (!isMgr(req)) return fail('Sirf Editor/Admin', 403)
      try {
        const r = await runDesk(req.payload, { force: true, sourceId: req.routeParams?.sid as string })
        return json({ ok: true, ...r })
      } catch (err) {
        return fail(err)
      }
    },
  },
  {
    path: '/sources/:sid/toggle',
    method: 'post',
    handler: async (req) => {
      if (!isMgr(req)) return fail('Sirf Editor/Admin', 403)
      const b = await body(req)
      await req.payload.update({ collection: 'news-sources' as any, id: req.routeParams?.sid as string, data: { active: Boolean(b.active), ...(b.active ? { failCount: 0 } : {}) } as any, depth: 0, overrideAccess: true })
      return json({ ok: true })
    },
  },
  {
    // GET /api/news-stories/reader-ping — is the India reader (for *.gov.in sites that answer only inside India) set and reachable?
    path: '/reader-ping',
    method: 'get',
    handler: async (req) => {
      if (!isMgr(req)) return fail('Sirf Editor/Admin', 403)
      const { readerStatus, fetchText } = await import('./feeds')
      const st = await readerStatus()
      if (!st.set) return json({ ok: false, message: 'India reader set nahi hai: Cloudflare mein INDIA_READER_URL (https://…) aur secret INDIA_READER_KEY banayein.' })
      if (!st.ok) return json({ ok: false, message: `India reader tak nahi pahunche: ${st.error}` })
      // one real page as proof
      const probe = await fetchText('https://dprcg.gov.in/', { timeout: 20_000 }).then((r) => `dprcg.gov.in khula (${r.text.length} akshar)`).catch((e) => `dprcg.gov.in nahi khula: ${String(e?.message || e).slice(0, 100)}`)
      return json({ ok: true, message: `India reader chalu hai. ${probe}` })
    },
  },
  {
    path: '/usage',
    method: 'get',
    handler: async (req) => {
      if (!isMgr(req)) return fail('Sirf Editor/Admin', 403)
      const s = await getSettings(req.payload)
      const [u, keys, recent] = await Promise.all([
        usageSummary(req.payload, s),
        keyStatus(),
        req.payload
          .find({ collection: 'ai-usage' as any, sort: '-createdAt', limit: 15, depth: 0, overrideAccess: true })
          .then((r) => r.docs)
          .catch(() => []),
      ])
      return json({ ...u, keys, recent, provider: s.provider, model: s.provider === 'gemini' ? s.geminiModel : s.provider === 'openai' ? s.openaiModel : s.provider === 'groq' ? s.groqModel : s.provider === 'openrouter' ? s.openrouterModel : s.workersModel, fallback: s.fallbackToWorkers })
    },
  },
]
