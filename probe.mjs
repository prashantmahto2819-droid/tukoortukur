const B = 'https://tukoortukur.com'
const h = await (await fetch(B + '/?v=' + Date.now())).text()
const art = (h.match(/href="(\/[a-z-]+\/[a-z0-9-]{12,})"/) || [])[1]
const a = await (await fetch(B + art + '?v=' + Date.now())).text()
console.log('ARTICLE comments section', a.includes('class="comments"'))
const id = (a.match(/"articleId":(\d+)/) || [])[1]
console.log('id', id)
for (const p of ['/api/comments/for/' + (id || 1), '/api/polls/active', '/api/comments']) { const r = await fetch(B + p); console.log(p, r.status, (await r.text()).slice(0, 150)) }
const bad = await fetch(B + '/api/comments/post', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ articleId: Number(id || 1), name: 'x', text: 'hi' }) }); console.log('POST short', bad.status, await bad.text())
