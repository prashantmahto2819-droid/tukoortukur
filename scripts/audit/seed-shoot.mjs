// Seed realistic content into a local dev site, then screenshot every page type (desktop + mobile).
import { chromium } from 'playwright'
const base = process.argv[2]
const out = process.argv[3]
const b = await chromium.launch()
const log = (...a) => console.log(...a)
const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } })
const page = await ctx.newPage()
page.on('pageerror', (e) => log('PAGEERROR', page.url(), String(e).slice(0, 300)))
const api = async (method, path, data) => {
  const r = await ctx.request.fetch(base + path, { method, data, headers: { 'Content-Type': 'application/json' }, timeout: 120000 })
  let t = ''; let j = null
  try { t = await r.text(); j = JSON.parse(t) } catch {}
  if (r.status() >= 300) log('API', method, path, r.status(), t.slice(0, 200))
  return j
}
await page.goto(base + '/admin/login', { waitUntil: 'load', timeout: 180000 })
await api('POST', '/api/users/login', { email: 'a@b.co', password: 'Passw0rd!x' })
await api('PATCH', '/api/users/1', { designation: 'Editor-in-Chief', bio: '15 साल से पत्रकारिता। राजनीति और ग्रामीण भारत पर लिखते हैं।' })
await ctx.request.post(base + '/api/categories/setup-defaults', { maxRedirects: 0 })
const cats = await (await ctx.request.get(base + '/api/categories?limit=100&depth=0')).json()
const cid = Object.fromEntries((cats.docs || []).map((c) => [c.slug, c.id]))
const colors = [['#0a4ba0', '#e1262d'], ['#16a34a', '#0ea5e9'], ['#9c3db8', '#f97316'], ['#0f766e', '#facc15'], ['#1e293b', '#38bdf8'], ['#b91c1c', '#f59e0b']]
const media = []
for (const [i, [c1, c2]] of colors.entries()) {
  const b64 = await page.evaluate(([c1, c2, i]) => {
    const c = document.createElement('canvas'); c.width = 1600; c.height = 900; const g = c.getContext('2d')
    const gr = g.createLinearGradient(0, 0, 1600, 900); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, 1600, 900)
    for (let k = 0; k < 12; k++) { g.fillStyle = `rgba(255,255,255,${0.06 + (k % 3) * 0.05})`; g.beginPath(); g.arc((k * 271 + i * 90) % 1600, (k * 173) % 900, 70 + (k * 41) % 150, 0, 7); g.fill() }
    return c.toDataURL('image/png').split(',')[1]
  }, [c1, c2, i])
  const r = await ctx.request.post(base + '/api/media', { multipart: { file: { name: `photo-${i}.png`, mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') }, _payload: JSON.stringify({ alt: `Photo ${i}`, credit: 'Tukoor Tukur' }) } })
  media.push((await r.json().catch(() => ({}))).doc?.id)
}
const lex = (...ps) => ({ root: { type: 'root', format: '', indent: 0, version: 1, direction: 'ltr', children: ps.map((t) => ({ type: 'paragraph', format: '', indent: 0, version: 1, direction: 'ltr', textFormat: 0, children: [{ type: 'text', text: t, format: 0, style: '', mode: 'normal', detail: 0, version: 1 }] })) } })
const tag1 = (await api('POST', '/api/tags', { name: 'IPL 2026' }))?.doc?.id
const tag2 = (await api('POST', '/api/tags', { name: 'बजट' }))?.doc?.id
const A = [
  ['india', 'parliament-budget-debate', 'संसद में बजट पर लंबी बहस, विपक्ष ने उठाए महंगाई के सवाल', true, true, [tag2]],
  ['politics', 'alliance-meeting-today', 'चुनाव से पहले गठबंधन पर बड़ा फैसला, आज होगी अहम बैठक', false, false, []],
  ['sports', 'india-wins-thriller', 'भारत ने आख़िरी ओवर में जीता रोमांचक मुकाबला, सीरीज़ 2-1 से अपने नाम', true, true, [tag1]],
  ['cricket', 'ipl-retention-list', 'IPL नीलामी से पहले टीमों ने जारी की रिटेन खिलाड़ियों की सूची', false, false, [tag1]],
  ['crime', 'cyber-fraud-gang-busted', 'शहर में साइबर ठगी गिरोह का भंडाफोड़, पुलिस ने 5 को पकड़ा', false, true, []],
  ['tech', 'new-smartphone-launch', 'नया स्मार्टफोन भारत में लॉन्च, कीमत और फीचर्स जानिए', false, false, []],
  ['health', 'winter-cold-tips', 'सर्दी में बढ़ते जुकाम से कैसे बचें, डॉक्टरों ने बताए आसान उपाय', false, false, []],
  ['entertainment', 'film-record-opening', 'नई फ़िल्म ने पहले ही दिन तोड़े कमाई के रिकॉर्ड', false, false, []],
  ['bihar', 'patna-metro-update', 'पटना मेट्रो का ट्रायल रन अगले महीने, यात्रियों को बड़ी राहत', false, false, []],
  ['business', 'sensex-record-high', 'शेयर बाज़ार में तेज़ी, सेंसेक्स नए रिकॉर्ड पर', false, false, [tag2]],
  ['jobs-education', 'board-exam-dates', 'बोर्ड परीक्षा की तारीख़ें घोषित, देखें पूरा टाइम टेबल', false, false, []],
  ['viral', 'viral-wedding-video', 'शादी का अनोखा वीडियो हुआ वायरल, लोग बोले- ऐसा पहली बार देखा', false, false, []],
]
const ids = []
for (const [i, [cat, slug, title, featured, breaking, tags]] of A.entries()) {
  const d = await api('POST', '/api/articles', {
    _status: 'published', title, slug, heroImage: media[i % media.length], category: cid[cat], tags, isFeatured: featured, isBreaking: breaking,
    location: 'नई दिल्ली', sourceName: 'Tukoor Tukur',
    content: lex(`${title}। यह एक नमूना ख़बर है जिसे जाँच के लिए बनाया गया है।`, 'दूसरा पैराग्राफ़: इसमें ख़बर का पूरा ब्योरा होता है, लोगों के बयान और आगे की जानकारी।', 'तीसरा पैराग्राफ़: विशेषज्ञों की राय और आँकड़े।', 'चौथा पैराग्राफ़।', 'पाँचवाँ पैराग्राफ़।', 'छठा पैराग्राफ़ — निष्कर्ष।'),
    highlights: [{ point: 'पहला मुख्य बिंदु' }, { point: 'दूसरा मुख्य बिंदु' }],
  })
  ids.push(d?.doc?.id)
}
const col = await api('POST', '/api/columns', { name: 'गाँव की बात', nameEn: 'Gaon Ki Baat', columnist: 1, tagline: 'गाँव, किसान और ज़मीन की कहानियाँ', frequency: 'हर रविवार' })
await api('POST', '/api/articles', { _status: 'published', title: 'खेती में ड्रोन: किसानों की बदलती दुनिया', slug: 'drones-in-farming', articleType: 'column', column: col?.doc?.id, heroImage: media[3], content: lex('गाँव में अब ड्रोन से छिड़काव हो रहा है।', 'किसान बताते हैं कि लागत घटी है।') })
await api('POST', '/api/web-stories', { _status: 'published', title: 'सर्दियों में घूमने की 5 जगहें', slug: 'winter-travel', cover: media[1], category: cid['lifestyle'], slides: media.slice(0, 4).map((m, k) => ({ image: m, heading: `जगह ${k + 1}`, text: 'ख़ूबसूरत नज़ारे और ठंडी हवा।' })) })
await api('POST', '/api/reels', { _status: 'published', title: 'मैच का आख़िरी ओवर', slug: 'last-over', source: 'youtube', youtubeUrl: 'https://youtube.com/shorts/aqz-KE-bpKQ', poster: media[2], category: cid['sports'] })
await api('POST', '/api/live-blogs', { _status: 'published', title: 'बजट 2026 लाइव अपडेट', slug: 'budget-2026-live', summary: 'वित्त मंत्री का बजट भाषण — हर अपडेट यहाँ।', heroImage: media[0], isLive: true, category: cid['business'], updates: [{ time: new Date().toISOString(), headline: 'भाषण शुरू', body: lex('वित्त मंत्री ने भाषण शुरू किया।'), isKey: true }, { time: new Date(Date.now() - 600000).toISOString(), headline: 'संसद पहुँचीं', body: lex('वित्त मंत्री संसद पहुँचीं।') }] })
await api('POST', '/api/sliders', { _status: 'published', name: 'Hero', source: 'featured', count: 4, effect: 'kenburns', aspect: 'wide', placements: ['home-top'] })
log('SEEDED articles', ids.filter(Boolean).length)

const shots = [
  ['/', 'home'], ['/sports', 'category'], ['/sports/india-wins-thriller', 'article'], ['/columns', 'columns'], ['/opinion/drones-in-farming', 'column-article'],
  ['/web-stories', 'stories'], ['/reels', 'reels'], ['/live/budget-2026-live', 'live'], ['/search?q=बजट', 'search'], ['/tag/ipl-2026', 'tag'],
  ['/author/admin', 'author'], ['/about', 'page-about'], ['/grievance', 'grievance'], ['/advertise', 'advertise'], ['/write-for-us', 'write'], ['/nope-404', '404'], ['/en', 'en-home'],
]
const m = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage()
m.on('pageerror', (e) => log('PAGEERROR(m)', m.url(), String(e).slice(0, 300)))
// accept cookie banner once so it doesn't hide content
for (const [p, n] of shots) {
  for (const [pg, kind] of [[page, 'd'], [m, 'm']]) {
    const r = await pg.goto(base + p, { waitUntil: 'networkidle', timeout: 180000 }).catch((e) => log('GOTO', p, e.message))
    await pg.evaluate(() => { const b = [...document.querySelectorAll('.cookie button')][0]; b && b.click() }).catch(() => {})
    await pg.waitForTimeout(1200)
    log('SHOT', kind, r?.status(), p)
    await pg.screenshot({ path: `${out}/${n}-${kind}.png`, fullPage: true }).catch(() => {})
  }
}
await b.close()
