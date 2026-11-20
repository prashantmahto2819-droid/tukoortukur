const B = 'https://tukoortukur.com'
for (const p of ['/send-news', '/en/send-news']) { const r = await fetch(B + p + '?v=' + Date.now()); const t = await r.text(); console.log(p, r.status, (t.match(/<h1[^>]*>([^<]*)/) || [])[1], 'form', t.includes('g-form')) }
const bad = await fetch(B + '/api/reader-tips/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'x', message: 'hi' }) }); console.log('POST short', bad.status, await bad.text())
const rest = await fetch(B + '/api/reader-tips'); console.log('REST', rest.status)
const h = await (await fetch(B + '/?v=' + Date.now())).text(); console.log('home link', h.includes('/send-news'))
