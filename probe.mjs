import { execSync } from 'node:child_process'
import fs from 'node:fs'
const B = 'https://tukoortukur.com'
const UA = { 'user-agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/126 Mobile Safari/537.36' }
const get = async (p, o = {}) => { const t0 = Date.now(); const r = await fetch(p.startsWith('http') ? p : B + p, { redirect: 'manual', headers: UA, ...o }); const t = await r.text(); return { r, t, ms: Date.now() - t0 } }
const sec = (s) => console.log('\n=== ' + s)
try {
sec('HOME')
const h = await get('/')
console.log('status', h.r.status, 'ms', h.ms, 'bytes', h.t.length)
for (const k of ['cache-control', 'cf-cache-status', 'content-encoding', 'strict-transport-security', 'content-security-policy', 'x-frame-options', 'x-content-type-options', 'referrer-policy', 'permissions-policy', 'link']) console.log(' ', k, ':', (h.r.headers.get(k) || '-').slice(0, 160))
const h2 = await get('/'); console.log('2nd hit ms', h2.ms, h2.r.headers.get('cf-cache-status'))
const head = h.t.slice(0, h.t.indexOf('</head>'))
console.log('title:', (head.match(/<title>([^<]*)/) || [])[1])
console.log('desc:', (head.match(/name="description" content="([^"]*)/) || [])[1])
for (const k of ['canonical', 'og:image', 'og:title', 'twitter:card', 'manifest', 'alternate" hrefLang', 'application/rss', 'google-site-verification', 'theme-color', 'preconnect', 'preload']) console.log(' has', k, head.includes(k))
console.log('scripts', (h.t.match(/<script/g) || []).length, 'ext css', (h.t.match(/rel="stylesheet"/g) || []).length, 'imgs', (h.t.match(/<img/g) || []).length, 'lazy', (h.t.match(/loading="lazy"/g) || []).length, 'fetchpriority', (h.t.match(/fetchpriority/gi) || []).length)
console.log('ld+json types:', [...h.t.matchAll(/"@type":"([^"]+)"/g)].map((m) => m[1]).filter((v, i, a) => a.indexOf(v) === i).join(','))
console.log('h1 count', (h.t.match(/<h1/g) || []).length, 'ads', /adsbygoogle|googletag/.test(h.t), 'analytics', /gtag|googletagmanager|plausible|cloudflareinsights/.test(h.t))
const links = [...new Set([...h.t.matchAll(/href="(\/[^"#?]*)"/g)].map((m) => m[1]))]
console.log('internal links', links.length)

sec('ARTICLE')
const art = links.find((l) => /^\/[a-z-]+\/[a-z0-9-]{12,}$/.test(l) && !/^\/(tag|author|category|web-stories|reels)\//.test(l))
console.log('url', art)
if (art) {
  const a = await get(art)
  console.log('status', a.r.status, 'ms', a.ms, 'bytes', a.t.length, 'cache', a.r.headers.get('cache-control'), a.r.headers.get('cf-cache-status'))
  const ah = a.t.slice(0, a.t.indexOf('</head>'))
  console.log('title:', (ah.match(/<title>([^<]*)/) || [])[1])
  for (const k of ['canonical', 'og:image', 'article:published_time', 'article:modified_time', 'twitter:card', 'news_keywords', 'max-image-preview', 'amphtml', 'hrefLang']) console.log(' has', k, ah.includes(k) || a.t.includes(k))
  const lds = [...a.t.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1])
  for (const l of lds) { try { const j = JSON.parse(l); const arr = Array.isArray(j) ? j : j['@graph'] || [j]; for (const x of arr) console.log(' LD', x['@type'], Object.keys(x).join(',').slice(0, 300)) } catch { console.log(' LD parse error') } }
  console.log('words~', a.t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, ' ').split(/\s+/).length, 'related links', (a.t.match(/अगली|संबंधित|और पढ़ें/g) || []).length, 'comments', /comment|टिप्पणी/i.test(a.t), 'breadcrumb', /BreadcrumbList/.test(a.t))
  const en = await get('/en' + art); console.log('EN version', en.r.status, en.r.headers.get('location') || '')
}

sec('CRAWL FILES')
for (const p of ['/robots.txt', '/sitemap.xml', '/news-sitemap.xml', '/sitemap-news.xml', '/feed.xml', '/rss.xml', '/manifest.webmanifest', '/manifest.json', '/ads.txt', '/favicon.ico', '/sw.js', '/.well-known/security.txt', '/about', '/contact', '/privacy', '/privacy-policy', '/terms', '/editorial-policy', '/corrections', '/grievance', '/web-stories', '/reels', '/search?q=test', '/this-page-does-not-exist-xyz']) {
  const x = await get(p); console.log(x.r.status, String(x.t.length).padStart(7), (x.r.headers.get('content-type') || '').slice(0, 30).padEnd(30), p, x.r.headers.get('location') || '')
  if (p === '/robots.txt') console.log(x.t.slice(0, 600))
  if (/sitemap/.test(p) && x.r.status === 200) console.log('  urls', (x.t.match(/<loc>/g) || []).length, 'news:', /news:news/.test(x.t), 'image:', /image:image/.test(x.t), 'lastmod', /lastmod/.test(x.t), x.t.slice(0, 300).replace(/\s+/g, ' '))
  if (/feed|rss/.test(p) && x.r.status === 200) console.log('  items', (x.t.match(/<item>/g) || []).length, 'content:encoded', /content:encoded/.test(x.t), 'media:', /media:content|enclosure/.test(x.t))
}
sec('CATEGORY / TAG / AUTHOR')
for (const p of links.filter((l) => /^\/[a-z-]+$/.test(l)).slice(0, 5).concat(links.filter((l) => /^\/(tag|author)\//.test(l)).slice(0, 2))) { const x = await get(p); console.log(x.r.status, x.ms + 'ms', x.t.length, p, '| title:', (x.t.match(/<title>([^<]*)/) || [])[1], '| canonical', /rel="canonical"/.test(x.t), '| page2', /[?&]page=2|\/page\/2/.test(x.t)) }
sec('WWW / HTTP')
for (const u of ['http://tukoortukur.com/', 'https://www.tukoortukur.com/']) { try { const x = await get(u); console.log(u, x.r.status, x.r.headers.get('location')) } catch (e) { console.log(u, 'ERR', String(e).slice(0, 80)) } }
} catch (e) { console.log('PROBE_ERR', e) }

sec('LIGHTHOUSE mobile')
for (const [name, u] of [['home', B + '/']]) {
  try {
    execSync(`npx -y lighthouse@12 "${u}" --quiet --chrome-flags="--headless=new --no-sandbox" --only-categories=performance,accessibility,best-practices,seo --output=json --output-path=lh-${name}.json`, { stdio: 'pipe', timeout: 240000 })
    const j = JSON.parse(fs.readFileSync(`lh-${name}.json`, 'utf8'))
    console.log(name, Object.entries(j.categories).map(([k, v]) => `${k}=${Math.round(v.score * 100)}`).join(' '))
    for (const k of ['first-contentful-paint', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift', 'speed-index', 'total-byte-weight', 'server-response-time']) console.log('  ', k, j.audits[k]?.displayValue)
    const fails = Object.values(j.audits).filter((a) => a.score !== null && a.score < 0.9 && a.scoreDisplayMode !== 'informative' && a.scoreDisplayMode !== 'manual' && a.scoreDisplayMode !== 'notApplicable').map((a) => `${a.id}${a.displayValue ? ' (' + a.displayValue + ')' : ''}`)
    console.log('  FAILS:', fails.join(' | '))
  } catch (e) { console.log(name, 'LH_ERR', String(e.message).slice(0, 300)) }
}
