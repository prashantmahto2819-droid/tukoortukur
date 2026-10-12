import { chromium } from 'playwright'
const base = 'https://tukoortukur.com'
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } })
const page = await ctx.newPage()
page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 400)))
page.on('response', (r) => { if (r.status() >= 500) console.log('HTTP', r.status(), r.url()) })
for (const [p, n] of [['/', 'home'], ['/columns', 'columns'], ['/write-for-us', 'write'], ['/admin/login', 'login'], ['/en', 'en-home'], ['/sitemap.xml', null]]) {
  const res = await page.goto(base + p, { waitUntil: 'load', timeout: 90000 }).catch((e) => console.log('ERR', p, e.message))
  await page.waitForTimeout(2500)
  const txt = await page.evaluate(() => document.body?.innerText?.replace(/\s+/g, ' ').slice(0, 200)).catch(() => '')
  console.log('PAGE', p, res?.status(), JSON.stringify(txt))
  if (n) await page.screenshot({ path: `shots/${n}.png`, fullPage: false })
}
await b.close()
