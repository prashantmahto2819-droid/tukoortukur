/**
 * 💬 Reader comments (shown only after an editor approves) and 📊 polls.
 * Public endpoints; spam guards: honeypot field, no links, 3 comments / 10 min and
 * one poll vote per network address. Only a salted hash of the address is kept, never the address.
 */
import type { Endpoint, Payload, PayloadRequest } from 'payload'
import { sql } from '@payloadcms/db-d1-sqlite'

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) => Response.json(data, { status, headers })

async function ipHash(req: PayloadRequest) {
  const h = req.headers
  const ip = h.get('cf-connecting-ip') || (h.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown'
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${ip}:${process.env.PAYLOAD_SECRET || req.payload.secret || 'tt'}`))
  return [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('')
}

const clean = (v: unknown, max: number) =>
  String(v ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F​-‏‪-‮]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max)

/** Phone alert to logged-in staff who allowed notifications (Push & Alerts → staff alerts). Never throws. */
async function notifyStaff(payload: Payload, msg: { title: string; body?: string; url: string; tag?: string }) {
  try {
    const { alertStaff } = await import('./push/server')
    await alertStaff(payload, msg)
  } catch (err) {
    payload.logger.error({ err, msg: 'staff alert failed' })
  }
}

const HAS_LINK = /https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|in|net|org|xyz|info|co|io|ru|cn|me|link|shop|online|site)\b/i
const body = async (req: PayloadRequest): Promise<Record<string, any>> => (await (req as any).json?.().catch(() => ({}))) || {}

export const commentEndpoints: Endpoint[] = [
  {
    // GET /api/comments/for/:articleId — approved comments, oldest first
    path: '/for/:articleId',
    method: 'get',
    handler: async (req) => {
      const id = Number(req.routeParams?.articleId)
      if (!id) return json({ comments: [] })
      const res = await req.payload.find({
        collection: 'comments' as any,
        where: { and: [{ article: { equals: id } }, { status: { equals: 'approved' } }] },
        sort: 'createdAt',
        limit: 100,
        depth: 0,
        overrideAccess: true,
      })
      return json(
        { total: res.totalDocs, comments: res.docs.map((c: any) => ({ id: c.id, name: c.name, text: c.text, at: c.createdAt, reply: c.reply || undefined })) },
        200,
        { 'Cache-Control': 'public, max-age=60' },
      )
    },
  },
  {
    // POST /api/comments/post { articleId, name, text, website } — saved as "pending"
    path: '/post',
    method: 'post',
    handler: async (req) => {
      const b = await body(req)
      if (b.website) return json({ ok: true }) // honeypot: bots fill this hidden field
      const articleId = Number(b.articleId)
      const name = clean(b.name, 40)
      const text = clean(b.text, 600)
      if (!articleId || name.length < 2 || text.length < 5) return json({ error: 'short' }, 400)
      if (HAS_LINK.test(text) || HAS_LINK.test(name)) return json({ error: 'link' }, 400)
      const art: any = await req.payload
        .findByID({ collection: 'articles', id: articleId, depth: 0, overrideAccess: true, select: { sensitiveCase: true, _status: true } as any })
        .catch(() => null)
      if (!art || art._status !== 'published' || art.sensitiveCase) return json({ error: 'closed' }, 400)
      const hash = await ipHash(req)
      const recent = await req.payload.count({
        collection: 'comments' as any,
        where: { and: [{ ipHash: { equals: hash } }, { createdAt: { greater_than: new Date(Date.now() - 10 * 60_000).toISOString() } }] },
        overrideAccess: true,
      })
      if (recent.totalDocs >= 3) return json({ error: 'slow' }, 429)
      await req.payload.create({
        collection: 'comments' as any,
        overrideAccess: true,
        depth: 0,
        data: { article: articleId, name, text, status: 'pending', ipHash: hash } as any,
      })
      await notifyStaff(req.payload, { title: '💬 Nayi tippani jaanch ke liye', body: `${name}: ${text.slice(0, 90)}`, url: '/admin/collections/comments?where[status][equals]=pending', tag: 'tt-comments' })
      return json({ ok: true })
    },
  },
]

async function votesTable(payload: Payload) {
  const db = (payload.db as any).drizzle
  await db.run(sql`CREATE TABLE IF NOT EXISTS poll_votes (poll_id integer NOT NULL, ip_hash text NOT NULL, option_id text, at text, PRIMARY KEY (poll_id, ip_hash))`)
  return db
}

const pollOut = (p: any) => {
  const options = (p.options || []).map((o: any) => ({ id: o.id, label: o.label, votes: o.votes || 0 }))
  return { id: p.id, question: p.question, options, total: options.reduce((n: number, o: any) => n + o.votes, 0) }
}

export const pollEndpoints: Endpoint[] = [
  {
    // GET /api/polls/active — the newest open poll (or null)
    path: '/active',
    method: 'get',
    handler: async (req) => {
      const now = new Date().toISOString()
      const res = await req.payload.find({
        collection: 'polls' as any,
        where: { and: [{ active: { equals: true } }, { or: [{ closesAt: { exists: false } }, { closesAt: { greater_than: now } }] }] },
        sort: '-createdAt',
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
      const p = res.docs[0]
      return json({ poll: p ? pollOut(p) : null }, 200, { 'Cache-Control': 'public, max-age=30' })
    },
  },
  {
    // POST /api/polls/:id/vote { optionId } — one vote per network address
    path: '/:id/vote',
    method: 'post',
    handler: async (req) => {
      const id = Number(req.routeParams?.id)
      const b = await body(req)
      const poll: any = await req.payload.findByID({ collection: 'polls' as any, id, depth: 0, overrideAccess: true }).catch(() => null)
      if (!poll || !poll.active || (poll.closesAt && Date.parse(poll.closesAt) < Date.now())) return json({ error: 'closed' }, 400)
      const opt = (poll.options || []).find((o: any) => String(o.id) === String(b.optionId))
      if (!opt) return json({ error: 'option' }, 400)
      const db = await votesTable(req.payload)
      const hash = await ipHash(req)
      const claim = await db.run(sql`INSERT OR IGNORE INTO poll_votes (poll_id, ip_hash, option_id, at) VALUES (${id}, ${hash}, ${String(opt.id)}, ${new Date().toISOString()})`)
      const changed = claim?.meta?.changes ?? claim?.changes ?? claim?.rowsAffected ?? 1
      if (changed) await db.run(sql`UPDATE polls_options SET votes = COALESCE(votes, 0) + 1 WHERE id = ${String(opt.id)} AND _parent_id = ${id}`)
      const fresh: any = await req.payload.findByID({ collection: 'polls' as any, id, depth: 0, overrideAccess: true })
      return json({ ok: true, already: !changed, poll: pollOut(fresh) })
    },
  },
]

export const tipEndpoints: Endpoint[] = [
  {
    // POST /api/reader-tips/send { name, phone, place, message, website } — a reader's news tip for the newsroom
    path: '/send',
    method: 'post',
    handler: async (req) => {
      const b = await body(req)
      if (b.website) return json({ ok: true }) // honeypot
      const name = clean(b.name, 60)
      const phone = String(b.phone ?? '').replace(/[^0-9+]/g, '').slice(0, 15)
      const place = clean(b.place, 60)
      const message = clean(b.message, 2000)
      if (name.length < 2 || message.length < 20) return json({ error: 'short' }, 400)
      if (phone && phone.replace(/\D/g, '').length < 10) return json({ error: 'phone' }, 400)
      const hash = await ipHash(req)
      const recent = await req.payload.count({
        collection: 'reader-tips' as any,
        where: { and: [{ ipHash: { equals: hash } }, { createdAt: { greater_than: new Date(Date.now() - 3600_000).toISOString() } }] },
        overrideAccess: true,
      })
      if (recent.totalDocs >= 3) return json({ error: 'slow' }, 429)
      await req.payload.create({
        collection: 'reader-tips' as any,
        overrideAccess: true,
        depth: 0,
        data: { name, phone: phone || undefined, place: place || undefined, message, status: 'new', ipHash: hash } as any,
      })
      await notifyStaff(req.payload, { title: `📨 Paathak ki khabar${place ? ` — ${place}` : ''}`, body: message.slice(0, 110), url: '/admin/collections/reader-tips?where[status][equals]=new', tag: 'tt-tips' })
      return json({ ok: true })
    },
  },
]
