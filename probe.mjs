const B = 'https://tukoortukur.com'
const h = await (await fetch(B + '/?v=' + Date.now())).text()
console.log('HOME theme-btn', h.includes('theme-btn'), 'theme-init', h.includes('tt-theme'), 'scores widget ok', h.length)
const art = (h.match(/href="(\/[a-z-]+\/[a-z0-9-]{12,})"/) || [])[1]
const a = await (await fetch(B + art + '?v=' + Date.now())).text()
console.log('ARTICLE', art, 'robots', /max-image-preview/.test(a), 'comments', a.includes('class="comments"'))
for (const p of ['/saved', '/en/saved', '/scores', '/send-news']) { const r = await fetch(B + p + '?v=' + Date.now()); console.log(p, r.status) }
const css = (h.match(/href="(\/_next\/static\/css\/[^"]+)"/g) || []).map((x) => x.slice(6, -1))
let dark = false; for (const c of css) { const t = await (await fetch(B + c)).text(); if (t.includes("data-theme=dark") || t.includes('data-theme="dark"') || t.includes("data-theme='dark'")) dark = true }
console.log('CSS has dark rules', dark, css.length)
for (let i = 0; i < 2; i++) { const t0 = Date.now(); const r = await fetch(B + '/'); await r.text(); console.log('HOME', r.status, Date.now() - t0 + 'ms', r.headers.get('x-tt-cache')) }
