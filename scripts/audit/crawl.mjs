// BFS crawl of one site: status, timing, SEO tags, broken links. Usage: node crawl.mjs <base> <out.json> [max]
const base = process.argv[2].replace(/\/$/, '')
const out = process.argv[3]
const MAX = Number(process.argv[4] || 250)
import { writeFileSync } from 'node:fs'
const seen = new Map()
const queue = ['/', '/en', '/robots.txt', '/sitemap.xml', '/news-sitemap.xml', '/feed.xml', '/ads.txt', '/manifest.webmanifest', '/this-page-does-not-exist-123']
const from = new Map()
const attr = (tag, name) => { const m = tag.match(new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i')); return m ? (m[2] ?? m[3]) : null }
const meta = (html, key) => { for (const t of html.match(/<meta\b[^>]*>/gi) || []) { if ((attr(t, 'name') || attr(t, 'property') || '').toLowerCase() === key) return attr(t, 'content') } return null }
const norm = (href, page) => {
  if (!href || /^(mailto:|tel:|javascript:|#|data:|whatsapp:)/i.test(href)) return null
  let u
  try { u = new URL(href, base + page) } catch { return null }
  if (u.origin !== new URL(base).origin) return null
  if (/^\/(admin|api|_next|img\/|cdn-cgi)/.test(u.pathname)) return null
  return u.pathname + (u.search || '')
}
while (queue.length && seen.size < MAX) {
  const p = queue.shift()
  if (seen.has(p)) continue
  const t0 = Date.now()
  let res, html = '', r = { path: p, from: from.get(p) }
  try {
    res = await fetch(base + p, { redirect: 'manual', signal: AbortSignal.timeout(120000), headers: { 'user-agent': 'TukoorAudit/1.0' } })
    r.status = res.status
    r.ms = Date.now() - t0
    if (res.status >= 300 && res.status < 400) { r.location = res.headers.get('location'); const n = r.location && norm(r.location, p); if (n && !seen.has(n)) { queue.push(n); from.set(n, p) } }
    r.type = res.headers.get('content-type') || ''
    r.cache = res.headers.get('cache-control') || ''
    if (r.type.includes('html') || r.type.includes('xml')) html = await res.text()
    r.bytes = html.length
  } catch (e) { r.error = String(e.message || e) }
  if (r.type?.includes('html')) {
    r.title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]?.trim()
    r.desc = meta(html, 'description')
    r.ogImage = meta(html, 'og:image')
    r.ogTitle = meta(html, 'og:title')
    r.robots = meta(html, 'robots')
    const links = html.match(/<link\b[^>]*>/gi) || []
    r.canonical = links.map((l) => (attr(l, 'rel') === 'canonical' ? attr(l, 'href') : null)).find(Boolean) || null
    r.hreflang = links.filter((l) => attr(l, 'hreflang')).length
    r.h1 = (html.match(/<h1\b/gi) || []).length
    r.jsonld = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => { try { const j = JSON.parse(m[1]); return [].concat(j).map((x) => x['@type']).join('+') } catch { return 'INVALID' } })
    const imgs = html.match(/<img\b[^>]*>/gi) || []
    r.imgs = imgs.length
    r.imgNoAlt = imgs.filter((i) => attr(i, 'alt') === null).length
    r.imgNoSize = imgs.filter((i) => !attr(i, 'width')).length
    r.lang = attr(html.match(/<html\b[^>]*>/i)?.[0] || '', 'lang')
    const hrefs = [...html.matchAll(/<a\b[^>]*href\s*=\s*("([^"]*)"|'([^']*)')/gi)].map((m) => m[2] ?? m[3])
    r.links = hrefs.length
    for (const h of hrefs) { const n = norm(h.replace(/&amp;/g, '&'), p); if (n && !seen.has(n) && !queue.includes(n)) { queue.push(n); from.set(n, p) } }
  }
  if (p.endsWith('sitemap.xml')) {
    for (const m of html.matchAll(/<loc>([^<]+)<\/loc>/g)) { const n = norm(m[1], p); if (n && !seen.has(n) && !queue.includes(n)) { queue.push(n); from.set(n, p) } }
    r.locs = (html.match(/<loc>/g) || []).length
  }
  seen.set(p, r)
}
const rows = [...seen.values()]
writeFileSync(out, JSON.stringify(rows, null, 1))
const bad = rows.filter((r) => r.error || r.status >= 400)
console.log(`PAGES ${rows.length} BAD ${bad.length} LEFT_IN_QUEUE ${queue.length}`)
for (const r of bad) console.log('BAD', r.status || r.error, r.path, '<-', r.from)
for (const r of rows.filter((r) => r.type?.includes('html') && r.status === 200)) {
  const issues = []
  if (!r.title) issues.push('no-title')
  if (!r.desc) issues.push('no-desc')
  if (!r.canonical) issues.push('no-canonical')
  if (!r.ogImage) issues.push('no-og:image')
  if (r.h1 !== 1) issues.push(`h1=${r.h1}`)
  if (r.imgNoAlt) issues.push(`img-no-alt=${r.imgNoAlt}`)
  if (r.hreflang < 2) issues.push(`hreflang=${r.hreflang}`)
  console.log('PAGE', r.ms + 'ms', Math.round(r.bytes / 1024) + 'KB', r.path, '|', (r.title || '').slice(0, 60), '|', r.jsonld.join(','), '|', issues.join(' '), r.robots ? `robots=${r.robots}` : '')
}
