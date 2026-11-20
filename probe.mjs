const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36', accept: 'text/html,application/xml,*/*', 'accept-language': 'en-IN,en;q=0.9' }
for (const u of ['https://static.cricinfo.com/rss/livescores.xml', 'https://www.espncricinfo.com/rss/livescores.xml', 'https://results.eci.gov.in/ResultAcGenMay2026/partywiseresult-S25.htm', 'https://results.eci.gov.in/robots.txt', 'https://static.cricinfo.com/robots.txt']) {
  try {
    const r = await fetch(u, { headers: UA, redirect: 'follow' })
    const t = await r.text()
    console.log('\n=====', u, r.status, r.headers.get('content-type'), t.length)
    if (/eci.gov.in\/Result/.test(u)) { const i = t.indexOf('<table'); console.log(t.slice(i, i + 2600)); console.log('--- h2/title bits:', (t.match(/<title>[^<]*<\/title>/) || [''])[0], (t.match(/<h2[^>]*>[\s\S]{0,200}?<\/h2>/g) || []).slice(0, 3).join(' | ').replace(/\s+/g, ' ')) }
    else console.log(t.slice(0, 2600))
  } catch (e) { console.log('ERR', u, String(e)) }
}
