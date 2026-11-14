/**
 * Approve → a normal News Article in the chosen category (so autosave, English translation,
 * push, sitemap and sliders all work as usual). SEO is filled automatically: meta title,
 * description, focus keyword, English URL slug, tags (found or created), share image.
 */
import type { Payload, PayloadRequest } from 'payload'
import { slugify } from '../../fields/slug'
import { textToLexical } from '../lexical'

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
  const sourceName = credits.map((c) => c.replace(/^स्रोत:\s*/, '')).join(', ').slice(0, 200)
  const sourceUrl = official[0]?.link

  const paras = body.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
  const content = textToLexical(paras)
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

