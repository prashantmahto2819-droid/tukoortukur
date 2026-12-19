// Pictures for the Play Store listing, made on GitHub: phone screenshots of the live site and the
// 1024x500 "feature graphic" with the Hindi name (the fonts for Hindi are there, unlike on a bare server).
import { chromium } from 'playwright'
import fs from 'node:fs'

const out = process.argv[2] || '.'
const b = await chromium.launch()

// 1080 x 1920 screenshots (Play wants 2–8, sides between 320 and 3840 px)
const phone = await b.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'hi-IN', userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' })
const p = await phone.newPage()
const shots = [['1-home', '/'], ['2-latest', '/latest'], ['3-aaj', '/aaj'], ['4-jobs', '/jobs'], ['5-epaper', '/epaper'], ['6-india', '/india'], ['7-sports', '/sports'], ['8-business', '/business']]
for (const [name, path] of shots) {
  try {
    const r = await p.goto('https://tukoortukur.com' + path, { waitUntil: 'networkidle', timeout: 60000 })
    if (!r || r.status() >= 400) { console.log('screenshot', name, 'skipped — page answered', r && r.status()); continue }
    // first-visit boxes (cookies, notifications, install) are not part of the picture
    await p.addStyleTag({ content: '.cookie-bar,.cookie,.consent,.push-bar,.install-bar,[class*="cookie"],[class*="consent"]{display:none!important}' })
    await p.waitForTimeout(1500)
    await p.screenshot({ path: `${out}/screenshot-${name}.png` })
    console.log('screenshot', name, 'ok')
  } catch (e) {
    console.log('screenshot', name, 'FAILED', String(e).slice(0, 120))
  }
}

// feature graphic
const icon = fs.readFileSync(new URL('./play-icon-512.png', import.meta.url)).toString('base64')
const g = await b.newContext({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 })
const q = await g.newPage()
await q.setContent(`<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@700;900&family=Poppins:wght@800&display=swap" rel="stylesheet">
<style>html,body{margin:0}body{width:1024px;height:500px;background:#ffc93c;display:flex;align-items:center;gap:36px;font-family:'Noto Sans Devanagari','Noto Sans',sans-serif;color:#1a1a2e;overflow:hidden}
img{width:330px;height:330px;margin-left:44px}h1{margin:0;font:800 68px/1.1 Poppins,sans-serif}h2{margin:6px 0 0;font-size:58px;font-weight:900;color:#0a4ba0;line-height:1.25}p{margin:14px 0 0;font-size:30px;font-weight:700}</style></head>
<body><img src="data:image/png;base64,${icon}"><div><h1>Tukoor Tukur</h1><h2>टुकूर टुकुर</h2><p>हर ख़बर पर नज़र — छत्तीसगढ़, देश और दुनिया</p></div></body></html>`, { waitUntil: 'networkidle' })
await q.waitForTimeout(800)
await q.screenshot({ path: `${out}/feature-graphic-hindi-1024x500.png` })
console.log('feature graphic ok')
await b.close()
