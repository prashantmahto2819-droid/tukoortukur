const B = 'https://tukoortukur.com'
const strip = (t) => t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, ' ').replace(/\s+/g, ' ')
await new Promise((r) => setTimeout(r, 75000)) // let the cron fetch the weather once
const a = await fetch(B + '/aaj?v=' + Date.now()); const at = strip(await a.text())
let i = at.indexOf('आज का पंचांग ('); console.log('AAJ', a.status, at.slice(i, i + 330))
i = at.indexOf('छत्तीसगढ़ का मौसम'); console.log('WEATHER', at.slice(i, i + 200))
i = at.indexOf('आज के भाव'); console.log('RATES', at.slice(i, i + 90))
const h = strip(await (await fetch(B + '/?v=' + Date.now())).text()); i = h.indexOf('🕉️'); console.log('HOME STRIP', h.slice(i, i + 130))
for (const p of ['/epaper', '/en/epaper', '/jobs', '/aaj', '/en/aaj', '/epaper/2026-11-19']) { const r = await fetch(B + p + '?v=' + Date.now()); const t = await r.text(); console.log(p, r.status, 'ep-items', (t.match(/class="ep-item"/g) || []).length, 'lead', t.includes('class="ep-lead"'), 'notices', (t.match(/class="nt(?: old)?"/g) || []).length) }
const art = (h.length, (await (await fetch(B + '/')).text()).match(/href="(\/[a-z-]+\/[a-z0-9-]{12,})"/) || [])[1]
console.log('ARTICLE', art, (await fetch(B + art)).status, 'desk anon', (await fetch(B + '/api/news-stories/desk?group=1')).status)
