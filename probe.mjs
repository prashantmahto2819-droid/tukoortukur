const B = 'https://tukoortukur.com'
for (const p of ['/privacy', '/privacy-policy', '/en/privacy-policy']) { const r = await fetch(B + p + '?v=' + Date.now()); const t = await r.text(); console.log(p, r.status, 'addendum', t.includes('privacy-add')) }
const h = await (await fetch(B + '/?v=' + Date.now())).text()
console.log('footer privacy link', (h.match(/href="(\/[^"]*privacy[^"]*)"/) || [])[1])
