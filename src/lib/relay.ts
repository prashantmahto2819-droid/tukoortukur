/**
 * 📣 Auto-post a published article's link to official channels / groups.
 *  - telegram: Telegram Bot API (bot must be admin of the channel / member of the group)
 *  - whapi:    WhatsApp channel (@newsletter) or group (@g.us) through the Whapi.cloud relay API
 *  - webhook:  POST JSON to any relay URL (Relay.app, Make, Zapier, n8n, own server…)
 * Tokens / URLs come from Cloudflare secrets (only the secret's NAME is saved in the admin).
 * Each article goes to each target once: a row in relay_log claims it before sending.
 */
import type { Endpoint, Payload } from 'payload'
import { sql } from '@payloadcms/db-d1-sqlite'
import { hasRole } from '../access'

export const DEFAULT_TEMPLATE = '{breaking}*{title}*\n\n{excerpt}\n\n👉 पूरी खबर: {url}'

type Target = {
  id: string
  bulletin?: boolean
  label?: string
  kind: 'vividrelay' | 'telegram' | 'whapi' | 'webhook'
  relayUrl?: string
  relayKey?: string
  enabled?: boolean
  chatId?: string
  secretName?: string
  categories?: string
  breakingOnly?: boolean
  withImage?: boolean
  template?: string
}

export type RelayPost = {
  articleId: number | string
  title: string
  excerpt?: string
  url: string
  image?: string
  category?: string
  categorySlug?: string
  isBreaking?: boolean
  /** ready-made message (daily bulletin): used as it is instead of the per-channel format */
  rawText?: string
  extId?: string
  event?: string
}

async function getEnv(): Promise<Record<string, any>> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare')
    const { env } = await getCloudflareContext({ async: true })
    return { ...(process.env as any), ...(env as any) }
  } catch {
    return process.env as any
  }
}

async function ensureLog(payload: Payload) {
  const db = (payload.db as any).drizzle
  await db.run(sql`CREATE TABLE IF NOT EXISTS relay_log (
    article_id integer NOT NULL, target_id text NOT NULL, target_label text, status text,
    error text, at text, PRIMARY KEY (article_id, target_id))`)
  return db
}

export function renderText(t: Target, p: RelayPost) {
  const tpl = (t.template || '').trim() || DEFAULT_TEMPLATE
  return tpl
    .replace(/\{breaking\}/g, p.isBreaking ? '🔴 ब्रेकिंग: ' : '')
    .replace(/\{title\}/g, p.title || '')
    .replace(/\{excerpt\}/g, p.excerpt || '')
    .replace(/\{url\}/g, p.url)
    .replace(/\{category\}/g, p.category || '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
/** *bold* (WhatsApp style) → Telegram HTML */
const tgHtml = (s: string) => esc(s).replace(/\*([^*\n]+)\*/g, '<b>$1</b>')

async function readErr(res: Response) {
  const txt = await res.text().catch(() => '')
  return `HTTP ${res.status} ${txt.slice(0, 200)}`
}


/** HMAC-SHA256 hex of `${ts}.${body}` — Vivid Relay's X-Relay-Signature. */
async function relaySign(secret: string, ts: string, body: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(`${ts}.${body}`))
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

async function relayFetch(t: Target, secret: string, path: string, body?: string) {
  if (!t.relayKey) throw new Error('Vivid Relay ki website key khaali hai')
  const base = (t.relayUrl || 'https://relay.vividbrandify.com').replace(/\/$/, '')
  if (!/^https:\/\//.test(base)) throw new Error('Vivid Relay ka pata https:// se shuru hona chahiye')
  const ts = String(Math.floor(Date.now() / 1000))
  const res = await fetch(base + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      'content-type': 'application/json',
      'X-Relay-Key': t.relayKey.trim(),
      'X-Relay-Timestamp': ts,
      'X-Relay-Signature': `sha256=${await relaySign(String(secret).trim(), ts, body ?? '')}`,
    },
    body,
    signal: AbortSignal.timeout(15000),
  })
  const j: any = await res.json().catch(() => null)
  if (!res.ok || !j?.ok) throw new Error(`Vivid Relay: ${j?.error?.message || j?.error || j?.message || `HTTP ${res.status}`}`)
  return j
}

/** Connection test (no post is created). */
export async function relayPing(t: Target, env?: Record<string, any>) {
  env = env || (await getEnv())
  const secret = t.secretName ? env[t.secretName] : undefined
  if (!secret) throw new Error(`Secret "${t.secretName}" Cloudflare mein nahi mila`)
  return relayFetch(t, secret, '/api/inbound/ping')
}

export async function sendTo(t: Target, p: RelayPost, env?: Record<string, any>): Promise<string | void> {
  env = env || (await getEnv())
  const secret = t.secretName ? env[t.secretName] : undefined
  if (!secret) throw new Error(`Secret "${t.secretName}" Cloudflare mein nahi mila`)
  const text = p.rawText ?? renderText(t, p)
  const img = t.withImage !== false ? p.image : undefined
  const signal = AbortSignal.timeout(15000)

  if (t.kind === 'vividrelay') {
    // Vivid Relay's Link Publisher: its website "routes" pick the number and the groups/channels
    // by category; with route "auto" on it goes straight out, otherwise it waits in its approval inbox.
    const j = await relayFetch(
      t,
      secret,
      '/api/inbound',
      JSON.stringify({
        id: p.extId || `tukoortukur-${p.articleId}`,
        event: 'post.published',
        title: `${p.isBreaking ? '🔴 ' : ''}${p.title}`,
        summary: p.excerpt || '',
        text: p.rawText || (t.template || '').trim() ? text : undefined,
        url: p.url,
        image: t.withImage !== false ? p.image || '' : '',
        category: p.categorySlug || '',
        auto: true,
      }),
    )
    return String(j.status || 'queued')
  }

  if (t.kind === 'telegram') {
    if (!t.chatId) throw new Error('Telegram chat ID khaali hai')
    const base = `https://api.telegram.org/bot${secret}`
    const html = tgHtml(text)
    // photo captions are limited to 1024 characters — longer posts go as a normal message
    const usePhoto = img && html.length <= 1024
    const res = await fetch(`${base}/${usePhoto ? 'sendPhoto' : 'sendMessage'}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(
        usePhoto
          ? { chat_id: t.chatId, photo: img, caption: html, parse_mode: 'HTML' }
          : { chat_id: t.chatId, text: html, parse_mode: 'HTML', link_preview_options: { url: p.url, prefer_large_media: true } },
      ),
      signal,
    })
    const j: any = await res.json().catch(() => null)
    if (!res.ok || !j?.ok) throw new Error(`Telegram: ${j?.description || res.status}`)
    return
  }

  if (t.kind === 'whapi') {
    if (!t.chatId) throw new Error('WhatsApp channel/group ID khaali hai')
    const headers = { accept: 'application/json', authorization: `Bearer ${secret}`, 'content-type': 'application/json' }
    const res = img
      ? await fetch('https://gate.whapi.cloud/messages/image', {
          method: 'POST',
          headers,
          body: JSON.stringify({ to: t.chatId, media: img, caption: text }),
          signal,
        })
      : await fetch('https://gate.whapi.cloud/messages/text', {
          method: 'POST',
          headers,
          body: JSON.stringify({ to: t.chatId, body: text }),
          signal,
        })
    if (!res.ok) throw new Error(`WhatsApp (Whapi): ${await readErr(res)}`)
    return
  }

  if (t.kind === 'webhook') {
    if (!/^https:\/\//.test(String(secret))) throw new Error('Webhook secret mein https:// URL hona chahiye')
    const res = await fetch(String(secret), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        event: p.event || 'article.published',
        target: t.label,
        chatId: t.chatId || undefined,
        text,
        title: p.title,
        excerpt: p.excerpt || '',
        url: p.url,
        image: p.image || '',
        category: p.category || '',
        isBreaking: Boolean(p.isBreaking),
        articleId: p.articleId,
      }),
      signal,
    })
    if (!res.ok) throw new Error(`Webhook: ${await readErr(res)}`)
    return
  }
  throw new Error(`Anjaan prakaar: ${t.kind}`)
}

function matches(t: Target, p: RelayPost) {
  if (t.enabled === false) return false
  if (t.breakingOnly && !p.isBreaking) return false
  const cats = (t.categories || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
  if (cats.length && !cats.includes((p.categorySlug || '').toLowerCase())) return false
  return true
}

/** Send one post to every matching target, at most once per target. Never throws. */
export async function relayPost(payload: Payload, p: RelayPost, opts: { force?: boolean } = {}) {
  const out: { target: string; ok: boolean; status?: string; error?: string; skipped?: boolean }[] = []
  try {
    const g: any = await payload.findGlobal({ slug: 'social-relay' as any, overrideAccess: true, depth: 0 })
    if (!g || g.enabled === false) return out
    const targets: Target[] = (g.targets || []).filter((t: Target) => matches(t, p))
    if (!targets.length) return out
    const db = await ensureLog(payload)
    const env = await getEnv()
    const aid = Number(p.articleId)
    for (const t of targets) {
      const now = new Date().toISOString()
      if (opts.force) {
        await db.run(sql`DELETE FROM relay_log WHERE article_id = ${aid} AND target_id = ${t.id}`)
      }
      // claim first, so two saves at the same moment can't post twice
      const claim = await db.run(
        sql`INSERT OR IGNORE INTO relay_log (article_id, target_id, target_label, status, at) VALUES (${aid}, ${t.id}, ${t.label || t.kind}, 'sending', ${now})`,
      )
      const changed = claim?.meta?.changes ?? claim?.changes ?? claim?.rowsAffected ?? 1
      if (!changed) {
        out.push({ target: t.label || t.kind, ok: true, skipped: true })
        continue
      }
      try {
        const st = (await sendTo(t, p, env)) || 'sent'
        await db.run(sql`UPDATE relay_log SET status = ${st}, error = NULL, at = ${new Date().toISOString()} WHERE article_id = ${aid} AND target_id = ${t.id}`)
        out.push({ target: t.label || t.kind, ok: true, status: st })
      } catch (err: any) {
        const msg = String(err?.message || err).slice(0, 300)
        await db.run(sql`UPDATE relay_log SET status = 'failed', error = ${msg} WHERE article_id = ${aid} AND target_id = ${t.id}`)
        out.push({ target: t.label || t.kind, ok: false, error: msg })
        payload.logger.error({ msg: `relay failed: ${t.label}`, err: msg })
      }
    }
  } catch (err) {
    payload.logger.error({ err, msg: 'relay failed' })
  }
  return out
}

/** Build the post for an article (works with depth 0 or populated docs). */
export async function postFromArticle(payload: Payload, doc: any): Promise<RelayPost> {
  const catId = typeof doc.category === 'object' ? doc.category?.id : doc.category
  const cat: any = catId
    ? await payload.findByID({ collection: 'categories', id: catId, depth: 0, overrideAccess: true }).catch(() => null)
    : null
  let hero: any = typeof doc.heroImage === 'object' ? doc.heroImage : null
  if (!hero && doc.heroImage) {
    hero = await payload.findByID({ collection: 'media', id: doc.heroImage, depth: 0, overrideAccess: true }).catch(() => null)
  }
  const site = (process.env.SITE_URL || 'https://tukoortukur.com').replace(/\/$/, '')
  return {
    articleId: doc.id,
    title: doc.title,
    excerpt: doc.excerpt || '',
    url: `${site}/${cat?.slug || 'news'}/${doc.slug}`,
    image: hero?.filename ? `${site}/img/1200/${encodeURIComponent(hero.filename)}` : undefined,
    category: cat?.title || cat?.name || '',
    categorySlug: cat?.slug || '',
    isBreaking: Boolean(doc.isBreaking),
  }
}

/** Run in the background on Workers so publishing is never slowed down. */
export async function relayInBackground(payload: Payload, doc: any) {
  const job = (async () => relayPost(payload, await postFromArticle(payload, doc)))().catch((err) =>
    payload.logger.error({ err, msg: 'relay failed' }),
  )
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare')
    const { ctx } = await getCloudflareContext({ async: true })
    ctx.waitUntil(job)
  } catch {
    await job
  }
}

const adminOnly = (req: any) => hasRole(req.user, 'admin')

export const relayEndpoints: Endpoint[] = [
  {
    // GET /api/globals/social-relay/bulletin — preview of the bulletin text (nothing is sent)
    path: '/bulletin',
    method: 'get',
    handler: async (req) => {
      if (!adminOnly(req)) return Response.json({ error: 'Sirf Admin' }, { status: 403 })
      const g: any = await req.payload.findGlobal({ slug: 'social-relay' as any, overrideAccess: true, depth: 0 })
      const b = await buildBulletin(req.payload, g, 24)
      const targets = (g?.targets || []).filter((t: Target) => t.enabled !== false && t.bulletin !== false).map((t: Target) => t.label || t.kind)
      return Response.json({ ...b, targets, enabled: Boolean(g?.bulletinEnabled), times: parseTimes(g?.bulletinTimes).map((m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`), last: g?.bulletinLast || null })
    },
  },
  {
    // POST /api/globals/social-relay/bulletin-tick — what the cron does (admin can trigger the check by hand)
    path: '/bulletin-tick',
    method: 'post',
    handler: async (req) => {
      if (!adminOnly(req)) return Response.json({ error: 'Sirf Admin' }, { status: 403 })
      return Response.json({ result: await maybeSendBulletin(req.payload) })
    },
  },
  {
    // POST /api/globals/social-relay/bulletin — send it now (admin's own click)
    path: '/bulletin',
    method: 'post',
    handler: async (req) => {
      if (!adminOnly(req)) return Response.json({ error: 'Sirf Admin' }, { status: 403 })
      const g: any = await req.payload.findGlobal({ slug: 'social-relay' as any, overrideAccess: true, depth: 0 })
      const d = new Date(Date.now() + IST)
      const key = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} manual`
      const r = await sendBulletin(req.payload, g, key, 24)
      return Response.json(r)
    },
  },
  {
    // POST /api/globals/social-relay/test  { targetId }  — sends the latest published article (or a sample)
    path: '/test',
    method: 'post',
    handler: async (req) => {
      if (!adminOnly(req)) return Response.json({ error: 'Sirf Admin' }, { status: 403 })
      const body: any = await (req as any).json?.().catch(() => ({}))
      const g: any = await req.payload.findGlobal({ slug: 'social-relay' as any, overrideAccess: true, depth: 0 })
      const t: Target | undefined = (g?.targets || []).find((x: Target) => x.id === body?.targetId)
      if (!t) return Response.json({ error: 'Pehle "Save" dabayein, phir test karein' }, { status: 400 })
      const latest = await req.payload.find({
        collection: 'articles',
        where: { _status: { equals: 'published' } },
        sort: '-publishedAt',
        limit: 1,
        depth: 1,
        overrideAccess: true,
      })
      const doc = latest.docs[0]
      const p: RelayPost = doc
        ? await postFromArticle(req.payload, doc)
        : { articleId: 0, title: 'Tukoor Tukur — test post', excerpt: 'Ye auto-post ka test hai.', url: process.env.SITE_URL || 'https://tukoortukur.com' }
      p.title = `🧪 TEST — ${p.title}`
      if (t.kind === 'vividrelay') {
        try {
          const j = await relayPing(t)
          return Response.json({
            ok: true,
            message: `Vivid Relay se jud gaya ✅ (website "${j.website}", ${j.routes} route). Asli post agli publish par jaayegi — test ke liye koi post nahi banayi.`,
          })
        } catch (err: any) {
          return Response.json({ ok: false, error: String(err?.message || err) }, { status: 200 })
        }
      }
      try {
        await sendTo(t, p)
        return Response.json({ ok: true, message: `"${t.label}" mein test post chala gaya` })
      } catch (err: any) {
        return Response.json({ ok: false, error: String(err?.message || err) }, { status: 200 })
      }
    },
  },
  {
    // GET /api/globals/social-relay/log — last 30 sends
    path: '/log',
    method: 'get',
    handler: async (req) => {
      if (!adminOnly(req)) return Response.json({ error: 'Sirf Admin' }, { status: 403 })
      const db = await ensureLog(req.payload)
      const rows = await db.all(
        sql`SELECT l.article_id, l.target_label, l.status, l.error, l.at, a.title FROM relay_log l LEFT JOIN articles_locales a ON a._parent_id = l.article_id AND a._locale = 'hi' ORDER BY l.at DESC LIMIT 30`,
      )
      return Response.json({ rows })
    },
  },
  {
    // POST /api/globals/social-relay/resend/:articleId — post again (failed or new channel)
    path: '/resend/:articleId',
    method: 'post',
    handler: async (req) => {
      if (!adminOnly(req)) return Response.json({ error: 'Sirf Admin' }, { status: 403 })
      const id = Number(req.routeParams?.articleId)
      const doc: any = await req.payload.findByID({ collection: 'articles', id, depth: 1, overrideAccess: true }).catch(() => null)
      if (!doc || doc._status !== 'published') return Response.json({ error: 'Published khabar nahi mili' }, { status: 404 })
      const results = await relayPost(req.payload, await postFromArticle(req.payload, doc), { force: true })
      return Response.json({ results })
    },
  },
]


// ───────────────────────── 🗞️ Daily bulletin ─────────────────────────

const IST = 5.5 * 3600_000
const pad = (n: number) => String(n).padStart(2, '0')
const NUM = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟']

/** "07:30, 19:30" → minutes of the day [450, 1170] */
export function parseTimes(v: unknown): number[] {
  return [...new Set(
    String(v || '')
      .split(/[,;\s]+/)
      .map((x) => x.trim().match(/^(\d{1,2})[:.](\d{2})$/))
      .filter((m): m is RegExpMatchArray => !!m && Number(m[1]) < 24 && Number(m[2]) < 60)
      .map((m) => Number(m[1]) * 60 + Number(m[2])),
  )].sort((a, b) => a - b)
}

/** The bulletin text: most-read stories of the period, each with its link. */
export async function buildBulletin(payload: Payload, g: any, hours = 24) {
  const site = (process.env.SITE_URL || 'https://tukoortukur.com').replace(/\/$/, '')
  const now = Date.now()
  const res = await payload.find({
    collection: 'articles',
    locale: 'hi',
    depth: 1,
    limit: 40,
    sort: '-publishedAt',
    overrideAccess: true,
    select: { title: true, slug: true, category: true, publishedAt: true, views: true, sensitiveCase: true, isBreaking: true } as any,
    where: {
      and: [
        { _status: { equals: 'published' } },
        { publishedAt: { less_than_equal: new Date(now).toISOString() } },
        { publishedAt: { greater_than: new Date(now - hours * 3600_000).toISOString() } },
      ],
    },
  })
  const count = Math.min(10, Math.max(1, Number(g?.bulletinCount) || 5))
  const picks = (res.docs as any[])
    .filter((a) => !a.sensitiveCase && a.title && a.slug)
    .sort((a, b) => Number(Boolean(b.isBreaking)) - Number(Boolean(a.isBreaking)) || (b.views || 0) - (a.views || 0) || Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .slice(0, count)
  if (!picks.length) return { text: '', count: 0, title: '' }
  const d = new Date(now + IST)
  const date = `${d.getUTCDate()} ${['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'][d.getUTCMonth()]}`
  const title = `${String(g?.bulletinTitle || '').trim() || 'आज की बड़ी खबरें'} — ${date}`
  const lines = picks.map((a, i) => {
    const cat = typeof a.category === 'object' ? a.category?.slug : ''
    return `${NUM[i]} *${String(a.title).trim()}*\n${site}/${cat || 'news'}/${a.slug}`
  })
  const text = `🗞️ *${title}*\n\n${lines.join('\n\n')}\n\n📲 और खबरें: ${site}`
  return { text, count: picks.length, title }
}

/** Send the bulletin to every channel/group that has "bulletin" ticked. Never throws. */
export async function sendBulletin(payload: Payload, g: any, key: string, hours = 24) {
  const out: { target: string; ok: boolean; status?: string; error?: string }[] = []
  const b = await buildBulletin(payload, g, hours)
  if (!b.count) return { sent: out, count: 0, text: '' }
  const targets: Target[] = (g.targets || []).filter((t: Target) => t.enabled !== false && t.bulletin !== false)
  const site = (process.env.SITE_URL || 'https://tukoortukur.com').replace(/\/$/, '')
  const db = await ensureLog(payload)
  const env = await getEnv()
  const logId = -Number(key.replace(/\D/g, '').slice(2, 12)) // negative id = a bulletin row in relay_log
  for (const t of targets) {
    const post: RelayPost = { articleId: logId, title: b.title, url: site, rawText: b.text, extId: `tukoortukur-bulletin-${key.replace(/\W+/g, '-')}`, event: 'bulletin', categorySlug: 'bulletin', category: 'Bulletin' }
    try {
      const st = (await sendTo({ ...t, withImage: false }, post, env)) || 'sent'
      await db.run(sql`INSERT OR REPLACE INTO relay_log (article_id, target_id, target_label, status, error, at) VALUES (${logId}, ${t.id}, ${`🗞️ ${t.label || t.kind}`}, ${st}, NULL, ${new Date().toISOString()})`)
      out.push({ target: t.label || t.kind, ok: true, status: st })
    } catch (err: any) {
      const msg = String(err?.message || err).slice(0, 300)
      await db.run(sql`INSERT OR REPLACE INTO relay_log (article_id, target_id, target_label, status, error, at) VALUES (${logId}, ${t.id}, ${`🗞️ ${t.label || t.kind}`}, 'failed', ${msg}, ${new Date().toISOString()})`)
      out.push({ target: t.label || t.kind, ok: false, error: msg })
    }
  }
  return { sent: out, count: b.count, text: b.text }
}

/**
 * Called by the cron every few minutes: when a bulletin time (IST) has come within the last
 * 20 minutes and that slot was not sent yet, send it once.
 */
export async function maybeSendBulletin(payload: Payload) {
  const g: any = await payload.findGlobal({ slug: 'social-relay' as any, overrideAccess: true, depth: 0 })
  if (!g || g.enabled === false || !g.bulletinEnabled) return null
  const times = parseTimes(g.bulletinTimes)
  if (!times.length) return null
  const d = new Date(Date.now() + IST)
  const mins = d.getUTCHours() * 60 + d.getUTCMinutes()
  const slot = times.filter((t) => mins >= t && mins < t + 20).pop()
  if (slot === undefined) return null
  const key = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(Math.floor(slot / 60))}:${pad(slot % 60)}`
  if (g.bulletinLast === key) return null
  // claim the slot first so two cron runs can't both send it
  const db = (payload.db as any).drizzle
  const claim = await db.run(sql`UPDATE social_relay SET bulletin_last = ${key} WHERE bulletin_last IS NOT ${key}`)
  if (!(claim?.meta?.changes ?? claim?.changes ?? claim?.rowsAffected ?? 1)) return null
  // stories since the previous bulletin time (6 to 24 hours)
  const i = times.indexOf(slot)
  const prev = times.length > 1 ? times[(i - 1 + times.length) % times.length] : slot
  const gap = times.length > 1 ? ((slot - prev + 1440) % 1440) / 60 : 24
  const r = await sendBulletin(payload, g, key, Math.min(24, Math.max(6, gap)))
  payload.logger.info({ msg: 'bulletin', key, count: r.count, sent: r.sent })
  return { key, ...r }
}
