/**
 * 📩 Email newsletter: the top stories of the day / week to readers who asked for email
 * (Subscribers, status "active", with consent). Every mail carries the unsubscribe link.
 *
 *  - switched on in Site Settings → Newsletter; needs Cloudflare Email (see lib/email.ts)
 *  - sent from the cron in batches of 100 every 5 minutes, so a long list never hits a limit;
 *    the place it reached is kept in live_cache ('newsletter')
 *  - Cloudflare gives 3,000 mails a month with Workers Paid: weekly is the default for that reason
 */
import type { Endpoint, Payload } from 'payload'
import { sendMail } from './email'
import { cacheGet, cacheSet } from './scores'

const IST = 19800000
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
const BATCH = 100
const esc = (s: string) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const site = () => (process.env.SITE_URL || 'https://tukoortukur.com').replace(/\/$/, '')

type Pick = { title: string; excerpt: string; url: string; cat: string }

async function picks(payload: Payload, lang: 'hi' | 'en', hours: number): Promise<Pick[]> {
  const now = Date.now()
  const res = await payload.find({
    collection: 'articles',
    locale: lang,
    depth: 1,
    limit: 60,
    sort: '-publishedAt',
    overrideAccess: true,
    select: { title: true, slug: true, excerpt: true, category: true, publishedAt: true, views: true, sensitiveCase: true, isBreaking: true } as any,
    where: { and: [{ _status: { equals: 'published' } }, { publishedAt: { less_than_equal: new Date(now).toISOString() } }, { publishedAt: { greater_than: new Date(now - hours * 3600_000).toISOString() } }] },
  })
  const { articlePath } = await import('./utils')
  return (res.docs as any[])
    .filter((a) => !a.sensitiveCase && a.title && a.slug)
    .sort((a, b) => (b.views || 0) - (a.views || 0) || Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .slice(0, 8)
    .map((a) => ({ title: a.title, excerpt: String(a.excerpt || '').slice(0, 180), url: site() + articlePath(a, lang), cat: (a.category && typeof a.category === 'object' && a.category.name) || '' }))
}

export function buildMail(list: Pick[], lang: 'hi' | 'en', weekly: boolean, token: string) {
  const hi = lang === 'hi'
  const d = new Date(Date.now() + IST)
  const date = new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(d)
  const subject = hi ? `${weekly ? 'इस हफ़्ते' : 'आज'} की बड़ी खबरें — ${date}` : `${weekly ? "This week's" : "Today's"} top stories — ${date}`
  const unsub = `${site()}/unsubscribe?t=${encodeURIComponent(token)}`
  const text =
    list.map((p, i) => `${i + 1}. ${p.title}\n${p.url}`).join('\n\n') +
    `\n\n—\nTukoor Tukur · ${site()}\n${hi ? 'ये मेल बंद करने के लिए' : 'To stop these emails'}: ${unsub}`
  const html = `<!doctype html><html><body style="margin:0;background:#f1f5fb;font-family:Arial,sans-serif;color:#0e1a2b">
<div style="max-width:580px;margin:0 auto;padding:20px 14px">
<div style="background:#0a4ba0;color:#fff;padding:14px 18px;border-radius:12px 12px 0 0;font-weight:700;font-size:18px">Tukoor Tukur · टुकूर टुकुर</div>
<div style="background:#fff;padding:18px;border-radius:0 0 12px 12px;border:1px solid #dce4ef;border-top:0">
<h2 style="margin:0 0 14px;font-size:20px">${esc(subject)}</h2>
${list
  .map(
    (p) => `<div style="padding:12px 0;border-top:1px solid #e6ecf5">
${p.cat ? `<div style="font-size:12px;font-weight:700;color:#e1262d;margin-bottom:4px">${esc(p.cat)}</div>` : ''}
<a href="${esc(p.url)}" style="font-size:17px;font-weight:700;color:#0e1a2b;text-decoration:none;line-height:1.4">${esc(p.title)}</a>
${p.excerpt ? `<div style="font-size:14px;color:#5d6b7f;line-height:1.5;margin-top:4px">${esc(p.excerpt)}</div>` : ''}
</div>`,
  )
  .join('')}
<p style="margin:18px 0 0"><a href="${site()}${hi ? '' : '/en'}/latest" style="background:#e1262d;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:700">${hi ? 'सभी ताज़ा खबरें' : 'All latest news'}</a></p>
</div>
<p style="font-size:12px;color:#5d6b7f;text-align:center;margin-top:12px;line-height:1.6">${hi ? 'आपने tukoortukur.com पर खबरें ई-मेल से पाने के लिए नाम जोड़ा था।' : 'You asked for news by email on tukoortukur.com.'}<br><a href="${esc(unsub)}" style="color:#5d6b7f">${hi ? 'ये मेल बंद करें' : 'Unsubscribe'}</a></p>
</div></body></html>`
  return { subject, text, html }
}

/** Cron (every 5 minutes): start the edition at its time, then keep sending batches until the list is done. */
export async function maybeSendNewsletter(payload: Payload) {
  const g: any = await payload.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: true }).catch(() => null)
  if (!g?.newsletterEnabled) return null
  const d = new Date(Date.now() + IST)
  const day = g.newsletterDay || 'sun'
  const weekly = day !== 'daily'
  const m = /^(\d{1,2})[:.](\d{2})$/.exec(String(g.newsletterTime || '08:00').trim())
  const at = m ? Number(m[1]) * 60 + Number(m[2]) : 480
  const mins = d.getUTCHours() * 60 + d.getUTCMinutes()
  const edition = d.toISOString().slice(0, 10)
  const st: any = (await cacheGet(payload, 'newsletter').catch(() => null))?.value || {}
  let state = st.edition === edition ? st : null
  if (!state) {
    // a new edition starts only on its day, within 3 hours after its time
    if (weekly && DAYS[d.getUTCDay()] !== day) return null
    if (mins < at || mins > at + 180) return null
    state = { edition, afterId: 0, sent: 0, failed: 0, done: false }
  }
  if (state.done) return null
  const lists = { hi: await picks(payload, 'hi', weekly ? 168 : 24), en: [] as Pick[] }
  if (lists.hi.length < 3) {
    await cacheSet(payload, 'newsletter', { ...state, done: true, note: 'teen se kam khabrein — nahi bheja' })
    return null
  }
  const subs = await payload.find({
    collection: 'subscribers',
    where: { and: [{ status: { equals: 'active' } }, { email: { exists: true } }, { id: { greater_than: state.afterId } }] },
    sort: 'id',
    limit: BATCH,
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  // claim the batch before sending, so an overlapping cron run can't mail the same people twice
  const last = subs.docs.length ? Number((subs.docs[subs.docs.length - 1] as any).id) : state.afterId
  await cacheSet(payload, 'newsletter', { ...state, afterId: last, done: subs.docs.length < BATCH })
  let sent = 0
  let failed = 0
  for (const s of subs.docs as any[]) {
    if (!s.email || !s.token) continue
    const lang: 'hi' | 'en' = s.lang === 'en' ? 'en' : 'hi'
    if (lang === 'en' && !lists.en.length) lists.en = await picks(payload, 'en', weekly ? 168 : 24)
    const mail = buildMail(lang === 'en' && lists.en.length >= 3 ? lists.en : lists.hi, lang, weekly, s.token)
    ;(await sendMail({ to: s.email, ...mail })) ? sent++ : failed++
    // the very first mails failing = email is not set up: stop, don't walk the whole list
    if (failed >= 5 && !sent) break
  }
  await cacheSet(payload, 'newsletter', { ...state, afterId: last, sent: state.sent + sent, failed: state.failed + failed, done: subs.docs.length < BATCH || (failed >= 5 && !sent), note: failed >= 5 && !sent ? 'Email chalu nahi hai (Cloudflare Email Sending)' : undefined })
  payload.logger.info({ msg: 'newsletter', edition, sent, failed })
  return { edition, sent, failed }
}

const admin = (req: any) => req.user?.role === 'admin'

export const newsletterEndpoints: Endpoint[] = [
  {
    // GET /api/subscribers/newsletter-preview?weekly=1&lang=hi — the mail as it would go out now (admin)
    path: '/newsletter-preview',
    method: 'get',
    handler: async (req) => {
      if (!admin(req)) return Response.json({ error: 'Sirf Admin' }, { status: 403 })
      const q = new URL(req.url || '', 'http://x').searchParams
      const lang = q.get('lang') === 'en' ? 'en' : 'hi'
      const weekly = q.get('weekly') !== '0'
      const list = await picks(req.payload, lang, weekly ? 168 : 24)
      if (!list.length) return new Response('Is avadhi mein koi khabar nahi.', { headers: { 'content-type': 'text/plain; charset=utf-8' } })
      return new Response(buildMail(list, lang, weekly, 'preview').html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } })
    },
  },
  {
    // POST /api/subscribers/newsletter-test — one copy to the logged-in admin's own address
    path: '/newsletter-test',
    method: 'post',
    handler: async (req) => {
      if (!admin(req)) return Response.json({ error: 'Sirf Admin' }, { status: 403 })
      const list = await picks(req.payload, 'hi', 168)
      if (!list.length) return Response.json({ ok: false, error: 'Pichhle 7 din mein koi khabar nahi' })
      const ok = await sendMail({ to: (req.user as any).email, ...buildMail(list, 'hi', true, 'test') })
      return Response.json(ok ? { ok: true, to: (req.user as any).email, stories: list.length } : { ok: false, error: 'Mail nahi gaya — Cloudflare mein Email Sending chalu (domain onboard) karein' })
    },
  },
  {
    // GET /api/subscribers/newsletter-status — how far the current edition got (admin)
    path: '/newsletter-status',
    method: 'get',
    handler: async (req) => {
      if (!admin(req)) return Response.json({ error: 'Sirf Admin' }, { status: 403 })
      const c = await cacheGet(req.payload, 'newsletter').catch(() => null)
      const n = await req.payload.count({ collection: 'subscribers', where: { and: [{ status: { equals: 'active' } }, { email: { exists: true } }] }, overrideAccess: true })
      return Response.json({ emailSubscribers: n.totalDocs, last: c?.value || null })
    },
  },
]
