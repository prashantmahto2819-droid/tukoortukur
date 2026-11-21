await new Promise(r=>setTimeout(r,20000))
const r = await fetch('https://tukoortukur.com/india/cg-weather-cyclone-akwan-alert?v=' + Date.now()); const t = await r.text()
console.log(r.status, 'literal ##:', />\s*##\s/.test(t), '| h2:', (t.match(/<h2[^>]*>[^<]*रविवार[^<]*<\/h2>/) || ['none'])[0].slice(0, 120))
