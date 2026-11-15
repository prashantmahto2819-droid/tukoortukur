const B = 'https://tukoortukur.com'
for (const [m, p, body] of [
  ['GET', '/admin/login'],
  ['GET', '/admin'],
  ['GET', '/api/users/me'],
  ['POST', '/api/users/login', { email: 'probe-nobody@example.com', password: 'wrong-password' }],
  ['GET', '/'],
]) {
  try {
    const r = await fetch(B + p, { method: m, redirect: 'manual', headers: { 'content-type': 'application/json', 'user-agent': 'Mozilla/5.0 probe' }, body: body ? JSON.stringify(body) : undefined })
    const t = await r.text()
    console.log(m, p, r.status, r.headers.get('location') || '', t.replace(/\s+/g, ' ').slice(0, m === 'POST' || p.startsWith('/api') ? 400 : 150))
    if (p === '/admin/login') console.log('HAS_FORM', /type="password"|password/.test(t), 'ERR', (t.match(/(Error|error)[^<]{0,200}/) || [''])[0])
  } catch (e) { console.log(m, p, 'FETCH_ERR', String(e)) }
}
