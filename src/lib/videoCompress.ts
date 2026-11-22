/**
 * 🎬 Uploaded videos are made lighter by our own Vividora studio (its "compressor" tool, on our own server).
 *
 *   upload → the file is in R2 and plays at once
 *   cron   → Vividora is asked to fetch that file by its public address and compress it (720p, 30 fps, H.264)
 *   cron   → when the job is done, the smaller file is brought back and put in R2 under the SAME name;
 *            the original is kept under "originals/<name>"; both library copies in Vividora are removed
 *
 * Nothing here can break a reel: until the smaller file is safely in R2, the original keeps playing, and a
 * failed or unreachable Vividora only leaves the original in place.
 *
 * Secret VIVIDORA_API_KEY (a "vk_…" key, role editor) switches this on. Variable VIVIDORA_URL changes the address.
 */
import { sql } from '@payloadcms/db-d1-sqlite'
import type { Endpoint, Payload } from 'payload'

const BASE = 'https://studio.vividbrandify.com'
const MIN_BYTES = 3_000_000 // smaller files are left alone
const MAX_BYTES = 280_000_000 // Vividora's own import limit is 300 MB
const OPTS = { preset: 'custom', target_mb: 0, crf: 26, max_h: 720, fps: 30, audio_kbps: 96 }

type Job = { media_id: number; file: string; state: string; vsrc: string | null; vjob: string | null; before: number | null; after: number | null; error: string | null; at: string }

async function env(): Promise<Record<string, any>> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare')
    const c = await getCloudflareContext({ async: true })
    return { ...(process.env as any), ...(c.env as any) }
  } catch {
    return process.env as any
  }
}

async function table(payload: Payload) {
  const db = (payload.db as any).drizzle
  await db.run(sql`CREATE TABLE IF NOT EXISTS video_jobs (
    media_id integer PRIMARY KEY, file text NOT NULL, state text NOT NULL, vsrc text, vjob text,
    before integer, after integer, error text, at text)`)
  return db
}
const rows = (r: any): any[] => (Array.isArray(r) ? r : r?.results || r?.rows || [])
const now = () => new Date().toISOString()

function api(e: Record<string, any>) {
  const base = String(e.VIVIDORA_URL || BASE).replace(/\/+$/, '')
  const key = String(e.VIVIDORA_API_KEY || '')
  if (!/^https:\/\//.test(base) || !key.startsWith('vk_')) return null
  const call = async (method: string, path: string, body?: unknown, timeout = 25_000) => {
    const res = await fetch(`${base}/api${path}`, {
      method,
      headers: { Authorization: `Bearer ${key}`, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeout),
    })
    return res
  }
  const json = async (method: string, path: string, body?: unknown, timeout?: number) => {
    const res = await call(method, path, body, timeout)
    const j: any = await res.json().catch(() => null)
    if (!res.ok) throw new Error(`Vividora ${path.split('?')[0]}: ${String(j?.error || j?.detail || j?.message || `HTTP ${res.status}`).slice(0, 140)}`)
    return j
  }
  return { call, json }
}

const fail = (db: any, id: number, error: string) => db.run(sql`UPDATE video_jobs SET state = 'failed', error = ${error.slice(0, 300)}, at = ${now()} WHERE media_id = ${id}`)

/** Cron, every minute: one small step. Never throws. */
export async function tickVideo(payload: Payload) {
  try {
    const e = await env()
    const v = api(e)
    if (!v) return null
    const db = await table(payload)

    // 1. new uploads → the list
    const fresh = await payload.find({
      collection: 'media',
      where: { and: [{ mimeType: { equals: 'video/mp4' } }, { createdAt: { greater_than: new Date(Date.now() - 3 * 86400_000).toISOString() } }] },
      limit: 20,
      depth: 0,
      sort: '-createdAt',
      overrideAccess: true,
    })
    for (const m of fresh.docs as any[]) {
      if (!m.filename) continue
      const state = !m.filesize || m.filesize < MIN_BYTES ? 'small' : m.filesize > MAX_BYTES ? 'too-big' : 'new'
      await db.run(sql`INSERT OR IGNORE INTO video_jobs (media_id, file, state, before, at) VALUES (${m.id}, ${m.filename}, ${state}, ${m.filesize || 0}, ${now()})`)
    }

    // a step that was cut off mid-way (the run ended while Vividora was still fetching) is not left hanging
    await db.run(sql`UPDATE video_jobs SET state = 'failed', error = 'bhejte samay ruk gaya — dobara koshish karein', at = ${now()} WHERE state = 'sending' AND at < ${new Date(Date.now() - 15 * 60_000).toISOString()}`)

    // 2. jobs already with Vividora: done?
    const sent = rows(await db.all(sql`SELECT * FROM video_jobs WHERE state = 'sent' ORDER BY at LIMIT 4`)) as Job[]
    if (sent.length) {
      const list = await v.json('GET', '/compress')
      for (const job of sent) {
        const j = (list?.jobs || []).find((x: any) => x.id === job.vjob)
        // a job that fell off Vividora's list (it keeps the last 40) or sat for 3 hours is given up
        if (!j) {
          if (Date.now() - Date.parse(job.at) > 3 * 3600_000) await fail(db, job.media_id, 'Vividora mein job nahi mila')
          continue
        }
        if (j.status === 'failed' || j.status === 'cancelled') {
          await fail(db, job.media_id, `Vividora: ${j.error || j.status}`)
          if (job.vsrc) await v.call('DELETE', `/library/${job.vsrc}`).catch(() => null)
          continue
        }
        if (j.status !== 'done') continue
        const outId: string | undefined = j.item?.id || j.result?.library_id
        const outSize = Number(j.item?.size || j.result?.size || 0)
        const clean = async () => {
          if (job.vsrc) await v.call('DELETE', `/library/${job.vsrc}`).catch(() => null)
          if (outId) await v.call('DELETE', `/library/${outId}`).catch(() => null)
        }
        if (!outId) {
          await fail(db, job.media_id, 'Vividora ne file nahi di')
          continue
        }
        // not worth swapping when it is not clearly smaller
        if (!outSize || outSize < 50_000 || outSize > (job.before || 0) * 0.9) {
          await db.run(sql`UPDATE video_jobs SET state = 'kept', after = ${outSize}, error = 'chhoti nahi hui — asli file hi rakhi', at = ${now()} WHERE media_id = ${job.media_id}`)
          await clean()
          continue
        }
        const r2 = e.R2
        const orig = await r2.get(job.file)
        if (!orig) {
          await fail(db, job.media_id, 'R2 mein asli file nahi mili')
          await clean()
          continue
        }
        // the original is kept aside first
        await r2.put(`originals/${job.file}`, orig.body, { httpMetadata: { contentType: 'video/mp4' } })
        const res = await v.call('GET', `/v1/files/${outId}`, undefined, 120_000)
        const len = Number(res.headers.get('content-length') || 0) || outSize
        if (!res.ok || !res.body || !len) {
          await fail(db, job.media_id, `Vividora se file nahi aayi (HTTP ${res.status})`)
          continue
        }
        // R2 wants to know the length of a stream before it starts
        const fixed = new (globalThis as any).FixedLengthStream(len)
        const pump = res.body.pipeTo(fixed.writable)
        await Promise.all([r2.put(job.file, fixed.readable, { httpMetadata: { contentType: 'video/mp4', cacheControl: 'public, max-age=86400' } }), pump])
        await db.run(sql`UPDATE media SET filesize = ${len} WHERE id = ${job.media_id}`)
        await db.run(sql`UPDATE video_jobs SET state = 'done', after = ${len}, error = NULL, at = ${now()} WHERE media_id = ${job.media_id}`)
        await clean()
        payload.logger.info({ msg: 'video compressed', file: job.file, before: job.before, after: len })
        return { done: job.file } // one swap a minute is plenty
      }
    }

    // 3. one new file → Vividora fetches it itself by its public address, then the compress job is queued
    const next = rows(await db.all(sql`SELECT * FROM video_jobs WHERE state = 'new' ORDER BY at LIMIT 1`))[0] as Job | undefined
    if (next) {
      // claimed first, so an overlapping run cannot send the same file twice
      await db.run(sql`UPDATE video_jobs SET state = 'sending', at = ${now()} WHERE media_id = ${next.media_id} AND state = 'new'`)
      try {
        const site = String(e.SITE_URL || 'https://tukoortukur.com').replace(/\/+$/, '')
        const item = await v.json('POST', '/library/import', { url: `${site}/api/media/file/${encodeURIComponent(next.file)}`, kind: 'broll', title: `tukoor-${next.media_id}`, source: 'tukoortukur', license: 'own' }, 150_000)
        const started = await v.json('POST', '/compress', { library_id: item.id, ...OPTS })
        await db.run(sql`UPDATE video_jobs SET state = 'sent', vsrc = ${item.id}, vjob = ${started?.job?.id || ''}, at = ${now()} WHERE media_id = ${next.media_id}`)
      } catch (err: any) {
        await fail(db, next.media_id, String(err?.message || err))
      }
    }
    return null
  } catch (err) {
    payload.logger.error({ err, msg: 'video compress tick failed' })
    return null
  }
}

const staff = (req: any) => ['admin', 'editor'].includes(req.user?.role)

export const videoEndpoints: Endpoint[] = [
  {
    // GET /api/media/video-jobs — what happened to each uploaded video (Editor / Admin)
    path: '/video-jobs',
    method: 'get',
    handler: async (req) => {
      if (!staff(req)) return Response.json({ error: 'Sirf Editor/Admin' }, { status: 403 })
      const on = !!api(await env())
      const db = await table(req.payload)
      const list = rows(await db.all(sql`SELECT * FROM video_jobs ORDER BY at DESC LIMIT 60`)) as Job[]
      const mb = (n: number | null) => (n ? `${(n / 1e6).toFixed(1)} MB` : '—')
      return Response.json({
        on,
        note: on ? undefined : 'Chalu nahi: Cloudflare mein secret VIVIDORA_API_KEY (vk_…) banayein.',
        jobs: list.map((j) => ({ media: j.media_id, file: j.file, state: j.state, before: mb(j.before), after: mb(j.after), saved: j.before && j.after ? `${Math.round((1 - j.after / j.before) * 100)}%` : '', error: j.error || undefined, at: j.at })),
      })
    },
  },
  {
    // POST /api/media/video-jobs/:id/retry — try a failed / skipped video again
    path: '/video-jobs/:id/retry',
    method: 'post',
    handler: async (req) => {
      if (!staff(req)) return Response.json({ error: 'Sirf Editor/Admin' }, { status: 403 })
      const id = Number(req.routeParams?.id)
      const db = await table(req.payload)
      await db.run(sql`UPDATE video_jobs SET state = 'new', error = NULL, vsrc = NULL, vjob = NULL, at = ${now()} WHERE media_id = ${id} AND state IN ('failed', 'kept', 'sending')`)
      return Response.json({ ok: true })
    },
  },
]
