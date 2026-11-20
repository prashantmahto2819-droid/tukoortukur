await new Promise(r=>setTimeout(r,90000))
const strip = (t) => t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, ' ').replace(/\s+/g, ' ')
for (const p of ['/aaj', '/rashifal']) { const r = await fetch('https://tukoortukur.com' + p + '?v=' + Date.now()); const t = strip(await r.text()); const i = t.indexOf(p === '/aaj' ? '🕉️ आज का पंचांग' : '🔮 राशिफल'); console.log(p, r.status, t.slice(i, i + 900)) }
