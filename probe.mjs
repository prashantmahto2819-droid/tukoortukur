const B = 'https://tukoortukur.com'
const UA = { 'user-agent': 'Mozilla/5.0 (Linux; Android 13) Chrome/126 Mobile' }
const g = async (u) => { const t0 = Date.now(); const r = await fetch(u, { redirect: 'manual', headers: UA }); const t = await r.text(); return { s: r.status, ms: Date.now() - t0, c: r.headers.get('x-tt-cache'), cc: r.headers.get('cache-control'), loc: r.headers.get('location'), t } }
for (const u of ['http://tukoortukur.com/india', 'https://www.tukoortukur.com/india?x=1', 'http://www.tukoortukur.com/']) { const x = await g(u); console.log('REDIRECT', u, x.s, x.loc) }
for (let i = 0; i < 3; i++) { const x = await g(B + '/'); console.log('HOME', x.s, x.ms + 'ms', x.c, x.cc) }
const h = await g(B + '/')
const art = (h.t.match(/href="(\/[a-z-]+\/[a-z0-9-]{12,})"/) || [])[1]
for (let i = 0; i < 2; i++) { const x = await g(B + art); console.log('ARTICLE', art, x.s, x.ms + 'ms', x.c, JSON.stringify(x.t.match(/<meta name="robots"[^>]*>/))) }
const m = (h.t.match(/\/api\/media\/file\/[^"\s]+/) || [])[0]
if (m) { const r = await fetch(B + m.replace(/&amp;/g, '&')); console.log('MEDIA', r.status, r.headers.get('cache-control')) }
const a = await g(B + '/admin/login'); console.log('ADMIN_LOGIN', a.s, a.c)
