/**
 * Approve → a normal News Article in the chosen category (so autosave, English translation,
 * push, sitemap and sliders all work as usual). SEO is filled automatically: meta title,
 * description, focus keyword, English URL slug, tags (found or created), share image.
 */
import type { Payload, PayloadRequest } from 'payload'
import { slugify } from '../../fields/slug'
import { mdBlocks, textToLexical } from '../lexical'

type Any = Record<string, any>

export type ApproveInput = {
  mode: 'publish' | 'draft'
  headline?: string
  excerpt?: string
  body?: string
  highlights?: string
  location?: string
  category?: number | string
  imageId?: number | string
  tags?: string
  seoTitle?: string
  metaDescription?: string
  focusKeyword?: string
  slugEn?: string
  sendPush?: boolean
  isBreaking?: boolean
}

/** Ids from the browser arrive as text ("12"); the database uses numbers. */
export const relId = (v: unknown) => (v == null || v === '' ? undefined : /^\d+$/.test(String(v)) ? Number(v) : (v as any))

const cut = (s: unknown, n: number) => (typeof s === 'string' ? s.trim().slice(0, n) : '')

async function tagIds(req: PayloadRequest, names: string[]) {
  const ids: (number | string)[] = []
  for (const name of names.slice(0, 6)) {
    const slug = slugify(name)
    if (!slug) continue
    const found = await req.payload.find({ collection: 'tags', where: { or: [{ slug: { equals: slug } }, { name: { equals: name } }] }, limit: 1, depth: 0, overrideAccess: true, req })
    if (found.docs[0]) ids.push(found.docs[0].id)
    else {
      try {
        const t = await req.payload.create({ collection: 'tags', data: { name, slug } as any, overrideAccess: true, req })
        ids.push(t.id)
      } catch {
        /* slug clash: skip */
      }
    }
  }
  return ids
}

/** Unique article slug from the AI's English words (or the headline). */
async function freeSlug(req: PayloadRequest, wanted: string) {
  const base = slugify(wanted).split('-').slice(0, 9).join('-') || `news-${Date.now().toString(36)}`
  let slug = base
  for (let n = 2; n < 30; n++) {
    const hit = await req.payload.find({ collection: 'articles', where: { slug: { equals: slug } }, limit: 1, depth: 0, overrideAccess: true, draft: true, req } as any)
    if (!hit.docs.length) break
    slug = `${base}-${n}`
  }
  return slug
}

export async function approveStory(req: PayloadRequest, storyId: number | string, inp: ApproveInput) {
  const payload = req.payload
  const user: Any = req.user
  const st: Any = await payload.findByID({ collection: 'news-stories' as any, id: storyId, depth: 0, overrideAccess: true })
  if (st.status === 'approved' && st.article) throw new Error('Ye sujhav pehle hi manzoor ho chuka hai')
  if (st.sensitive && user?.role !== 'admin') throw new Error('Samvedansheel khabar: sirf Admin manzoor kar sakte hain')

  const headline = cut(inp.headline ?? st.headline, 160) || st.title
  const body = cut(inp.body ?? st.body, 20000)
  if (!body) throw new Error('Pehle draft banayein ya khabar likhein')
  const imageId = relId(inp.imageId ?? (typeof st.image === 'object' ? st.image?.id : st.image))
  let mode = inp.mode
  if (st.sensitive) mode = 'draft' // the editor confirms identity protection in the article form
  if (mode === 'publish' && !imageId) throw new Error('Publish ke liye photo chunein (ya "Draft ke roop mein kholein")')
  const category = relId(inp.category || (typeof st.category === 'object' ? st.category?.id : st.category))
  if (!category) throw new Error('Category chunein')

  // sources for the credit line and the article's "Source" field (official ones first)
  const items = (await payload.find({ collection: 'news-items' as any, where: { story: { equals: storyId } }, limit: 30, depth: 1, overrideAccess: true })).docs as Any[]
  const official = items.filter((it) => ['open', 'press', 'licensed'].includes(it.rights))
  const credits = [...new Set(official.map((it) => (it.source as Any)?.creditLine || (it.source as Any)?.name).filter(Boolean))] as string[]
  const outlets = [...new Set(items.map((it) => (it.source as Any)?.name).filter(Boolean))] as string[]
  // no official source: the story was written from several outlets' headlines
  const sourceName = (official.length ? credits.map((c) => c.replace(/^स्रोत:\s*/, '')).join(', ') : `मीडिया रिपोर्ट्स — ${outlets.slice(0, 4).join(', ')}`).slice(0, 200)
  const sourceUrl = official[0]?.link || items[0]?.link

  const paras = body.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
  const content = textToLexical(mdBlocks(paras))
  const highlights = cut(inp.highlights ?? st.highlights, 2000)
    .split('\n')
    .map((x) => x.replace(/^[•\-\s]+/, '').trim())
    .filter(Boolean)
    .slice(0, 5)
    .map((point) => ({ point }))
  const tagNames = cut(inp.tags ?? st.tags, 400)
    .split(/[,،]/)
    .map((t) => t.trim())
    .filter(Boolean)
  const slug = await freeSlug(req, cut(inp.slugEn ?? st.slugEn, 90) || headline)

  const data: Any = {
    title: headline,
    excerpt: cut(inp.excerpt ?? st.excerpt, 300) || undefined,
    content,
    category,
    heroImage: imageId || undefined,
    location: cut(inp.location ?? st.location, 60) || undefined,
    highlights,
    sourceName: sourceName || undefined,
    sourceUrl: sourceUrl || undefined,
    aiAssisted: true,
    tags: await tagIds(req, tagNames),
    slug,
    author: user?.id,
    articleType: 'news',
    sensitiveCase: Boolean(st.sensitive && /यौन|नाबालिग|POCSO/i.test(st.sensitiveReasons || '')),
    isBreaking: Boolean(inp.isBreaking),
    sendPush: Boolean(inp.sendPush),
    seo: {
      metaTitle: cut(inp.seoTitle ?? st.seoTitle, 70) || undefined,
      metaDescription: cut(inp.metaDescription ?? st.metaDescription, 170) || undefined,
      focusKeyword: cut(inp.focusKeyword ?? st.focusKeyword, 80) || undefined,
      ogImage: imageId || undefined,
    },
    _status: mode === 'publish' ? 'published' : 'draft',
  }

  const article: Any = await payload.create({
    collection: 'articles',
    data: data as any,
    draft: mode !== 'publish',
    locale: 'hi',
    overrideAccess: true,
    req,
  })

  await payload.update({
    collection: 'news-stories' as any,
    id: storyId,
    data: { status: 'approved', article: article.id, reviewedBy: user?.id, reviewedAt: new Date().toISOString(), image: imageId || undefined } as any,
    depth: 0,
    overrideAccess: true,
    req,
  })
  // learning: sources whose suggestions get approved rank higher later
  await bumpSources(payload, items, 'approvedCount', req)
  return article
}

export async function bumpSources(payload: Payload, items: Any[], field: 'approvedCount' | 'rejectedCount', req?: PayloadRequest) {
  const seen = new Set<string>()
  for (const it of items) {
    const src = it.source as Any
    if (!src?.id || seen.has(String(src.id))) continue
    seen.add(String(src.id))
    await payload.update({ collection: 'news-sources' as any, id: src.id, data: { [field]: (src[field] || 0) + 1 } as any, depth: 0, overrideAccess: true, req }).catch(() => null)
  }
}

/** Save the source's own photo (open-rights sources only) to the Media library, with credit. */
export async function saveOfficialImage(req: PayloadRequest, storyId: number | string) {
  const st: Any = await req.payload.findByID({ collection: 'news-stories' as any, id: storyId, depth: 0, overrideAccess: true })
  const url: string = st.officialImageUrl
  if (!url || !/^https?:\/\//i.test(url)) throw new Error('Is khabar ke srot ki koi photo nahi')
  const res = await fetch(url, { headers: { 'user-agent': 'TukoorTukurNewsDesk/1.0' }, signal: AbortSignal.timeout(15_000) })
  if (!res.ok) throw new Error(`Photo download nahi hui (HTTP ${res.status})`)
  const type = (res.headers.get('content-type') || '').split(';')[0].trim()
  if (!/^image\/(jpeg|png|webp|gif)$/.test(type)) throw new Error('Ye photo ka sahi format nahi')
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length > 8_000_000) throw new Error('Photo 8MB se badi hai')
  const ext = type.split('/')[1].replace('jpeg', 'jpg')
  const name = `${slugify(st.headline || st.title).slice(0, 50) || 'photo'}-${Date.now().toString(36)}.${ext}`
  const media: Any = await req.payload.create({
    collection: 'media',
    data: { alt: (st.headline || st.title).slice(0, 150), credit: (st.officialImageCredit || '').replace(/^स्रोत:\s*/, '') || 'Official', caption: '' } as any,
    file: { data: buf, mimetype: type, name, size: buf.length },
    overrideAccess: true,
    req,
  })
  await req.payload.update({ collection: 'news-stories' as any, id: storyId, data: { image: media.id } as any, depth: 0, overrideAccess: true, req })
  return media
}


/**
 * Newspaper-only tip, confirmed by the editor through an official page (police press note,
 * DPR, court order…): that page becomes an official source of the card, so an AI draft can be
 * made from it. Newspaper sites are refused here — their text can't be used.
 */
export async function addOfficialLink(req: PayloadRequest, storyId: number | string, rawUrl: string, pasted?: string) {
  const { readStory, linkKey, plain, robotsBlock } = await import('./feeds')
  let url: URL
  try {
    url = new URL(String(rawUrl || '').trim())
  } catch {
    throw new Error('Poora link daalein (https:// se shuru)')
  }
  if (!/^https?:$/.test(url.protocol)) throw new Error('Sirf http(s) link')
  const host = url.hostname.replace(/^www\./, '')
  const signals = await req.payload.find({ collection: 'news-sources' as any, where: { rights: { equals: 'signal' } }, limit: 300, depth: 0, overrideAccess: true, select: { url: true } as any })
  // the site's own name: "x.gov.in", "x.co.in", "x.co.uk" keep three parts (else every *.gov.in would look like one site)
  const siteOf = (h: string) => {
    const p = h.split('.')
    const three = p.length >= 3 && p[p.length - 1].length === 2 && /^(co|com|gov|nic|org|net|ac|edu|res|gen|ind)$/.test(p[p.length - 2])
    return p.slice(three ? -3 : -2).join('.')
  }
  const newsHosts = new Set(signals.docs.map((d: any) => { try { return siteOf(new URL(d.url).hostname.replace(/^www\./, '')) } catch { return '' } }))
  if (newsHosts.has(siteOf(host))) throw new Error('Ye akhbaar/channel ka link hai — iska text istemal nahi ho sakta. Sarkari ya adhikarik page ka link dein.')
  let art: { text: string; image?: string; description?: string }
  let title: string
  const hand = String(pasted || '').trim()
  if (hand.length >= 150) {
    // the official site blocks automatic reading: the editor copied the page text by hand
    art = { text: hand.slice(0, 9000) }
    title = hand.split('\n').map((l) => l.trim()).find((l) => l.length > 15)?.slice(0, 200) || host
  } else {
    const blocked = await robotsBlock(url.toString())
    if (blocked) throw new Error(`Is site ka robots.txt padhne se mana karta hai (Disallow: ${blocked}) — page ka text niche chipkaakar jodein`)
    let page: Awaited<ReturnType<typeof readStory>>
    try {
      page = await readStory(url.toString(), 20_000)
    } catch (err: any) {
      throw new Error(`Ye site apne aap nahi khulti (${err?.name === 'TimeoutError' ? 'samay khatm' : err?.message || err}) — page ka text niche chipkaakar jodein`)
    }
    art = { text: page.text, image: page.image }
    if (art.text.replace(/\s+/g, '').length < 150) throw new Error(`${page.pdf ? 'Is PDF se text nahi nikla (scan ho sakti hai)' : 'Is page par padhne layak text nahi mila'} — page ka text niche chipkaakar jodein`)
    title = plain((page.html.match(/<meta[^>]+property=["']og:title["'][^>]*content=["']([^"']+)/i) || page.html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || art.text.split('\n').map((l) => l.trim()).find((l) => l.length > 15) || host).slice(0, 300)
  }

  // one "manual" source per website, so the credit line and approval stats work as usual
  const name = `Adhikarik link: ${host}`
  const found = await req.payload.find({ collection: 'news-sources' as any, where: { name: { equals: name } }, limit: 1, depth: 0, overrideAccess: true })
  const src: any =
    found.docs[0] ||
    (await req.payload.create({
      collection: 'news-sources' as any,
      overrideAccess: true,
      data: { name, kind: 'govt', region: 'national', rights: 'press', url: url.origin, feedType: 'page', lang: 'hi', creditLine: `स्रोत: ${host}`, active: false } as any,
    }))
  const key = await linkKey(url.toString())
  const have = await req.payload.find({ collection: 'news-items' as any, where: { key: { equals: key } }, limit: 1, depth: 0, overrideAccess: true })
  const data = { key, source: src.id, story: relId(storyId), title, link: url.toString(), rights: 'press', summary: (art.description || art.text).slice(0, 600), body: art.text.slice(0, 9000), imageUrl: art.image, publishedAt: new Date().toISOString(), lang: 'hi' }
  if (have.docs[0]) await req.payload.update({ collection: 'news-items' as any, id: have.docs[0].id, data: { story: relId(storyId) } as any, overrideAccess: true, depth: 0 })
  else await req.payload.create({ collection: 'news-items' as any, data: data as any, overrideAccess: true, depth: 0 })

  const st: any = await req.payload.findByID({ collection: 'news-stories' as any, id: storyId, depth: 0, overrideAccess: true })
  const ids: string[] = JSON.parse(st.sourceIds || '[]')
  if (!ids.includes(String(src.id))) ids.push(String(src.id))
  await req.payload.update({
    collection: 'news-stories' as any,
    id: storyId,
    depth: 0,
    overrideAccess: true,
    data: { sourceIds: JSON.stringify(ids), sourceCount: ids.length, officialCount: (st.officialCount || 0) + 1, needsVerification: false } as any,
  })
  return { title }
}

/** Reporter will write it themselves: an empty draft article in the right category. */
export async function blankDraft(req: PayloadRequest, storyId: number | string) {
  const st: any = await req.payload.findByID({ collection: 'news-stories' as any, id: storyId, depth: 0, overrideAccess: true })
  if (st.article) throw new Error('Is sujhav se khabar pehle hi ban chuki hai')
  const owner = relId(typeof st.assignedTo === 'object' ? st.assignedTo?.id : st.assignedTo) ?? (req.user as any)?.id
  const art: any = await req.payload.create({
    collection: 'articles',
    draft: true,
    locale: 'hi',
    overrideAccess: true,
    req,
    data: {
      title: `[पुष्टि करके लिखें] ${String(st.title).slice(0, 140)}`,
      slug: `draft-${Date.now().toString(36)}`,
      category: relId(typeof st.category === 'object' ? st.category?.id : st.category),
      author: owner,
      articleType: 'news',
      content: textToLexical([st.brief ? `रिपोर्टर नोट (प्रकाशन से पहले हटाएँ):\n${st.brief}` : 'यहाँ अपनी पुष्टि की हुई खबर लिखें।']),
      _status: 'draft',
    } as any,
  })
  await req.payload.update({ collection: 'news-stories' as any, id: storyId, data: { status: 'approved', article: art.id, reviewedBy: (req.user as any)?.id, reviewedAt: new Date().toISOString() } as any, depth: 0, overrideAccess: true })
  return art
}

const hostOf = (link?: string) => {
  try {
    return new URL(String(link)).hostname.split('.').slice(-2).join('.')
  } catch {
    return ''
  }
}

/** Put a newspaper item on this card (another outlet's headline + link — never its text). */
async function joinItem(req: PayloadRequest, storyId: number | string, item: any) {
  await req.payload.update({ collection: 'news-items' as any, id: item.id, data: { story: relId(storyId) } as any, overrideAccess: true, depth: 0 })
  const st: any = await req.payload.findByID({ collection: 'news-stories' as any, id: storyId, depth: 0, overrideAccess: true })
  const ids: string[] = JSON.parse(st.sourceIds || '[]')
  const sid = String(typeof item.source === 'object' ? item.source?.id : item.source)
  if (!ids.includes(sid)) {
    ids.push(sid)
    await req.payload.update({
      collection: 'news-stories' as any,
      id: storyId,
      depth: 0,
      overrideAccess: true,
      data: { sourceIds: JSON.stringify(ids), sourceCount: ids.length, signalCount: (st.signalCount || 0) + 1, lastSeenAt: new Date().toISOString() } as any,
    })
  }
}

/** 🔎 Same event in other newspapers (last 3 days), looser match than the automatic grouping. */
export async function similarTips(req: PayloadRequest, storyId: number | string) {
  const { similar } = await import('./cluster')
  const st: any = await req.payload.findByID({ collection: 'news-stories' as any, id: storyId, depth: 0, overrideAccess: true })
  const mine = (await req.payload.find({ collection: 'news-items' as any, where: { story: { equals: storyId } }, limit: 30, depth: 0, overrideAccess: true, select: { link: true } as any })).docs as any[]
  const myHosts = new Set(mine.map((m) => hostOf(m.link)))
  const pool = (
    await req.payload.find({
      collection: 'news-items' as any,
      where: { and: [{ rights: { equals: 'signal' } }, { createdAt: { greater_than: new Date(Date.now() - 72 * 3600_000).toISOString() } }] },
      sort: '-createdAt',
      limit: 1500,
      depth: 0,
      overrideAccess: true,
      select: { title: true, vec: true, link: true, story: true, source: true, publishedAt: true } as any,
    })
  ).docs as any[]
  const me = { title: st.title, vec: st.vec }
  const out: any[] = []
  for (const it of pool) {
    const h = hostOf(it.link)
    if (!h || myHosts.has(h)) continue
    if (String(typeof it.story === 'object' ? it.story?.id : it.story) === String(storyId)) continue
    const r = similar(me, it, { cosine: 0.62, words: 0.18 })
    if (r.match) out.push({ id: it.id, title: it.title, link: it.link, outlet: h, score: Math.round(r.score * 100), onCard: it.story ? true : false })
  }
  out.sort((a, b) => b.score - a.score)
  const seen = new Set<string>()
  return out.filter((o) => (seen.has(o.outlet) ? false : (seen.add(o.outlet), true))).slice(0, 8)
}

export async function attachTip(req: PayloadRequest, storyId: number | string, itemId: number | string) {
  const item: any = await req.payload.findByID({ collection: 'news-items' as any, id: itemId, depth: 0, overrideAccess: true })
  if (item.rights !== 'signal') throw new Error('Sirf akhbaar ki headline jod sakte hain')
  await joinItem(req, storyId, item)
  return { title: item.title }
}

/** ➕ Another newspaper's link: only its HEADLINE (og:title / <title>) is kept, never the article text. */
export async function addOutletLink(req: PayloadRequest, storyId: number | string, rawUrl: string, typedTitle?: string) {
  const { fetchText, linkKey, plain, robotsBlock } = await import('./feeds')
  let url: URL
  try {
    url = new URL(String(rawUrl || '').trim())
  } catch {
    throw new Error('Poora link daalein (https:// se shuru)')
  }
  const host = hostOf(url.toString())
  const mine = (await req.payload.find({ collection: 'news-items' as any, where: { story: { equals: storyId } }, limit: 30, depth: 0, overrideAccess: true, select: { link: true } as any })).docs as any[]
  if (mine.some((m) => hostOf(m.link) === host)) throw new Error('Ye usi akhbaar ka link hai jo pehle se juda hai — kisi DOOSRE akhbaar/channel ka link dein')
  let title = String(typedTitle || '').trim()
  if (title.length < 15) {
    const blocked = await robotsBlock(url.toString())
    if (blocked) throw new Error('Ye site apne aap padhne nahi deti — us khabar ki headline niche likh dein')
    try {
      const page = await fetchText(url.toString(), { timeout: 15_000 })
      title = plain((page.text.match(/<meta[^>]+property=["']og:title["'][^>]*content=["']([^"']+)/i) || page.text.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '')
        .replace(/\s*[|\-–—]\s*[^|\-–—]{2,40}$/, '')
        .trim()
    } catch {
      throw new Error('Ye site apne aap nahi khuli — us khabar ki headline niche likh dein')
    }
    if (title.length < 15) throw new Error('Is page se headline nahi mili — headline niche likh dein')
  }
  const name = `Akhbaar link: ${host}`
  const found = await req.payload.find({ collection: 'news-sources' as any, where: { name: { equals: name } }, limit: 1, depth: 0, overrideAccess: true })
  const src: any =
    found.docs[0] ||
    (await req.payload.create({
      collection: 'news-sources' as any,
      overrideAccess: true,
      data: { name, kind: 'signal', region: 'national', rights: 'signal', url: url.origin, feedType: 'page', lang: 'hi', creditLine: host, active: false } as any,
    }))
  const key = await linkKey(url.toString())
  const have: any = (await req.payload.find({ collection: 'news-items' as any, where: { key: { equals: key } }, limit: 1, depth: 0, overrideAccess: true })).docs[0]
  const item =
    have ||
    (await req.payload.create({
      collection: 'news-items' as any,
      overrideAccess: true,
      depth: 0,
      data: { key, source: src.id, title: title.slice(0, 300), link: url.toString(), rights: 'signal', publishedAt: new Date().toISOString(), lang: 'hi' } as any,
    }))
  await joinItem(req, storyId, item)
  return { title: item.title }
}
