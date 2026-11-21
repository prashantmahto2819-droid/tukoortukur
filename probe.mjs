const u = 'https://www.sebi.gov.in/media-and-notifications/press-releases/nov-2026/inauguration-of-sebi-s-pavilion-at-the-iitf-2026-by-chairman-sebi_105775.html'
const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; TukoorTukurNewsDesk/1.0; +https://tukoortukur.com/about)' }, signal: AbortSignal.timeout(25000) }); const t = await r.text()
console.log(r.status, r.headers.get('content-type'), t.length)
console.log('IFRAMES', [...t.matchAll(/<iframe[^>]*>/gi)].map((m) => m[0].slice(0, 260)).join('\n'))
console.log('PDF/EMBED', [...t.matchAll(/(?:href|src|data|file)=["']([^"']*\.pdf[^"']*)["']/gi)].map((m) => m[1].slice(0, 200)).slice(0, 6).join('\n'))
console.log('P count', (t.match(/<p[ >]/gi) || []).length)
const i = t.search(/Inauguration of SEBI/); const body = t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
const j = body.indexOf('Inauguration', body.indexOf('<body')); console.log('AROUND', body.slice(j - 200, j + 2500).replace(/\s+/g, ' '))
