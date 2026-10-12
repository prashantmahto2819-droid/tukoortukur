import { chromium } from 'playwright'
const base = process.argv[2]
const out = process.argv[3] || '.'
const b = await chromium.launch()
const log = (...a) => console.log(...a)
const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } })
const page = await ctx.newPage()
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') log('CONSOLE', m.type(), m.text().slice(0, 600)) })
page.on('pageerror', (e) => log('PAGEERROR', String(e?.stack || e).slice(0, 1500)))
page.on('response', (r) => { if (r.status() >= 500) log('HTTP', r.status(), r.url()) })
let shot = 0
async function visit(p, name, opts = {}) {
  log('=== VISIT', p)
  const res = await page.goto(base + p, { waitUntil: 'networkidle', timeout: 180000 }).catch((e) => log('GOTO_ERR', e.message))
  await page.waitForTimeout(opts.wait ?? 2500)
  const txt = await page.evaluate(() => document.body?.innerText?.replace(/\s+/g, ' ').slice(0, 260)).catch(() => '')
  log('STATUS', res?.status(), 'URL', page.url(), 'TEXT', JSON.stringify(txt))
  if (name) await page.screenshot({ path: `${out}/${String(++shot).padStart(2, '0')}-${name}.png`, fullPage: !!opts.full }).catch(() => {})
}
const api = async (method, path, data) => {
  const r = await ctx.request.fetch(base + path, { method, data, headers: { 'Content-Type': 'application/json' } })
  let body = ''
  try { body = (await r.text()).slice(0, 300) } catch {}
  log('API', method, path, r.status(), body)
  return r
}
await visit('/admin/login', 'login')
await api('POST', '/api/users/login', { email: 'a@b.co', password: 'Passw0rd!x' })
await visit('/admin', 'dashboard', { full: true })
// categories setup button (form POST)
const r = await ctx.request.post(base + '/api/categories/setup-defaults', { maxRedirects: 0 })
log('SETUP', r.status(), r.headers()['location'])
await visit('/admin?categories=1-1', 'dashboard-after', { full: true })
await visit('/admin/collections/articles/create', 'article-create', { wait: 5000, full: true })
await visit('/admin/collections/users/create', 'user-create', { wait: 4000, full: true })
await visit('/admin/collections/users/1', 'user-edit', { wait: 4000 })
await visit('/admin/collections/media', 'media-list', { wait: 4000 })
await visit('/admin/browse-by-folder', 'folders', { wait: 4000 })
await visit('/admin/collections/columns/create', 'column-create', { wait: 4000 })
await visit('/admin/collections/categories', 'categories', { wait: 4000 })
// staff: create pending columnist, check they cannot open admin
await api('POST', '/api/users', { email: 'c@b.co', password: 'Passw0rd!x', name: 'Ramesh Columnist', role: 'columnist' })
const c2 = await b.newContext()
const p2 = await c2.newPage()
await c2.request.post(base + '/api/users/login', { data: { email: 'c@b.co', password: 'Passw0rd!x' } })
await p2.goto(base + '/admin', { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {})
await p2.waitForTimeout(2500)
log('PENDING_ADMIN', p2.url(), JSON.stringify((await p2.evaluate(() => document.body.innerText.slice(0, 200)).catch(() => ''))))
await p2.screenshot({ path: `${out}/${String(++shot).padStart(2, '0')}-pending-staff.png` }).catch(() => {})
// frontend
await visit('/', 'home', { full: true })
await visit('/columns', 'columns')
await visit('/write-for-us', 'write-for-us')
await visit('/author/admin', 'author')
await b.close()
