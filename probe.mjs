const B = 'https://tukoortukur.com'
const strip = (t) => t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const at = strip(await (await fetch(B + '/aaj?v=' + Date.now())).text())
let i = at.indexOf('आज का पंचांग ('); console.log('AAJ', at.slice(i, i + 250))
i = at.indexOf('छत्तीसगढ़ का मौसम'); console.log('WEATHER', at.slice(i, i + 150))
const h = strip(await (await fetch(B + '/?v=' + Date.now())).text()); i = h.indexOf('🕉️'); console.log('HOME STRIP', h.slice(i, i + 110))
const e = await fetch(B + '/epaper?v=' + Date.now()); const et = await e.text(); console.log('/epaper', e.status, 'lead', et.includes('class="ep-lead"'), strip(et).match(/टुकूर टुकुर — ई-पेपर [^·]*·/)?.[0])
