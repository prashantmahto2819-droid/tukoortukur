const B = 'https://tukoortukur.com'
for (const p of ['/city', '/city/raipur', '/city/delhi', '/city/bastar-jagdalpur', '/jobs', '/en/jobs', '/photos', '/city/xyz']) {
  const r = await fetch(B + p + '?v=' + Date.now()); const t = await r.text()
  console.log(p, r.status, '| stories', (t.match(/class="row-card"/g) || []).length, '| robots', (t.match(/<meta name="robots" content="([^"]*)"/) || [])[1]?.slice(0, 22), '|', (t.match(/<title>([^<]*)/) || [])[1]?.slice(0, 60))
}
const h = await (await fetch(B + '/?v=' + Date.now())).text()
const art = (h.match(/href="(\/[a-z-]+\/[a-z0-9-]{12,})"/) || [])[1]
const a = await fetch(B + art + '?v=' + Date.now()); console.log('ARTICLE still ok', art, a.status)
console.log('notices REST', (await fetch(B + '/api/notices')).status)
