const UA = 'Mozilla/5.0 (compatible; TukoorTukurNewsDesk/1.0; +https://tukoortukur.com/about)'
const C = {
  'PIB hi': ['https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=2&Regid=3', 'https://pib.gov.in/RssMain.aspx?ModId=6&Lang=2&Regid=3', 'https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3'],
  'MEA': ['https://www.mea.gov.in/press-releases.htm', 'https://www.mea.gov.in/rss/press-releases.xml'],
  'ECI': ['https://www.eci.gov.in/', 'https://www.eci.gov.in/press-releases/'],
  'ISRO': ['https://www.isro.gov.in/rss.xml', 'https://www.isro.gov.in/Updates.html', 'https://www.isro.gov.in/'],
  'DPR CG': ['https://dprcg.gov.in/', 'https://dprcg.gov.in/rss', 'https://dprcg.gov.in/feed'],
  'CGPSC': ['https://psc.cg.gov.in/'],
  'Vyapam': ['https://vyapamcg.cgstate.gov.in/'],
  'Jagran': ['https://www.jagran.com/rss/news.xml', 'https://www.jagran.com/rss/news/national-news.xml', 'https://www.jagran.com/rss.html', 'https://www.jagran.com/rss/state/chhattisgarh.xml'],
  'Bhaskar': ['https://www.bhaskar.com/rss-v1--category-1061.xml', 'https://www.bhaskar.com/rss-feed/1061/', 'https://www.bhaskar.com/rss', 'https://www.bhaskar.com/rss-v1--category-2322.xml'],
  'Hindustan': ['https://api.livehindustan.com/feeds/rss/national/rssfeed.xml', 'https://www.livehindustan.com/rss/national/rssfeed.xml', 'https://www.livehindustan.com/rss'],
  'NBT': ['https://navbharattimes.indiatimes.com/rssfeedstopstories.cms', 'https://navbharattimes.indiatimes.com/india/rssfeedsection/1564454.cms', 'https://navbharattimes.indiatimes.com/rss.cms'],
  'Jansatta': ['https://www.jansatta.com/feed/', 'https://www.jansatta.com/national/feed/'],
  'Patrika': ['https://www.patrika.com/rss/', 'https://api.patrika.com/rss/india-news', 'https://www.patrika.com/rss/chhattisgarh-news', 'https://www.patrika.com/rss/national-news'],
  'Haribhoomi': ['https://www.haribhoomi.com/rss/', 'https://www.haribhoomi.com/feed', 'https://www.haribhoomi.com/rss/state-local/chhattisgarh', 'https://www.haribhoomi.com/sitemap.xml'],
  'Navabharat': ['https://navabharat.news/feed/', 'https://navabharat.news/rss'],
  'Hitavada': ['https://www.thehitavada.com/rss', 'https://www.thehitavada.com/feed', 'https://www.thehitavada.com/rss.xml', 'https://www.thehitavada.com/Encyc/rss.aspx'],
  'Tribune': ['https://www.tribuneindia.com/rss/feed?catId=7', 'https://www.tribuneindia.com/news/nation/feed/', 'https://www.tribuneindia.com/rss'],
  'Telegraph': ['https://www.telegraphindia.com/feeds/rss.jsp?id=3', 'https://www.telegraphindia.com/india/rss', 'https://www.telegraphindia.com/rss'],
  'IE': ['https://indianexpress.com/section/india/feed/', 'https://indianexpress.com/feed/'],
  'DD': ['https://ddnews.gov.in/en/feed/', 'https://ddnews.gov.in/hi/feed/', 'https://ddnews.gov.in/feed/'],
  'AIR': ['https://www.newsonair.gov.in/feed/', 'https://www.newsonair.gov.in/category/national/feed/', 'https://newsonair.gov.in/feed/'],
  'ICC': ['https://www.icc-cricket.com/rss', 'https://www.icc-cricket.com/news'],
  'Olympics': ['https://www.olympics.com/en/news'],
  'Cricinfo': ['https://www.espncricinfo.com/rss/content/story/feeds/0.xml'],
  'Sportstar': ['https://sportstar.thehindu.com/feeder/default.rss'],
  'BBC Hindi': ['https://feeds.bbci.co.uk/hindi/rss.xml'],
  'AlJazeera': ['https://www.aljazeera.com/xml/rss/all.xml'],
  'UN': ['https://news.un.org/feed/subscribe/hi/news/all/rss.xml'],
  'PIB factcheck': ['https://factcheck.pib.gov.in/'],
  'TOI Raipur': ['https://timesofindia.indiatimes.com/rssfeeds/7098551.cms', 'https://timesofindia.indiatimes.com/city/raipur'],
  'HT CG?': ['https://www.hindustantimes.com/feeds/rss/cities/raipur-news/rssfeed.xml'],
  'cgstate': ['https://cgstate.gov.in/', 'https://www.cgstate.gov.in/'],
}
const isFeed = (t) => /<(rss|feed|rdf:RDF)[\s>]/i.test(t.slice(0, 3000))
const robots = new Map()
async function robotsTxt(origin) {
  if (robots.has(origin)) return robots.get(origin)
  let t = ''
  try { const r = await fetch(origin + '/robots.txt', { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(10000) }); t = r.ok ? (await r.text()).slice(0, 4000) : `HTTP ${r.status}` } catch (e) { t = 'ERR ' + e.message }
  robots.set(origin, t); return t
}
for (const [name, urls] of Object.entries(C)) {
  for (const u of urls) {
    let line = `${name} | ${u} | `
    try {
      const t0 = Date.now()
      const r = await fetch(u, { headers: { 'user-agent': UA, accept: '*/*' }, redirect: 'follow', signal: AbortSignal.timeout(25000) })
      const text = await r.text()
      const feed = isFeed(text)
      const items = (text.match(/<item[\s>]/g) || text.match(/<entry[\s>]/g) || []).length
      const alt = feed ? '' : (text.match(/<link\b[^>]*type=["']application\/(rss|atom)\+xml["'][^>]*>/gi) || []).slice(0, 3).map((l) => (l.match(/href=["']([^"']+)/) || [])[1]).join(' , ')
      const rsslinks = feed ? '' : [...new Set((text.match(/href=["'][^"']*(rss|feed)[^"']*["']/gi) || []).slice(0, 8))].join(' ')
      line += `${r.status} ${Date.now() - t0}ms feed=${feed} items=${items} final=${r.url} alt=[${alt}] rsslinks=[${rsslinks.slice(0, 400)}]`
      if (!feed && /dprcg|psc.cg|vyapam|isro|eci|mea|pib|cgstate|factcheck|olympics|icc/.test(u)) {
        const hrefs = [...new Set((text.match(/href=["']([^"'#]+)["']/gi) || []).map((h) => h.slice(6, -1)))].filter((h) => h.length > 15).slice(0, 60)
        line += `\n   HREFS: ${hrefs.join(' ')}`.slice(0, 2500)
      }
    } catch (e) { line += 'ERR ' + e.message }
    try { const o = new URL(u).origin; const rb = await robotsTxt(o); line += `\n   ROBOTS(${o}): ${rb.replace(/\s+/g, ' ').slice(0, 500)}` } catch {}
    console.log(line)
  }
}
