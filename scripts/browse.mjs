import { chromium } from 'playwright'
const base = process.argv[2]
const b = await chromium.launch()
const ctx = await b.newContext()
const page = await ctx.newPage()
const log = (...a) => console.log(...a)
page.on('console', (m) => log('CONSOLE', m.type(), m.text().slice(0, 1500)))
page.on('pageerror', (e) => log('PAGEERROR', String(e?.stack || e).slice(0, 3000)))
page.on('requestfailed', (r) => log('REQFAILED', r.url(), r.failure()?.errorText))
page.on('response', (r) => { if (r.status() >= 400) log('HTTP', r.status(), r.url()) })
async function visit(p) {
  log('=== VISIT', p)
  await page.goto(base + p, { waitUntil: 'networkidle', timeout: 120000 }).catch((e) => log('GOTO_ERR', e.message))
  await page.waitForTimeout(3000)
  const txt = await page.evaluate(() => document.body?.innerText?.slice(0, 300)).catch(() => '')
  log('URL', page.url(), 'BODYTEXT', JSON.stringify(txt))
}
await visit('/admin/login')
if (process.argv[3]) {
  const r = await ctx.request.post(base + '/api/users/login', { data: { email: process.argv[3], password: process.argv[4] } })
  log('LOGIN', r.status())
}
await visit('/admin')
await visit('/admin/collections/articles')
await b.close()
