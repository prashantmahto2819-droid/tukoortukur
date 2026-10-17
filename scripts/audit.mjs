// Site audit crawler. node audit.mjs <base> <outdir> [seed]
import { chromium } from 'playwright'
import fs from 'node:fs'
const [base, out, seedFlag] = process.argv.slice(2)
fs.mkdirSync(out, { recursive: true })
const origin = new URL(base).origin
const b = await chromium.launch()
const log = (...a) => fs.appendFileSync(`${out}/audit.log`, a.join(' ') + '\n')
const desk = await b.newContext({ viewport: { width: 1366, height: 900 } })

// ---------- optional seeding (local test copy) ----------
if (seedFlag === 'seed') {
  // log in with a token (the cookie is Secure-only, so it isn't sent over local http)
  await desk.request.post(base + '/api/users/first-register', { data: { email: 'a@b.co', password: 'Passw0rd!x', name: 'Prashant Admin' } })
  const lg = await (await desk.request.post(base + '/api/users/login', { data: { email: 'a@b.co', password: 'Passw0rd!x' } })).json().catch(() => ({}))
  const sctx = await b.newContext({ extraHTTPHeaders: { Authorization: `JWT ${lg.token}` } })
  const R = sctx.request
  const j = async (method, path, data) => {
    const r = await R.fetch(base + path, { method, data, headers: { 'Content-Type': 'application/json' }, maxRedirects: 0 })
    let t = ''; try { t = await r.text() } catch {}
    let o = null; try { o = JSON.parse(t) } catch {}
    if (r.status() >= 300) log('SEED_ERR', method, path, r.status(), t.slice(0, 200))
    return o
  }
  await R.post(base + '/api/categories/setup-defaults', { maxRedirects: 0 })
  const p = await desk.newPage()
  await p.goto(base + '/admin/login')
  const mk = async (label, c1, c2, w = 1600, h = 900) => {
    const b64 = await p.evaluate(([label, c1, c2, w, h]) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h
      const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, c1); gr.addColorStop(1, c2)
      g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.85)'; g.font = `bold ${Math.round(w / 12)}px sans-serif`; g.fillText(label, w * 0.08, h * 0.3)
      return c.toDataURL('image/jpeg', 0.85).split(',')[1]
    }, [label, c1, c2, w, h])
    const r = await R.post(base + '/api/media', { multipart: { file: { name: `${label}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from(b64, 'base64') }, _payload: JSON.stringify({ alt: `${label} photo`, credit: 'Tukoor Tukur' }) } })
    return (await r.json().catch(() => ({}))).doc?.id
  }
  const imgs = []
  const pal = [['#0a4ba0', '#e1262d'], ['#16a34a', '#0ea5e9'], ['#9c3db8', '#f97316'], ['#b91c1c', '#111827'], ['#0284c7', '#a3e635'], ['#ca8a04', '#7c3aed']]
  for (let i = 0; i < 6; i++) imgs.push(await mk(`NEWS ${i + 1}`, ...pal[i]))
  const portrait = await mk('STORY', '#e1262d', '#0a4ba0', 720, 1280)
  const cats = (await j('GET', '/api/categories?limit=100&depth=0'))?.docs || []
  const cid = Object.fromEntries(cats.map((c) => [c.slug, c.id]))
  const lex = (paras) => ({ root: { type: 'root', format: '', indent: 0, version: 1, direction: 'ltr', children: paras.map((t) => ({ type: 'paragraph', format: '', indent: 0, version: 1, direction: 'ltr', textFormat: 0, children: [{ type: 'text', text: t, format: 0, style: '', mode: 'normal', detail: 0, version: 1 }] })) } })
  const body = (t) => lex([`${t} — विस्तार से पढ़िए पूरी रिपोर्ट।`, 'पहला पैराग्राफ़: घटना की मुख्य जानकारी यहाँ दी गई है। अधिकारियों ने बताया कि स्थिति नियंत्रण में है।', 'दूसरा पैराग्राफ़: स्थानीय लोगों ने अपनी प्रतिक्रिया दी और कहा कि ऐसी घटनाएँ पहले भी हो चुकी हैं।', 'तीसरा पैराग्राफ़: विशेषज्ञों का मानना है कि आने वाले दिनों में इसका असर दिखेगा।', 'चौथा पैराग्राफ़: सरकार ने जाँच के आदेश दिए हैं।', 'पाँचवाँ पैराग्राफ़: आगे की अपडेट के लिए जुड़े रहिए।', 'छठा पैराग्राफ़: यह ख़बर टेस्ट के लिए बनाई गई है।'])
  const tag = await j('POST', '/api/tags', { name: 'चुनाव 2026' })
  const items = [
    ['india', 'संसद में बजट पर लंबी बहस, विपक्ष ने उठाए महंगाई के सवाल', 'Budget debate in Parliament'], ['sports', 'भारत ने आख़िरी ओवर में जीता रोमांचक मुकाबला', 'India win thriller in last over'],
    ['crime', 'साइबर ठगी गिरोह का भंडाफोड़, पुलिस ने 5 को पकड़ा', 'Cyber fraud gang busted'], ['tech', 'नया स्मार्टफोन भारत में लॉन्च, कीमत जानिए', 'New smartphone launched in India'],
    ['health', 'सर्दी में जुकाम से कैसे बचें, डॉक्टरों के आसान उपाय', 'How to avoid winter cold'], ['cricket', 'IPL नीलामी से पहले रिटेन खिलाड़ियों की सूची जारी', 'IPL retention list out'],
    ['bihar', 'पटना में मेट्रो का ट्रायल रन सफल', 'Patna metro trial run'], ['entertainment', 'नई फ़िल्म ने पहले दिन तोड़े रिकॉर्ड', 'New film breaks records'],
    ['politics', 'चुनाव से पहले गठबंधन पर बड़ा फैसला', 'Big alliance decision before polls'], ['business', 'शेयर बाज़ार में रिकॉर्ड तेज़ी, सेंसेक्स नई ऊँचाई पर', 'Sensex hits new high'],
    ['world', 'जलवायु सम्मेलन में 50 देशों का बड़ा समझौता', 'Climate summit deal'], ['viral', 'दादी का डांस वीडियो सोशल मीडिया पर वायरल', 'Grandma dance video goes viral'],
  ]
  const ids = []
  for (const [k, [slug, t, en]] of items.entries()) {
    const d = await j('POST', '/api/articles', { _status: 'published', title: t, slug: en.toLowerCase().replace(/[^a-z0-9]+/g, '-'), heroImage: imgs[k % 6], category: cid[slug] || cid.india, content: body(t), isFeatured: k < 2, isBreaking: k < 3, isTrending: k === 4, location: 'नई दिल्ली', tags: tag?.doc ? [tag.doc.id] : [], highlights: [{ point: 'मुख्य बिंदु एक' }, { point: 'मुख्य बिंदु दो' }], sourceName: 'ANI' })
    if (d?.doc) ids.push(d.doc.id)
  }
  await j('POST', '/api/users', { email: 'c@b.co', password: 'Passw0rd!x', name: 'Ramesh Kumar', role: 'columnist', status: 'active', designation: 'स्तंभकार', bio: 'गाँव और किसानों पर 15 साल से लिख रहे हैं।' })
  const col = await j('POST', '/api/columns', { name: 'गाँव की बात', nameEn: 'Gaon Ki Baat', columnist: 2, tagline: 'गाँव, किसान और ज़मीन की कहानियाँ', frequency: 'हर रविवार' })
  await j('POST', '/api/articles', { _status: 'published', title: 'खेती में ड्रोन: किसानों की ज़ुबानी', slug: 'drones-in-farming', heroImage: imgs[2], articleType: 'column', column: col?.doc?.id, author: 2, content: body('खेती में ड्रोन') })
  await j('POST', '/api/web-stories', { _status: 'published', title: 'दिवाली की 5 ख़ास परंपराएँ', slug: 'diwali-traditions', cover: portrait, category: cid.lifestyle, slides: [{ image: portrait, heading: 'पहली परंपरा', text: 'दीये जलाना' }, { image: portrait, heading: 'दूसरी परंपरा', text: 'रंगोली' }], ctaArticle: ids[0] })
  await j('POST', '/api/reels', { _status: 'published', title: 'मैच का आख़िरी ओवर', slug: 'last-over-reel', source: 'youtube', youtubeUrl: 'https://youtube.com/shorts/aqz-KE-bpKQ', poster: imgs[1], category: cid.sports, relatedArticle: ids[1] })
  await j('POST', '/api/live-blogs', { _status: 'published', title: 'चुनाव नतीजे LIVE: हर सीट का अपडेट', slug: 'election-results-live', summary: 'मतगणना जारी है।', heroImage: imgs[3], isLive: true, category: cid.politics, updates: [{ time: new Date().toISOString(), headline: 'पहला रुझान', body: lex(['पहला रुझान आया।']), isKey: true }] })
  await j('POST', '/api/sliders', { _status: 'published', name: 'Home hero', source: 'featured', count: 4, effect: 'kenburns', placements: ['home-top'] })
  await j('POST', '/api/ads', { name: 'Test ad', placements: ['sidebarTop'], desktopImage: null, url: 'https://example.com', active: true })
  await j('POST', '/api/grievances', { type: 'content', name: 'Test', email: 't@t.co', message: 'Test grievance' })
  log('SEEDED', ids.length)
  await p.close()
}

// ---------- crawl ----------
const page = await desk.newPage()
let cur = ''
page.on('pageerror', (e) => log('PAGEERROR', cur, String(e).slice(0, 300)))
page.on('console', (m) => { if (m.type() === 'error' && !/favicon|cdn-cgi|google|doubleclick|gtag/i.test(m.text())) log('CONSOLE_ERR', cur, m.text().slice(0, 250)) })
page.on('response', (r) => { const u = r.url(); if (r.status() >= 400 && u.startsWith(origin) && !/cdn-cgi/.test(u)) log('SUBRES', r.status(), cur, u.replace(origin, '')) })
const start = ['/', '/en', '/latest', '/live', '/columns', '/team', '/write-for-us', '/advertise', '/grievance', '/reels', '/web-stories', '/search?q=भारत', '/about', '/contact', '/privacy-policy', '/en/columns', '/en/latest']
const queue = [...start]; const seen = new Set(); const allLinks = new Map(); const results = []
const norm = (h) => { try { const u = new URL(h, base); if (u.origin !== origin) return null; if (/^\/(admin|api|img|_next|cdn-cgi)/.test(u.pathname) || /\.(xml|txt|png|jpe?g|webp|svg|ico|webmanifest|json)$/.test(u.pathname)) return null; return u.pathname + (u.search || '') } catch { return null } }
const LIMIT = Number(process.env.LIMIT || 90)
while (queue.length && results.length < LIMIT) {
  const path = queue.shift(); if (seen.has(path)) continue; seen.add(path); cur = path
  const t0 = Date.now()
  const res = await page.goto(base + path, { waitUntil: 'load', timeout: 120000 }).catch((e) => { log('GOTO_ERR', path, e.message.slice(0, 120)); return null })
  await page.waitForTimeout(800)
  const info = await page.evaluate(() => {
    const q = (s) => document.querySelector(s)
    const metas = (n) => q(`meta[name="${n}"]`)?.content || q(`meta[property="${n}"]`)?.content || ''
    const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((s) => { try { const j = JSON.parse(s.textContent); return (Array.isArray(j) ? j : j['@graph'] || [j]).map((x) => x['@type']) } catch { return ['BAD_JSON'] } })
    const imgs = [...document.images]
    return {
      title: document.title, desc: metas('description'), canonical: q('link[rel=canonical]')?.href || '', robots: metas('robots'),
      ogImage: metas('og:image'), ogTitle: metas('og:title'), tw: metas('twitter:card'), hreflang: document.querySelectorAll('link[rel=alternate][hreflang]').length,
      h1: [...document.querySelectorAll('h1')].map((h) => h.textContent.trim().slice(0, 60)), ld,
      noAlt: imgs.filter((i) => !i.hasAttribute('alt')).length, brokenImg: imgs.filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc).map((i) => i.currentSrc.replace(location.origin, '')).slice(0, 3),
      links: [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')), lang: document.documentElement.lang,
      emptyLinks: [...document.querySelectorAll('a[href]')].filter((a) => !a.textContent.trim() && !a.getAttribute('aria-label') && !a.querySelector('img[alt]:not([alt=""])')).length,
      bytes: Math.round(performance.getEntriesByType('resource').reduce((s, e) => s + (e.transferSize || 0), 0) / 1024) + Math.round((performance.getEntriesByType('navigation')[0]?.transferSize || 0) / 1024),
      textLen: document.body.innerText.length,
    }
  }).catch((e) => ({ err: e.message }))
  const r = { path, status: res?.status(), ms: Date.now() - t0, ...info }
  delete r.links
  results.push(r)
  for (const h of info.links || []) { const n = norm(h); if (!n) continue; if (!allLinks.has(n)) allLinks.set(n, new Set()); allLinks.get(n).add(path); if (!seen.has(n) && !queue.includes(n) && !/[?&]page=\d{2,}/.test(n)) queue.push(n) }
}
fs.writeFileSync(`${out}/pages.json`, JSON.stringify(results, null, 1))
// link check for links not crawled
const unchecked = [...allLinks.keys()].filter((l) => !seen.has(l)).slice(0, 150)
for (const l of unchecked) { const r = await desk.request.get(base + l, { maxRedirects: 3, timeout: 60000 }).catch(() => null); const s = r?.status(); if (!s || s >= 400) log('BROKEN_LINK', s, l, 'from', [...allLinks.get(l)].slice(0, 3).join(' ')) }
for (const r of results) if (!r.status || r.status >= 400) log('BROKEN_PAGE', r.status, r.path, 'from', [...(allLinks.get(r.path) || [])].slice(0, 3).join(' '))
// infra files
for (const f of ['/robots.txt', '/sitemap.xml', '/news-sitemap.xml', '/feed.xml', '/ads.txt', '/manifest.webmanifest', '/favicon.ico', '/this-page-does-not-exist-xyz', '/en/this-does-not-exist']) {
  const r = await desk.request.get(base + f, { maxRedirects: 0 }).catch(() => null)
  const t = r ? (await r.text().catch(() => '')) : ''
  log('INFRA', f, r?.status(), r?.headers()['content-type'] || '', t.length, JSON.stringify(t.slice(0, 160)))
  if (f === '/sitemap.xml') { const urls = [...t.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]); log('SITEMAP_URLS', urls.length); for (const u of urls.slice(0, 40)) { const p = u.replace(/^https?:\/\/[^/]+/, ''); const rr = await desk.request.get(base + p, { maxRedirects: 0 }).catch(() => null); if (!rr || rr.status() >= 300) log('SITEMAP_BAD', rr?.status(), p) } }
}
// mobile layout: overflow + screenshots
const mob = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
const mp = await mob.newPage()
const pick = (re) => results.find((r) => re.test(r.path) && r.status === 200)?.path
const shotList = [['home', '/'], ['article', pick(/^\/[a-z-]+\/[^/]+$/)], ['category', pick(/^\/(sports|india|crime|politics)$/)], ['latest', '/latest'], ['columns', '/columns'], ['live', pick(/^\/live\/./)], ['story-list', '/web-stories'], ['search', '/search?q=भारत']].filter((x) => x[1])
for (const [n, p] of shotList) {
  await mp.goto(base + p, { waitUntil: 'load', timeout: 90000 }).catch(() => {}); await mp.waitForTimeout(1200)
  const of = await mp.evaluate(() => { const W = innerWidth; const bad = [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.right > W + 2 && r.width > 0 && getComputedStyle(e).position !== 'fixed' }).slice(0, 4).map((e) => e.tagName + '.' + (e.className?.toString?.() || '').slice(0, 30)); return { sw: document.documentElement.scrollWidth, W, bad } })
  log('MOBILE', p, JSON.stringify(of))
  await mp.screenshot({ path: `${out}/m-${n}.png`, fullPage: true }).catch(() => {})
  await page.goto(base + p, { waitUntil: 'load', timeout: 90000 }).catch(() => {}); await page.waitForTimeout(1000)
  await page.screenshot({ path: `${out}/d-${n}.png`, fullPage: true }).catch(() => {})
}
// web vitals on home (desktop + mobile)
for (const [ctxName, pg] of [['desktop', page], ['mobile', mp]]) {
  await pg.goto(base + '/', { waitUntil: 'load' }).catch(() => {})
  const v = await pg.evaluate(() => new Promise((res) => { let lcp = 0, cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) lcp = e.startTime }).observe({ type: 'largest-contentful-paint', buffered: true }); new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) cls += e.value }).observe({ type: 'layout-shift', buffered: true }); setTimeout(() => res({ lcp: Math.round(lcp), cls: +cls.toFixed(3), dom: document.querySelectorAll('*').length, ttfb: Math.round(performance.getEntriesByType('navigation')[0].responseStart) }), 4000) }))
  log('VITALS', ctxName, JSON.stringify(v))
}
await b.close()
log('DONE', results.length)
