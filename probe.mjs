const t = async (u, o = {}) => { const t0 = Date.now(); try { const r = await fetch(u, { redirect: 'manual', ...o }); const first = Date.now() - t0; const b = await r.arrayBuffer(); return `${r.status} ttfb ${first}ms total ${Date.now() - t0}ms ${Math.round(b.byteLength / 1024)}KB cache=${r.headers.get('x-tt-cache')} cf=${r.headers.get('cf-cache-status')} enc=${r.headers.get('content-encoding')} colo=${(r.headers.get('cf-ray') || '').split('-')[1]}` } catch (e) { return 'ERR ' + String(e).slice(0, 80) } }
const B = 'https://tukoortukur.com'
for (const p of ['/', '/', '/india/cg-weather-cyclone-akwan-alert', '/india/cg-weather-cyclone-akwan-alert', '/chhattisgarh', '/aaj', '/latest', '/en', '/search?q=raipur', '/admin/login', '/admin/login', '/api/articles?limit=1&depth=0', '/api/globals/site-settings', '/api/polls/active', '/api/scoreboards/live', '/sitemap.xml']) console.log(p.padEnd(44), await t(B + p))
console.log('nocache home'.padEnd(44), await t(B + '/?nc=' + Date.now()))
console.log('nocache article'.padEnd(44), await t(B + '/india/cg-weather-cyclone-akwan-alert?nc=' + Date.now()))
// page weight
const html = await (await fetch(B + '/')).text()
const assets = [...new Set([...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]))]
let js = 0, css = 0; for (const a of assets) { const r = await fetch(B + a, { headers: { 'accept-encoding': 'br, gzip' } }); const n = (await r.arrayBuffer()).byteLength; if (a.endsWith('.js')) js += n; else css += n }
console.log('HOME html', Math.round(html.length / 1024) + 'KB', 'js files', assets.filter((a) => a.endsWith('.js')).length, Math.round(js / 1024) + 'KB(decoded)', 'css', Math.round(css / 1024) + 'KB', 'imgs', (html.match(/<img /g) || []).length, 'lazy', (html.match(/loading="lazy"/g) || []).length)
const imgs = [...html.matchAll(/<img[^>]+src="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&')).slice(0, 6)
for (const i of imgs) console.log('IMG', i.slice(0, 90).padEnd(92), await t(i.startsWith('http') ? i : B + i))
