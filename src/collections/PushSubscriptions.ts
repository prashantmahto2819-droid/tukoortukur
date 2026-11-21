import type { CollectionConfig } from 'payload'
import { isActiveUser, isAdmin } from '../access'
import { getVapid, internalToken, isPushEndpoint, queuePush, runPushJobs } from '../lib/push/server'

/** Readers (and staff) who allowed notifications. Created only through /subscribe. */
export const PushSubscriptions: CollectionConfig = {
  slug: 'push-subscriptions',
  labels: { singular: 'Push subscriber', plural: 'Push subscribers' },
  admin: {
    group: '📣 Push & Channels',
    useAsTitle: 'endpoint',
    defaultColumns: ['lang', 'user', 'createdAt'],
    description: 'Jinhone browser/phone par notification chalu kiya hai. Band karne par ya 30 din bina jawab ke apne aap hat jaate hain.',
  },
  access: { read: isAdmin, create: () => false, update: () => false, delete: isAdmin },
  endpoints: [
    {
      // GET /api/push-subscriptions/key — public VAPID key for the browser
      path: '/key',
      method: 'get',
      handler: async (req) => {
        const { keys } = await getVapid(req.payload)
        return Response.json({ key: keys.publicKey }, { headers: { 'Cache-Control': 'public, max-age=3600' } })
      },
    },
    {
      // POST /api/push-subscriptions/subscribe  { subscription, lang }
      path: '/subscribe',
      method: 'post',
      handler: async (req) => {
        let body: any = {}
        try {
          body = await (req as any).json()
        } catch {
          return Response.json({ ok: false }, { status: 400 })
        }
        const s = body?.subscription
        const endpoint = String(s?.endpoint || '')
        const p256dh = String(s?.keys?.p256dh || '')
        const auth = String(s?.keys?.auth || '')
        if (!isPushEndpoint(endpoint) || p256dh.length < 60 || p256dh.length > 120 || auth.length < 16 || auth.length > 40) {
          return Response.json({ ok: false }, { status: 400 })
        }
        const lang = body?.lang === 'en' ? 'en' : 'hi'
        const user = isActiveUser(req.user) ? req.user!.id : undefined
        const found = await req.payload.find({
          collection: 'push-subscriptions',
          where: { endpoint: { equals: endpoint } },
          limit: 1,
          depth: 0,
          overrideAccess: true,
        })
        const data: any = { endpoint, p256dh, auth, lang }
        if (user) data.user = user
        if (found.docs[0]) await req.payload.update({ collection: 'push-subscriptions', id: found.docs[0].id, data, overrideAccess: true })
        else await req.payload.create({ collection: 'push-subscriptions', data, overrideAccess: true })
        return Response.json({ ok: true })
      },
    },
    {
      // POST /api/push-subscriptions/unsubscribe  { endpoint }
      path: '/unsubscribe',
      method: 'post',
      handler: async (req) => {
        let body: any = {}
        try {
          body = await (req as any).json()
        } catch {}
        const endpoint = String(body?.endpoint || '')
        if (endpoint) {
          await req.payload.delete({ collection: 'push-subscriptions', where: { endpoint: { equals: endpoint } }, overrideAccess: true })
        }
        return Response.json({ ok: true })
      },
    },
    {
      // POST /api/push-subscriptions/test — dashboard button: test notification to staff devices
      path: '/test',
      method: 'post',
      handler: async (req) => {
        if (!isActiveUser(req.user) || !['admin', 'editor'].includes((req.user as any).role)) {
          return Response.json({ error: 'Not allowed' }, { status: 403 })
        }
        await queuePush(req.payload, { audience: 'staff', title: '✅ Tukoor Tukur — test notification', body: 'Push notifications kaam kar rahe hain.', url: '/', tag: 'test' })
        await runPushJobs(req.payload)
        return Response.redirect(new URL('/admin?push=test', req.url || 'http://localhost').toString(), 303)
      },
    },
    {
      // POST /api/push-subscriptions/run — internal (cron trigger) or admin: send queued notifications
      path: '/run',
      method: 'post',
      handler: async (req) => {
        const token = req.headers.get('x-tt-internal')
        const allowed = (token && token === (await internalToken())) || isActiveUser(req.user)
        if (!allowed) return Response.json({ error: 'Not allowed' }, { status: 403 })
        const r = await runPushJobs(req.payload)
        return Response.json(r)
      },
    },
  ],
  fields: [
    { name: 'endpoint', type: 'text', required: true, unique: true, index: true },
    { name: 'p256dh', type: 'text', required: true, admin: { hidden: true } },
    { name: 'auth', type: 'text', required: true, admin: { hidden: true } },
    {
      name: 'lang',
      type: 'select',
      defaultValue: 'hi',
      options: [
        { label: 'हिंदी', value: 'hi' },
        { label: 'English', value: 'en' },
      ],
    },
    { name: 'user', type: 'relationship', relationTo: 'users', label: 'Staff (alerts bhi milenge)' },
  ],
}
