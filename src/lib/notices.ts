/**
 * 🎓 Official job / result / exam notices → the /jobs page, automatically.
 * Only items read from government bodies' OWN sites (sources of kind "govt" whose category is
 * jobs-education) are used, and only the notice's title + its official link are shown. An editor can
 * add dates and details later, or switch an entry off.
 */
import type { Payload } from 'payload'

const KIND: [string, RegExp][] = [
  ['admit', /admit|hall\s*ticket|call\s*letter|प्रवेश\s*पत्र|एडमिट/i],
  ['result', /result|परिणाम|रिज़ल्ट|रिजल्ट|merit\s*list|select(?:ion)?\s*list|चयन\s*सूची|प्रावीण्य|cut\s*-?off/i],
  ['admission', /counsel|काउंसलिंग|काउंसिलिंग|admission|seat\s*allot|प्रवेश\s*(?:सूचना|प्रक्रिया)/i],
  ['exam', /time\s*-?table|समय\s*सारणी|schedule|syllabus|पाठ्यक्रम|answer\s*key|मॉडल\s*उत्तर|दावा[\s-]*आपत्ति/i],
  ['job', /recruit|भर्ती|vacanc|advertisement|advt|विज्ञापन|नियुक्ति|रिक्त|\bposts?\b|पदों|apply\s*online|ऑनलाइन\s*आवेदन|walk[\s-]*in/i],
  ['exam', /exam|परीक्षा/i],
]
const SKIP = /tender|निविदा|quotation|corrigendum of tender|auction|नीलामी|holiday|अवकाश|rti\b|सूचना का अधिकार|seniority|वरिष्ठता|transfer|स्थानांतरण/i

export const noticeKind = (title: string): string | null => {
  if (SKIP.test(title)) return null
  return KIND.find(([, re]) => re.test(title))?.[0] || null
}

let last = 0
/** Cron: at most every 10 minutes per server instance. Never throws. */
export async function syncNotices(payload: Payload, force = false): Promise<{ added: number; sources: number } | null> {
  if (!force && Date.now() - last < 600_000) return null
  last = Date.now()
  try {
    const src = await payload.find({ collection: 'news-sources' as any, where: { and: [{ kind: { equals: 'govt' } }, { active: { equals: true } }] }, limit: 300, depth: 1, overrideAccess: true })
    const official = (src.docs as any[]).filter((s) => (typeof s.defaultCategory === 'object' ? s.defaultCategory?.slug : '') === 'jobs-education')
    if (!official.length) return { added: 0, sources: 0 }
    const byId = new Map(official.map((s) => [String(s.id), s]))
    const items = await payload.find({
      collection: 'news-items' as any,
      // only items whose own date is recent: a list page's backlog (old notices met for the first time) carries an old date
      where: { and: [{ source: { in: official.map((s) => s.id) } }, { createdAt: { greater_than: new Date(Date.now() - 3 * 86400_000).toISOString() } }, { publishedAt: { greater_than: new Date(Date.now() - 7 * 86400_000).toISOString() } }] },
      sort: '-createdAt',
      limit: 200,
      depth: 0,
      overrideAccess: true,
      select: { title: true, link: true, source: true, publishedAt: true } as any,
    })
    const want = (items.docs as any[])
      .map((it) => ({ it, kind: noticeKind(String(it.title || '')) }))
      .filter((x) => x.kind && /^https:\/\//.test(String(x.it.link || '')) && String(x.it.title || '').trim().length >= 12)
    if (!want.length) return { added: 0, sources: official.length }
    const links = [...new Set(want.map((x) => String(x.it.link)))]
    const have = new Set<string>()
    for (let i = 0; i < links.length; i += 20) {
      const r = await payload.find({ collection: 'notices' as any, where: { link: { in: links.slice(i, i + 20) } }, limit: 100, pagination: false, depth: 0, overrideAccess: true, select: { link: true } as any })
      for (const n of r.docs as any[]) have.add(String(n.link))
    }
    let added = 0
    for (const { it, kind } of want) {
      const link = String(it.link)
      if (have.has(link) || added >= 25) continue
      have.add(link)
      const s = byId.get(String(typeof it.source === 'object' ? it.source?.id : it.source))
      await payload
        .create({
          collection: 'notices' as any,
          overrideAccess: true,
          depth: 0,
          data: {
            title: String(it.title).replace(/\s+/g, ' ').trim().slice(0, 160),
            kind,
            org: String(s?.name || 'आधिकारिक सूचना').split(' — ')[0].slice(0, 60),
            scope: s?.region === 'cg' ? 'cg' : 'national',
            link,
            active: true,
            auto: true,
          } as any,
        })
        .then(() => added++)
        .catch((err) => payload.logger.error({ err, msg: 'notice create failed' }))
    }
    return { added, sources: official.length }
  } catch (err) {
    payload.logger.error({ err, msg: 'notices sync failed' })
    return null
  }
}
