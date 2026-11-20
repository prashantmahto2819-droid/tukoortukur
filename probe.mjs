const B = 'https://tukoortukur.com'
const h = await (await fetch(B + '/?v=' + Date.now())).text()
console.log('HOME my-city', h.includes('my-city'), 'options', (h.match(/<option/g) || []).length)
for (const p of ['रायपुर', 'दिल्ली', 'बस्तर-जगदलपुर']) { const r = await fetch(B + '/api/articles/city?place=' + encodeURIComponent(p)); const j = await r.json(); console.log('CITY', p, r.status, (j.items || []).length, (j.items || []).map((x) => x.title).join(' || ').slice(0, 200)) }
const art = (h.match(/href="(\/[a-z-]+\/[a-z0-9-]{12,})"/) || [])[1]
const a = await (await fetch(B + art + '?v=' + Date.now())).text()
console.log('ARTICLE', art, 'listen', a.includes('class="listen"') || a.includes('ListenButton') || a.includes('listenNoVoice') || /खबर सुनें/.test(a))
