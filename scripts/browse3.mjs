import { chromium } from 'playwright'
const base = process.argv[2]
const out = process.argv[3] || '.'
const b = await chromium.launch()
const log = (...a) => console.log(...a)
const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } })
const page = await ctx.newPage()
page.on('console', (m) => { if (m.type() === 'error') log('CONSOLE', m.text().slice(0, 500)) })
page.on('pageerror', (e) => log('PAGEERROR', String(e?.stack || e).slice(0, 1200)))
page.on('response', (r) => { if (r.status() >= 500) log('HTTP', r.status(), r.url()) })
let n = 0
const shot = async (p, name, full = false) => p.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-${name}.png`, fullPage: full }).catch((e) => log('SHOT_ERR', e.message))
const api = async (method, path, data) => {
  const r = await ctx.request.fetch(base + path, { method, data, headers: { 'Content-Type': 'application/json' } })
  let j = null; let t = ''
  try { t = await r.text(); j = JSON.parse(t) } catch {}
  log('API', method, path, r.status(), t.slice(0, 160))
  return j
}
await page.goto(base + '/admin/login', { waitUntil: 'load', timeout: 180000 })
await api('POST', '/api/users/login', { email: 'a@b.co', password: 'Passw0rd!x' })
// colourful sample photos drawn on a canvas
const img = async (label, c1, c2) => {
  const b64 = await page.evaluate(([label, c1, c2]) => {
    const c = document.createElement('canvas'); c.width = 1600; c.height = 900
    const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 1600, 900); gr.addColorStop(0, c1); gr.addColorStop(1, c2)
    g.fillStyle = gr; g.fillRect(0, 0, 1600, 900)
    for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(255,255,255,${0.05 + (i % 4) * 0.04})`; g.beginPath(); g.arc((i * 233) % 1600, (i * 157) % 900, 60 + (i * 37) % 160, 0, 7); g.fill() }
    g.fillStyle = 'rgba(255,255,255,.9)'; g.font = 'bold 120px sans-serif'; g.fillText(label, 980, 220)
    return c.toDataURL('image/png').split(',')[1]
  }, [label, c1, c2])
  const r = await ctx.request.post(base + '/api/media', { multipart: { file: { name: `${label}.png`, mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') }, _payload: JSON.stringify({ alt: label }) } })
  const j = await r.json().catch(() => ({}))
  log('MEDIA', r.status(), j.doc?.id)
  return j.doc?.id
}
const m1 = await img('ONE', '#0a4ba0', '#e1262d')
const m2 = await img('TWO', '#16a34a', '#0ea5e9')
const m3 = await img('THREE', '#9c3db8', '#f97316')
const cat = await api('POST', '/api/categories', { name: 'खेल', nameEn: 'Sports', icon: '🏏', color: '#16A34A' })
const catId = cat?.doc?.id
const lex = (txt) => ({ root: { type: 'root', format: '', indent: 0, version: 1, direction: 'ltr', children: [{ type: 'paragraph', format: '', indent: 0, version: 1, direction: 'ltr', textFormat: 0, children: [{ type: 'text', text: txt, format: 0, style: '', mode: 'normal', detail: 0, version: 1 }] }] } })
for (const [t, m] of [['भारत ने रोमांचक मुकाबले में जीत दर्ज की', m1], ['IPL नीलामी की पूरी सूची जारी', m2], ['ओलंपिक तैयारी पर खिलाड़ियों से ख़ास बातचीत', m3], ['फुटबॉल लीग का नया सीज़न शुरू', m1]]) {
  await api('POST', '/api/articles', { _status: 'published', title: t, heroImage: m, category: catId, content: lex(t + '। नमूना ख़बर।'), excerpt: 'नमूना summary — टेस्ट के लिए।' })
}
const s1 = await api('POST', '/api/sliders', {
  _status: 'published', name: 'Homepage hero', source: 'manual', effect: 'kenburns', textAnim: 'rise', aspect: 'wide', overlay: 'gradient',
  thumbs: true, counter: true, interval: 4, placements: ['home-top', 'category-top'],
  slides: [
    { kind: 'custom', image: m1, badge: 'BREAKING', title: 'दिवाली पर बाज़ारों में रौनक, रिकॉर्ड बिक्री', text: 'देशभर के बाज़ारों से ख़ास रिपोर्ट', buttonText: 'पूरी ख़बर', buttonLink: '/columns', button2Text: 'वीडियो देखें', button2Link: '/reels' },
    { kind: 'custom', image: m2, badge: 'खेल', title: 'टीम इंडिया का शानदार प्रदर्शन', buttonLink: '/sports' },
    { kind: 'article', article: 3 },
  ],
})
const s2 = await api('POST', '/api/sliders', { _status: 'published', name: 'Latest cards', source: 'latest', count: 4, effect: 'cards', textPos: 'bottom-center', aspect: 'banner', placements: ['home-middle'] })
const s3 = await api('POST', '/api/sliders', { _status: 'published', name: 'Page slider', source: 'category', category: catId, effect: 'slide', textPos: 'center', overlay: 'brand', aspect: 'video', dots: true, arrows: true })
const s1id = s1?.doc?.id, s3id = s3?.doc?.id
const pg = await api('POST', '/api/pages', { title: 'Slider Demo', slug: 'slider-demo', content: { root: { type: 'root', format: '', indent: 0, version: 1, direction: 'ltr', children: [
  { type: 'paragraph', format: '', indent: 0, version: 1, direction: 'ltr', textFormat: 0, children: [{ type: 'text', text: 'Page ke beech slider:', format: 0, style: '', mode: 'normal', detail: 0, version: 1 }] },
  { type: 'block', version: 2, format: '', fields: { id: 'blk1', blockName: '', blockType: 'slider', slider: s3id } },
] } } })

// ---- site ----
await page.goto(base + '/', { waitUntil: 'networkidle', timeout: 180000 }); await page.waitForTimeout(2500)
const act = async (p) => p.evaluate(() => [...document.querySelectorAll('.tts')].map((s) => (s.querySelector('.tts-slide.is-active')?.getAttribute('aria-label') || '?') + ' ' + s.className.split(' ')[1]))
log('HOME_SLIDERS', JSON.stringify(await act(page)))
await shot(page, 'home-top')
await page.mouse.move(5, 880); await page.waitForTimeout(4800)
log('HOME_AFTER_5S', JSON.stringify(await act(page)))
await shot(page, 'home-top-later')
await page.locator('.slider-slot--home-middle').scrollIntoViewIfNeeded().catch(() => {}); await page.waitForTimeout(1500)
await shot(page, 'home-cards')
await page.locator('.slider-slot--home-middle .tts-arrow.next').click({ force: true }).catch((e) => log('CLICK', e.message)); await page.waitForTimeout(1200)
log('CARDS_AFTER_NEXT', JSON.stringify(await act(page)))
await shot(page, 'home-cards-next')
await page.goto(base + '/sports', { waitUntil: 'networkidle' }); await page.waitForTimeout(2000); await shot(page, 'category')
await page.goto(base + '/slider-demo', { waitUntil: 'networkidle' }); await page.waitForTimeout(2000)
log('PAGE_BLOCK', JSON.stringify(await act(page)))
await shot(page, 'page-block')
// mobile
const mctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
const mp = await mctx.newPage()
await mp.goto(base + '/', { waitUntil: 'networkidle', timeout: 120000 }); await mp.waitForTimeout(2500)
await shot(mp, 'mobile-home')
// ---- studio live preview ----
await page.goto(base + `/slider-preview/${s1id}`, { waitUntil: 'networkidle' }); await page.waitForTimeout(2000)
await shot(page, 'studio-preview')
await page.evaluate((m2) => window.postMessage({ type: 'payload-live-preview', locale: 'hi', collectionSlug: 'sliders', data: { name: 'Live edit', source: 'manual', effect: 'cards', textPos: 'center', overlay: 'brand', slides: [{ kind: 'custom', image: m2, badge: 'LIVE', title: 'ये बदलाव तुरंत दिखा', buttonText: 'देखें', buttonLink: '/' }, { kind: 'custom', image: m2, title: 'दूसरी स्लाइड' }] } }, location.origin), m2)
await page.waitForTimeout(2500)
log('LIVE_TITLE', JSON.stringify(await page.evaluate(() => document.querySelector('.tts-slide.is-active .tts-title')?.textContent)))
await shot(page, 'studio-live-edit')
// ---- admin ----
await page.goto(base + `/admin/collections/sliders/${s1id}`, { waitUntil: 'networkidle', timeout: 180000 }); await page.waitForTimeout(4000)
await shot(page, 'admin-slider', true)
const lp = page.locator('button[aria-label*="Live Preview" i], button:has-text("Live Preview")').first()
log('LP_BUTTON', await lp.count())
if (await lp.count()) { await lp.click().catch((e) => log('LPCLICK', e.message)); await page.waitForTimeout(7000); await shot(page, 'admin-live-preview') }
await page.goto(base + '/admin/collections/sliders', { waitUntil: 'networkidle' }); await page.waitForTimeout(2500); await shot(page, 'admin-slider-list')
await page.goto(base + '/admin', { waitUntil: 'networkidle' }); await page.waitForTimeout(2500); await shot(page, 'dashboard')
await b.close()
