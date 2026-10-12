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
// ---------- seed sample content ----------
const shotBuf = await page.screenshot()
const up = await ctx.request.post(base + '/api/media', {
  multipart: { file: { name: 'sample-hero.png', mimeType: 'image/png', buffer: shotBuf }, _payload: JSON.stringify({ alt: 'Sample photo', credit: 'Tukoor Tukur' }) },
})
let mediaId = null
try { mediaId = (await up.json()).doc?.id } catch {}
log('MEDIA', up.status(), mediaId)
const cats = await (await ctx.request.get(base + '/api/categories?limit=100&depth=0')).json()
const cid = Object.fromEntries((cats.docs || []).map((c) => [c.slug, c.id]))
log('CATS', Object.keys(cid).length)
const lex = (txt) => ({ root: { type: 'root', format: '', indent: 0, version: 1, direction: 'ltr', children: txt.split('\n').map((p) => ({ type: 'paragraph', format: '', indent: 0, version: 1, direction: 'ltr', textFormat: 0, children: [{ type: 'text', text: p, format: 0, style: '', mode: 'normal', detail: 0, version: 1 }] })) } })
await api('PATCH', '/api/users/2', { status: 'active', designation: 'Stambhkar — Gaon Ki Baat', bio: 'Gaon aur kisanon par 15 saal se likh rahe hain.' })
const colRes = await api('POST', '/api/columns', { name: 'गाँव की बात', nameEn: 'Gaon Ki Baat', columnist: 2, tagline: 'गाँव, किसान और ज़मीन की कहानियाँ', frequency: 'हर रविवार' })
let colId = null
try { colId = (await colRes.json()).doc?.id } catch {}
const items = [
  ['india', 'संसद में आज बजट पर लंबी बहस, विपक्ष ने उठाए महंगाई के सवाल', true],
  ['sports', 'भारत ने आख़िरी ओवर में जीता रोमांचक मुकाबला, सीरीज़ 2-1 से अपने नाम', false],
  ['crime', 'शहर में साइबर ठगी गिरोह का भंडाफोड़, पुलिस ने 5 को पकड़ा', false],
  ['tech', 'नया स्मार्टफोन भारत में लॉन्च, कीमत और फीचर्स जानिए', false],
  ['health', 'सर्दी में बढ़ते जुकाम से कैसे बचें, डॉक्टरों ने बताए आसान उपाय', false],
  ['sports', 'IPL नीलामी से पहले टीमों ने जारी की रिटेन खिलाड़ियों की सूची', false],
  ['india', 'मौसम विभाग का अलर्ट: अगले तीन दिन कई राज्यों में बारिश', false],
  ['entertainment', 'नई फ़िल्म ने पहले ही दिन तोड़े कमाई के रिकॉर्ड', false],
  ['politics', 'चुनाव से पहले गठबंधन पर बड़ा फैसला, आज होगी बैठक', false],
  ['crime', 'नकली दवाओं की फैक्ट्री पर छापा, लाखों का माल ज़ब्त', false],
]
for (const [slug, title, featured] of items) {
  await api('POST', '/api/articles', {
    _status: 'published', title, heroImage: mediaId, category: cid[slug],
    content: lex(`${title}। ये एक नमूना ख़बर है जो टेस्ट के लिए बनाई गई है।\nदूसरा पैराग्राफ़ यहाँ है।`),
    isFeatured: featured, location: 'नई दिल्ली',
  })
}
// columnist: direct publish must be refused, submit for review must work
const cc = await b.newContext()
await cc.request.post(base + '/api/users/login', { data: { email: 'c@b.co', password: 'Passw0rd!x' } })
const pub = await cc.request.post(base + '/api/articles', { data: { _status: 'published', title: 'खेती में नई तकनीक', heroImage: mediaId, content: lex('लेख'), articleType: 'column', column: colId } })
log('COLUMNIST_PUBLISH', pub.status(), (await pub.text()).slice(0, 200))
const sub = await cc.request.post(base + '/api/articles?draft=true', { data: { _status: 'draft', title: 'खेती में नई तकनीक — किसानों की ज़ुबानी', heroImage: mediaId, content: lex('गाँव में अब ड्रोन से छिड़काव हो रहा है।\nकिसान बताते हैं कि लागत घटी है।'), articleType: 'column', column: colId, reviewStatus: 'submitted' } })
let subId = null
try { subId = (await sub.json()).doc?.id } catch {}
log('COLUMNIST_SUBMIT', sub.status(), subId)
await visit('/admin', 'dashboard-with-data', { full: true })
// editor publishes the column piece
if (subId) await api('PATCH', `/api/articles/${subId}`, { _status: 'published' })
// frontend
await visit('/', 'home', { full: true })
await visit('/columns', 'columns')
await visit('/write-for-us', 'write-for-us')
await visit('/sports', 'category', { full: true })
await visit('/columns/gaon-ki-baat', 'column-page')
const art = await (await ctx.request.get(base + '/api/articles?where[articleType][equals]=column&depth=1&limit=1')).json()
const a0 = art.docs?.[0]
if (a0) await visit(`/${a0.category?.slug || 'opinion'}/${a0.slug}`, 'column-article', { full: true })
await visit('/author/ramesh-columnist', 'author')
await b.close()
