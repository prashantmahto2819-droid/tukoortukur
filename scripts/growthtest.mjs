// Integration test against the production worker (wrangler dev). node growthtest.mjs <base> <outdir>
import { chromium } from 'playwright'
import fs from 'node:fs'
const [base, out] = process.argv.slice(2)
fs.mkdirSync(out, { recursive: true })
const log = (...a) => { const l = a.join(' '); console.log(l); fs.appendFileSync(`${out}/growth.log`, l + '\n') }
const login = await (await fetch(base + '/api/users/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'a@b.co', password: 'Passw0rd!x' }) })).json()
const H = { Authorization: `JWT ${login.token}`, 'Content-Type': 'application/json' }
const api = async (method, path, data) => {
  const r = await fetch(base + path, { method, headers: H, body: data ? JSON.stringify(data) : undefined, redirect: 'manual' })
  const t = await r.text()
  let j = null; try { j = JSON.parse(t) } catch {}
  log('API', method, path, r.status, t.slice(0, 160).replace(/\s+/g, ' '))
  return j
}
await fetch(base + '/api/categories/setup-defaults', { method: 'POST', headers: H, redirect: 'manual' })
const img = fs.readFileSync(process.argv[4] || 'public/icon-512.png')
const fd = new FormData(); fd.append('file', new Blob([img], { type: 'image/png' }), 'hero.png'); fd.append('_payload', JSON.stringify({ alt: 'hero' }))
const media = await (await fetch(base + '/api/media', { method: 'POST', headers: { Authorization: H.Authorization }, body: fd })).json()
const mid = media?.doc?.id
log('MEDIA', mid)
const cats = (await api('GET', '/api/categories?limit=100&depth=0'))?.docs || []
const sports = cats.find((c) => c.slug === 'sports')?.id
const lex = { root: { type: 'root', format: '', indent: 0, version: 1, direction: 'ltr', children: [{ type: 'paragraph', format: '', indent: 0, version: 1, direction: 'ltr', textFormat: 0, children: [{ type: 'text', text: 'टेस्ट ख़बर का पाठ।', format: 0, style: '', mode: 'normal', detail: 0, version: 1 }] }] } }

// push: a (fake) subscriber, then publish with "send push"
const sub = await fetch(base + '/api/push-subscriptions/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang: 'hi', subscription: { endpoint: 'https://fcm.googleapis.com/fcm/send/test-not-real-123', keys: { p256dh: 'BOr4dzKuxHgW0Z0hZ5b8m6y9b0dHqJq3o2P0m8iT8w1F7xQe9cXl3tVnV8x8m8b3m9n0q1r2s3t4u5v6w7x8y9z0A1B', auth: 'k5ZXxWm3b8L4Q2a7c9d0eQ' } } }) })
log('SUBSCRIBE', sub.status)
const bad = await fetch(base + '/api/push-subscriptions/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: { endpoint: 'https://evil.example.com/x', keys: { p256dh: 'x'.repeat(87), auth: 'y'.repeat(22) } } }) })
log('SUBSCRIBE_EVIL_HOST (expect 400)', bad.status)
const key = await (await fetch(base + '/api/push-subscriptions/key')).json()
log('VAPID_KEY_LEN', key.key?.length)
const art = await api('POST', '/api/articles', { _status: 'published', title: 'पुश टेस्ट: भारत की जीत', slug: 'push-test-india-win', heroImage: mid, category: sports, content: lex, sendPush: true })
const aid = art?.doc?.id
await new Promise((r) => setTimeout(r, 4000))
const jobs = await api('GET', '/api/push-jobs?depth=0&limit=5')
for (const j of jobs?.docs || []) log('JOB', j.title, j.audience, j.status, 'sent', j.sent, 'failed', j.failed, 'removed', j.removed, j.url, j.image)
const art2 = await api('GET', `/api/articles/${aid}?depth=0`)
log('PUSH_SENT_AT', art2?.pushSentAt)

// old URL redirect after slug change
await api('PATCH', `/api/articles/${aid}`, { slug: 'push-test-new-url', _status: 'published' })
const old = await fetch(base + '/sports/push-test-india-win', { redirect: 'manual' })
log('OLD_URL', old.status, old.headers.get('location'))
const nu = await fetch(base + '/sports/push-test-new-url')
log('NEW_URL', nu.status)

// sitemaps
for (const p of ['/sitemap.xml', '/sitemaps/main.xml', '/sitemaps/articles-1.xml', '/sitemaps/articles-9.xml']) {
  const r = await fetch(base + p)
  const t = await r.text()
  log('SITEMAP', p, r.status, (t.match(/<loc>/g) || []).length, 'locs', t.includes('push-test-new-url') ? 'has-new-url' : '')
}

// forms in a real browser
const b = await chromium.launch()
const page = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage()
page.on('pageerror', (e) => log('PAGEERROR', String(e).slice(0, 300)))
await page.goto(base + '/subscribe', { waitUntil: 'load' })
await page.fill('input[name=name]', 'Ravi')
await page.fill('input[name=email]', 'ravi@example.com')
await page.fill('input[name=whatsapp]', '098765 43210')
await page.click('button[type=submit]')
await page.waitForTimeout(1500)
log('SUB_NO_CONSENT', JSON.stringify(await page.evaluate(() => document.querySelector('.sub-err, .sub-form.done')?.textContent || 'none (browser required the box)')))
await page.check('input[name=consent]')
await page.click('button[type=submit]')
await page.waitForTimeout(2500)
log('SUB_RESULT', JSON.stringify(await page.evaluate(() => document.querySelector('.sub-form')?.textContent?.trim())))
await page.screenshot({ path: `${out}/subscribe.png` })
const subs = await api('GET', '/api/subscribers?depth=0')
const s0 = subs?.docs?.[0]
log('SUBSCRIBER', s0?.email, s0?.whatsapp, s0?.status, s0?.consentAt ? 'consent-ok' : 'no-consent')
const csv = await fetch(base + '/api/subscribers/export', { headers: H })
log('CSV', csv.status, (await csv.text()).split('\n').length, 'lines')
const tok = s0 ? (await api('GET', `/api/subscribers/${s0.id}?depth=0`))?.token : null
log('TOKEN_HIDDEN_IN_API?', tok === undefined ? 'hidden' : 'visible-to-admin')
await page.goto(base + '/grievance', { waitUntil: 'load' })
const g = page.locator('form')
await page.fill('input[name=name]', 'Shyam')
await page.fill('input[name=email]', 'shyam@example.com')
await page.selectOption('select[name=type]', 'correction').catch(() => {})
await page.fill('textarea[name=message]', 'ख़बर में तारीख़ ग़लत है, कृपया सुधारें।')
await page.click('form button[type=submit]')
await page.waitForTimeout(3000)
log('GRIEVANCE', JSON.stringify(await page.evaluate(() => document.body.innerText.match(/TT-\d{6}-\d{5}/)?.[0] || 'no-ticket')))
const jobs2 = await api('GET', '/api/push-jobs?depth=0&limit=5&where[audience][equals]=staff')
log('STAFF_ALERT_JOBS', jobs2?.totalDocs)
// header bell renders (supported in Chromium)
await page.goto(base + '/', { waitUntil: 'load' })
await page.waitForTimeout(1500)
log('BELL', await page.locator('.icon-btn.bell').count())
await page.screenshot({ path: `${out}/home-header.png`, clip: { x: 0, y: 0, width: 1280, height: 140 } })
const m = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })).newPage()
await m.goto(base + '/', { waitUntil: 'load' }); await m.waitForTimeout(1500)
log('MOBILE_OVERFLOW', await m.evaluate(() => document.documentElement.scrollWidth > innerWidth))
await m.screenshot({ path: `${out}/mobile-header.png`, clip: { x: 0, y: 0, width: 390, height: 140 } })
await m.goto(base + `/sports/push-test-new-url`, { waitUntil: 'load' }); await m.waitForTimeout(1200)
await m.screenshot({ path: `${out}/mobile-article.png`, fullPage: true })
await b.close()
