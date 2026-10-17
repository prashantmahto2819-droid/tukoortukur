import type { Payload } from 'payload'
import { generateVapidKeys, sendPush, type PushMessage, type VapidKeys } from './webpush'

/**
 * Push notifications, end to end on Cloudflare:
 * - VAPID keys are created automatically on first use and kept in the "Push settings" global.
 * - Every send is a "push job"; a job is worked through in batches (right after publishing, then
 *   every minute by the cron trigger) so even large subscriber lists stay inside Worker limits.
 */
const BATCH = 400 // subscriptions read per query
const PER_RUN = 700 // max notifications per invocation (Workers subrequest budget)
const PARALLEL = 40

let cached: { keys: VapidKeys; subject: string } | null = null

export async function getVapid(payload: Payload): Promise<{ keys: VapidKeys; subject: string }> {
  if (cached) return cached
  const g: any = await payload.findGlobal({ slug: 'push-settings', overrideAccess: true, depth: 0 })
  let keys: VapidKeys | null = null
  if (g?.vapidPublic && g?.vapidPrivate) {
    try {
      keys = { publicKey: g.vapidPublic, privateJwk: JSON.parse(g.vapidPrivate) }
    } catch {
      keys = null
    }
  }
  if (!keys) {
    keys = await generateVapidKeys()
    await payload.updateGlobal({
      slug: 'push-settings',
      overrideAccess: true,
      data: { vapidPublic: keys.publicKey, vapidPrivate: JSON.stringify(keys.privateJwk) } as any,
    })
    // re-read: if two servers raced, everyone uses the key that was stored last
    const again: any = await payload.findGlobal({ slug: 'push-settings', overrideAccess: true, depth: 0 })
    if (again?.vapidPublic && again?.vapidPrivate) keys = { publicKey: again.vapidPublic, privateJwk: JSON.parse(again.vapidPrivate) }
  }
  const site = (process.env.SITE_URL || 'https://tukoortukur.com').replace(/\/$/, '')
  cached = { keys: keys!, subject: g?.contactEmail ? `mailto:${g.contactEmail}` : site }
  return cached
}

/** Allowed push services (we POST to the endpoint, so never to arbitrary hosts). */
export const isPushEndpoint = (endpoint: string) => {
  try {
    const u = new URL(endpoint)
    if (u.protocol !== 'https:') return false
    return /(^|\.)(fcm\.googleapis\.com|android\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)$/.test(u.hostname)
  } catch {
    return false
  }
}

/** Token for the internal "run push jobs" call made by the cron trigger. */
export async function internalToken(): Promise<string> {
  const secret = process.env.PAYLOAD_SECRET || ''
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`tt-push-run:${secret}`))
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export type JobInput = PushMessage & { audience: 'all' | 'staff'; article?: number | string; urlEn?: string }

export async function queuePush(payload: Payload, job: JobInput) {
  return payload.create({
    collection: 'push-jobs',
    overrideAccess: true,
    data: {
      title: job.title.slice(0, 120),
      body: (job.body || '').slice(0, 200),
      url: job.url || '/',
      urlEn: job.urlEn,
      image: job.image,
      tag: job.tag,
      audience: job.audience,
      article: job.article,
      status: 'queued',
      cursor: 0,
      sent: 0,
      failed: 0,
      removed: 0,
    } as any,
  })
}

/** Works through queued jobs until the per-run budget is used. Safe to call often. */
export async function runPushJobs(payload: Payload, budget = PER_RUN): Promise<{ sent: number }> {
  let left = budget
  let total = 0
  const jobs = await payload.find({
    collection: 'push-jobs',
    where: { status: { in: ['queued', 'sending'] } },
    sort: 'createdAt',
    limit: 5,
    depth: 0,
    overrideAccess: true,
  })
  if (!jobs.docs.length) return { sent: 0 }
  const { keys, subject } = await getVapid(payload)

  for (const job of jobs.docs as any[]) {
    let cursor = Number(job.cursor) || 0
    let sent = Number(job.sent) || 0
    let failed = Number(job.failed) || 0
    let removed = Number(job.removed) || 0
    let done = false
    while (left > 0) {
      const where: any = { and: [{ id: { greater_than: cursor } }] }
      if (job.audience === 'staff') where.and.push({ user: { exists: true } })
      const subs = await payload.find({
        collection: 'push-subscriptions',
        where,
        sort: 'id',
        limit: Math.min(BATCH, left),
        depth: 0,
        overrideAccess: true,
        select: { endpoint: true, p256dh: true, auth: true, lang: true },
      })
      if (!subs.docs.length) {
        done = true
        break
      }
      const gone: (number | string)[] = []
      for (let i = 0; i < subs.docs.length; i += PARALLEL) {
        const chunk = subs.docs.slice(i, i + PARALLEL) as any[]
        const results = await Promise.all(
          chunk.map((s) =>
            sendPush(
              { endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth },
              { title: job.title, body: job.body || undefined, url: s.lang === 'en' && job.urlEn ? job.urlEn : job.url, image: job.image || undefined, tag: job.tag || undefined, icon: '/icon-192.png' },
              keys,
              subject,
            ).catch(() => 0),
          ),
        )
        results.forEach((code, k) => {
          if (code >= 200 && code < 300) sent++
          else if (code === 404 || code === 410) {
            gone.push(chunk[k].id)
            removed++
          } else failed++
        })
      }
      if (gone.length) {
        await payload.delete({ collection: 'push-subscriptions', where: { id: { in: gone } }, overrideAccess: true })
      }
      left -= subs.docs.length
      total += subs.docs.length
      cursor = Number((subs.docs[subs.docs.length - 1] as any).id)
      if (subs.docs.length < Math.min(BATCH, left + subs.docs.length)) {
        done = true
        break
      }
    }
    await payload.update({
      collection: 'push-jobs',
      id: job.id,
      overrideAccess: true,
      data: { cursor, sent, failed, removed, status: done ? 'done' : 'sending', finishedAt: done ? new Date().toISOString() : undefined } as any,
    })
    if (left <= 0) break
  }
  return { sent: total }
}

/** Run jobs in the background of the current request (after publish / new grievance). */
export async function kickPush(payload: Payload) {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare')
    const { ctx } = await getCloudflareContext({ async: true })
    ctx.waitUntil(runPushJobs(payload).catch((err) => payload.logger.error({ err, msg: 'push run failed' })))
  } catch {
    // not on Workers (local scripts): the cron trigger will pick the job up
  }
}

/** Staff alert (new grievance, story sent for review) — only if switched on in Push & Alerts. */
export async function alertStaff(payload: Payload, msg: { title: string; body?: string; url: string; tag?: string }) {
  try {
    const g: any = await payload.findGlobal({ slug: 'push-settings', overrideAccess: true, depth: 0 })
    if (g?.staffAlerts === false) return
    await queuePush(payload, { audience: 'staff', ...msg })
    await kickPush(payload)
  } catch (err) {
    payload.logger.error({ err, msg: 'staff alert failed' })
  }
}
