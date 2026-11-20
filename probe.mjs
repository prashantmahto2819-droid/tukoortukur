const B = 'https://kundali.vividbrandify.com'
const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10)
for (const p of ['/health', `/v1/panchang/day?date=${today}&lat=21.2514&lon=81.6296&tz=Asia/Kolkata`, `/v1/rashifal?date=${today}&period=daily`, `/v1/rashifal?date=${today}&period=weekly`, `/v1/festivals?year=2026&lat=21.25&lon=81.63`, `/v1/festivals?from=${today}&days=30`]) {
  try {
    const t0 = Date.now()
    const r = await fetch(B + p, { headers: { 'user-agent': 'TukoorTukur/1.0 (https://tukoortukur.com)' }, signal: AbortSignal.timeout(40000) })
    const t = await r.text()
    console.log('\n=====', p, r.status, Date.now() - t0 + 'ms', r.headers.get('content-type'), 'len', t.length, '| ratelimit', r.headers.get('x-ratelimit-limit'), r.headers.get('x-ratelimit-remaining'), '| cache', r.headers.get('cache-control'))
    let j; try { j = JSON.parse(t) } catch {}
    if (!j) { console.log(t.slice(0, 300)); continue }
    if (p.includes('rashifal')) { console.log('keys', Object.keys(j).join(',')); console.log('sign[0]', JSON.stringify(j.signs?.[0]).slice(0, 1500)); console.log('top', JSON.stringify({ ...j, signs: undefined, transits: undefined }).slice(0, 900)) }
    else console.log(JSON.stringify(j).slice(0, 2600))
  } catch (e) { console.log('ERR', p, String(e).slice(0, 200)) }
}
