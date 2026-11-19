const B = 'https://tukoortukur.com'
const r = await fetch(B + '/india/indira-gandhi-birth-anniversary-pm-modi-tribute', { headers: { 'user-agent': 'Mozilla/5.0 probe' } })
const t = await r.text()
console.log('PAGE', r.status, t.length)
const srcs = [...new Set([...t.matchAll(/(?:src|srcSet|srcset)="([^"]+)"/g)].flatMap((m) => m[1].split(',').map((x) => x.trim().split(' ')[0])).filter((u) => /img|media|api\//.test(u)))].slice(0, 12)
for (const s of srcs) {
  const u = s.startsWith('http') ? s : B + s.replace(/&amp;/g, '&')
  try {
    const x = await fetch(u, { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0 probe' } })
    const body = x.status >= 400 || x.status < 300 && !/image/.test(x.headers.get('content-type') || '') ? (await x.text()).slice(0, 200) : ''
    console.log(x.status, x.headers.get('content-type'), x.headers.get('location') || '', u, body.replace(/\s+/g, ' '))
    const loc = x.headers.get('location')
    if (loc) { const y = await fetch(loc.startsWith('http') ? loc : B + loc); console.log('  ->', y.status, y.headers.get('content-type'), (y.status >= 400 ? (await y.text()).slice(0, 200) : '')) }
  } catch (e) { console.log('ERR', u, String(e)) }
}
