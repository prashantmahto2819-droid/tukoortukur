const B = 'https://tukoortukur.com'
for (const p of ['/scores', '/en/scores']) { const r = await fetch(B + p + '?v=' + Date.now()); const t = await r.text(); console.log(p, r.status, (t.match(/<h1[^>]*>([^<]*)/) || [])[1]) }
const l = await fetch(B + '/api/scoreboards/live'); console.log('LIVE', l.status, await l.text())
console.log('REST', (await fetch(B + '/api/scoreboards')).status, 'cricket-refresh anon', (await fetch(B + '/api/scoreboards/cricket-refresh', { method: 'POST' })).status)
for (let i = 0; i < 2; i++) { const t0 = Date.now(); const r = await fetch(B + '/'); await r.text(); console.log('HOME', r.status, Date.now() - t0 + 'ms', r.headers.get('x-tt-cache')) }
