import { execSync } from 'node:child_process'
import fs from 'node:fs'
const B = 'https://tukoortukur.com'
const UA = { 'user-agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/126 Mobile Safari/537.36' }
for (const p of ['/', '/india/indira-gandhi-birth-anniversary-pm-modi-tribute']) {
  const t = await (await fetch(B + p, { headers: UA })).text()
  console.log(p, 'ROBOTS META:', JSON.stringify(t.match(/<meta name="(?:robots|googlebot)"[^>]*>/g)))
  console.log(' high-priority imgs:', [...t.matchAll(/<img[^>]*fetchpriority="high"[^>]*>/gi)].map((m) => (m[0].match(/src="([^"]+)"/) || [])[1]).join(' , ').slice(0, 900))
  console.log(' preload links:', [...t.matchAll(/<link rel="preload"[^>]*>/g)].map((m) => m[0]).join(' ').slice(0, 900))
}
try {
  execSync(`npx -y lighthouse@12 "${B}/" --quiet --chrome-flags="--headless=new --no-sandbox" --only-categories=performance,best-practices,seo --output=json --output-path=lh.json`, { stdio: 'pipe', timeout: 240000 })
  const j = JSON.parse(fs.readFileSync('lh.json', 'utf8'))
  const show = (id) => console.log('\n##', id, j.audits[id]?.displayValue || '', JSON.stringify(j.audits[id]?.details?.items || j.audits[id]?.details || '').slice(0, 1800))
  for (const id of ['errors-in-console', 'redirects', 'largest-contentful-paint-element', 'lcp-breakdown-insight', 'uses-long-cache-ttl', 'robots-txt', 'uses-http2', 'uses-responsive-images', 'unused-javascript', 'document-latency-insight', 'render-blocking-resources', 'render-blocking-insight', 'font-display', 'third-party-summary', 'network-requests']) show(id)
  console.log('finalUrl', j.finalDisplayedUrl, 'requested', j.requestedUrl)
} catch (e) { console.log('LH_ERR', String(e.message).slice(0, 300)) }
