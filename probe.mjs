const B = 'https://tukoortukur.com'
const r = await fetch(B + '/scores?v=' + Date.now()); console.log('/scores', r.status)
const s = await fetch(B + '/api/scoreboards/999999/seats'); console.log('seats unknown board', s.status, await s.text())
console.log('paste-seats anon', (await fetch(B + '/api/scoreboards/1/paste-seats', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"clear":true}' })).status)
const l = await fetch(B + '/api/scoreboards/live'); console.log('LIVE', l.status, (await l.text()).slice(0, 120))
