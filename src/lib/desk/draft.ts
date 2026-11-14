/**
 * AI drafts — made only when asked (or for the top few, if switched on), from OPEN or LICENSED
 * source text only. Newspaper tips never reach the AI except as headlines for a reporter brief.
 * The draft comes with SEO (title, description, keyword, slug, tags) built around what people
 * are searching (Google Trends India), image prompt ideas, and a "numbers not in the source" check.
 */
import type { Payload } from 'payload'
import { budgetCheck, generate, getSettings, istDayStartIso, parseJson } from './ai'
import { extractArticle, fetchText, robotsAllows } from './feeds'
import { unmatchedNumbers, sensitivity } from './flags'

type Any = Record<string, any>
const OFFICIAL = new Set(['open', 'press', 'licensed'])

const STYLE = `You are the senior news editor of "Tukoor Tukur" (टुकूर टुकुर), a Hindi news website from Chhattisgarh, India.
Write in clear, modern, neutral Hindi (Devanagari) news style, like a careful national newspaper.
HARD RULES:
- Use ONLY facts present in the SOURCES. Never invent names, numbers, dates, places, quotes or reactions.
- Quotes: only if the exact words are in a source, and say who said them. Otherwise report in your own words.
- Write fresh sentences in your own words — do not copy sentences from the sources.
- Attribute official claims ("सरकार के अनुसार", "PIB की विज्ञप्ति में बताया गया").
- Never reveal the identity (name, photo, village, school, relatives) of a victim of a sexual offence or of a child (BNS 72, POCSO 23, JJ Act 74).
- Allegations stay allegations ("आरोप है"). No opinions, no exaggeration, no clickbait.
- SEO: a natural, honest headline (55–65 characters) that contains the main search phrase people use; no keyword stuffing.`

const catList = (cats: Any[]) => cats.map((c) => `${c.slug} (${c.name})`).join(', ')

const draftSchema = (words: number) => `Reply with ONE JSON object only, no markdown:
{
 "headline": "Hindi headline, 55-65 characters, main search phrase near the start",
 "excerpt": "Hindi summary, 1-2 sentences, max 220 characters",
 "body": ["paragraph 1", "paragraph 2", "..."],   // about ${words} words in total, 4-7 short paragraphs, most important first
 "highlights": ["3 short key points in Hindi"],
 "location": "dateline place in Hindi, e.g. रायपुर / नई दिल्ली, or empty",
 "category": "one slug from the CATEGORIES list",
 "seo_title": "Hindi SEO title, max 60 characters",
 "meta_description": "Hindi meta description, 140-160 characters, includes the focus keyword",
 "focus_keyword": "the 2-4 word phrase people search for this (Hindi or Hinglish as people type it)",
 "keywords": ["5-8 related search phrases, Hindi and English"],
 "slug_en": "short-english-url-words-max-8",
 "tags": ["3-6 tag names: people, places, organisations, topics (Hindi)"],
 "social": { "whatsapp": "2-line Hindi WhatsApp channel post with 1-2 emoji, no link", "x": "Hindi post for X, max 240 characters, 1-2 hashtags" },
 "sensitive": false, "sensitive_reason": "",
 "image_prompts": [
   { "kind": "symbolic", "prompt": "detailed English prompt for an image generator", "alt": "Hindi alt text", "caption": "Hindi caption ending with (प्रतीकात्मक चित्र — AI से बना)" },
   { "kind": "infographic", "prompt": "...", "alt": "...", "caption": "..." },
   { "kind": "scene", "prompt": "...", "alt": "...", "caption": "..." }
 ]
}
IMAGE PROMPT RULES: 16:9 editorial illustration for a news website, realistic lighting, no watermark.
NEVER show a real, identifiable person (no politicians, celebrities, players, officials, victims, children's faces), no real logos or flags of organisations, and never stage the real event as if it were a photo.
Use symbolic objects, silhouettes, hands, buildings, maps, icons, charts. Infographic text, if any, must be short Hindi words.`

const fetchWhy: string[] = []

async function sourceTexts(payload: Payload, items: Any[]) {
  fetchWhy.length = 0
  const out: { name: string; credit: string; title: string; link: string; text: string; image?: string }[] = []
  for (const it of items.slice(0, 3)) {
    const src = typeof it.source === 'object' ? it.source : {}
    let text: string = it.body || ''
    let image: string | undefined = it.imageUrl || undefined
    if (!text) {
      try {
        if (await robotsAllows(it.link)) {
          const page = await fetchText(it.link, { timeout: 20_000 })
          const art = extractArticle(page.text, page.url)
          text = art.text
          image ||= art.image
          if (text.length < 150) fetchWhy.push(`${src.name || 'srot'}: page par text nahi mila`)
          else await payload.update({ collection: 'news-items' as any, id: it.id, data: { body: text.slice(0, 9000), imageUrl: image } as any, depth: 0, overrideAccess: true })
        } else fetchWhy.push(`${src.name || 'srot'}: robots.txt mana karta hai`)
      } catch (err: any) {
        fetchWhy.push(`${src.name || 'srot'}: ${err?.name === 'TimeoutError' ? 'site ne samay par jawab nahi diya' : String(err?.message || err).slice(0, 80)}`)
      }
    }
    if (!text) text = it.summary || ''
    out.push({ name: src.name || 'स्रोत', credit: src.creditLine || src.name || '', title: it.title, link: it.link, text, image: src.rights === 'open' ? image : undefined })
  }
  return out
}

async function trendTerms(payload: Payload) {
  const src = await payload.find({ collection: 'news-sources' as any, where: { kind: { equals: 'trends' } }, limit: 5, depth: 0, overrideAccess: true, select: { id: true } as any })
  if (!src.docs.length) return []
  const res = await payload.find({
    collection: 'news-items' as any,
    where: { and: [{ source: { in: src.docs.map((d: any) => d.id) } }, { createdAt: { greater_than: new Date(Date.now() - 24 * 3600_000).toISOString() } }] },
    sort: '-createdAt',
    limit: 30,
    depth: 0,
    overrideAccess: true,
    select: { title: true } as any,
  })
  return [...new Set(res.docs.map((d: any) => String(d.title)))]
}

const HEADLINE_RULES = `HEADLINE MODE — STRICT:
- Write a SHORT report (120-180 words, 3-4 short paragraphs) using ONLY facts stated in the headlines above; prefer facts that two or more outlets agree on.
- Start the first paragraph with attribution such as "मीडिया रिपोर्टों के मुताबिक" and do not claim anything as officially confirmed.
- No quotes, no scores, numbers, names or details that are not written in the headlines. Do not guess background or reactions.
- If headlines disagree on a fact, leave that fact out.`

/** "amarujala.com" for www.amarujala.com links — one outlet, however many feeds. */
const baseHost = (link?: string) => {
  try {
    return new URL(String(link)).hostname.split('.').slice(-2).join('.')
  } catch {
    return ''
  }
}

const list = (v: any, n: number) => (Array.isArray(v) ? v.map((x) => String(x ?? '').trim()).filter(Boolean).slice(0, n) : [])
const str = (v: any, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

/** A canned draft for CI (NEWSDESK_MOCK=1) built from the source text — never used in production. */
const mockDraft = (title: string, srcText: string) =>
  JSON.stringify({
    headline: title.slice(0, 64),
    excerpt: srcText.slice(0, 200),
    body: [srcText.slice(0, 300) || title, 'यह परीक्षण ड्राफ्ट है। 2026 में 999 लोग।'],
    highlights: ['पहला बिंदु', 'दूसरा बिंदु', 'तीसरा बिंदु'],
    location: 'रायपुर',
    category: 'india',
    seo_title: title.slice(0, 58),
    meta_description: `${title} — पूरी खबर, ताज़ा अपडेट और आधिकारिक जानकारी टुकूर टुकुर पर पढ़ें।`.slice(0, 160),
    focus_keyword: title.split(/\s+/).slice(0, 3).join(' '),
    keywords: ['टेस्ट', 'test keyword'],
    slug_en: 'test-draft-story',
    tags: ['टेस्ट टैग', 'रायपुर'],
    social: { whatsapp: '📰 टेस्ट', x: 'टेस्ट #News' },
    sensitive: false,
    image_prompts: [
      { kind: 'symbolic', prompt: 'Symbolic editorial illustration of a government building at sunrise, 16:9', alt: 'प्रतीकात्मक चित्र', caption: 'सरकारी भवन (प्रतीकात्मक चित्र — AI से बना)' },
      { kind: 'infographic', prompt: 'Clean infographic with three icons, 16:9', alt: 'इन्फोग्राफिक', caption: 'मुख्य बातें (प्रतीकात्मक चित्र — AI से बना)' },
      { kind: 'scene', prompt: 'Wide shot of a city street in central India, no people faces, 16:9', alt: 'शहर', caption: 'शहर (प्रतीकात्मक चित्र — AI से बना)' },
    ],
  })

export async function draftStory(payload: Payload, storyId: number | string, opts: { userId?: number | string; strong?: boolean; auto?: boolean; fromHeadlines?: boolean } = {}) {
  const s = await getSettings(payload)
  const story: Any = await payload.findByID({ collection: 'news-stories' as any, id: storyId, depth: 0, overrideAccess: true })
  const items = (
    await payload.find({ collection: 'news-items' as any, where: { story: { equals: storyId } }, sort: '-publishedAt', limit: 30, depth: 1, overrideAccess: true })
  ).docs as Any[]
  const official = items.filter((it) => OFFICIAL.has(it.rights))
  // Without an official source: a SHORT report from the HEADLINES of at least two different
  // outlets (facts only, attributed to media reports) — never from their article text.
  const headlineMode = !official.length
  let outlets: string[] = []
  if (headlineMode) {
    outlets = [...new Set(items.map((it) => baseHost(it.link)).filter(Boolean))]
    if (!opts.fromHeadlines || outlets.length < 2)
      throw new Error(
        outlets.length < 2
          ? 'Is khabar ko abhi sirf ek akhbaar ne chhapa hai — AI se nahi likhwa sakte. Doosre akhbaar mein aane tak ruken, adhikarik link jodein, ya reporter se likhwaayein.'
          : 'Is khabar ka koi adhikarik srot nahi — "📰 Headlines se chhoti khabar" chunein ya adhikarik link jodein.',
      )
  }
  const block = await budgetCheck(payload, s)
  if (block) throw new Error(block)

  const srcs = headlineMode
    ? items.slice(0, 12).map((it) => ({ name: (it.source as Any)?.name || baseHost(it.link), credit: '', title: it.title, link: it.link, text: it.title, image: undefined as string | undefined }))
    : await sourceTexts(payload, official)
  const sourceBlock = headlineMode
    ? `HEADLINES FROM ${outlets.length} DIFFERENT NEWS OUTLETS (you have NOT read their articles):\n${srcs.map((x) => `- ${x.name}: ${x.title}`).join('\n')}`
    : srcs.map((x, i) => `[SOURCE ${i + 1}: ${x.name} — ${x.title}]\n${x.text.slice(0, 4500)}`).join('\n\n').slice(0, 12000)
  const usable = headlineMode ? 999 : srcs.reduce((n, x) => n + (x.text && x.text.trim() !== x.title.trim() ? x.text.trim().length : 0), 0)
  if (usable < 150)
    throw new Error(
      `Srot ka poora text nahi mil saka${fetchWhy.length ? ` (${fetchWhy.join('; ')})` : ''}. Srot ki khabar ke neeche "📋 text chipkaayein" se press release ka text daalein, phir draft banayein.`,
    )
  const cats = (await payload.find({ collection: 'categories', limit: 100, depth: 0, overrideAccess: true, select: { slug: true, name: true } as any })).docs as Any[]
  const trends = await trendTerms(payload)

  const user = `CATEGORIES: ${catList(cats)}
${trends.length ? `WHAT PEOPLE IN INDIA ARE SEARCHING NOW (Google Trends; use a phrase only if it truly fits this story): ${trends.join(' | ')}\n` : ''}${story.trendHits ? `THIS STORY MATCHES THE TREND: ${story.trendHits}\n` : ''}
SOURCES:
${sourceBlock}
${headlineMode ? HEADLINE_RULES : ''}
${draftSchema(headlineMode ? 150 : s.wordTarget)}`

  const r = await generate(payload, s, {
    task: 'draft',
    system: STYLE,
    user,
    maxTokens: 4096,
    strong: opts.strong,
    storyId,
    userId: opts.userId,
    mock: () => mockDraft(story.title, srcs[0]?.text || ''),
  })
  const j = parseJson(r.text)
  if (!j || !str(j.headline) || !Array.isArray(j.body)) throw new Error(`AI ka jawab samajh nahi aaya (${r.model}). Dobara koshish karein.`)

  const body = list(j.body, 12).join('\n\n')
  const headline = str(j.headline, 160)
  const allSource = srcs.map((x) => `${x.title}\n${x.text}`).join('\n')
  const unmatched = unmatchedNumbers(`${headline}\n${body}\n${list(j.highlights, 5).join('\n')}`, allSource)
  const risk = sensitivity(`${headline} ${body}`)
  const catDoc = cats.find((c) => c.slug === str(j.category, 60))
  const img = srcs.find((x) => x.image)

  const data: Any = {
    headline,
    excerpt: str(j.excerpt, 300),
    body,
    highlights: list(j.highlights, 5).join('\n'),
    location: str(j.location, 60),
    tags: list(j.tags, 6).join(', '),
    seoTitle: str(j.seo_title, 70),
    metaDescription: str(j.meta_description, 170),
    focusKeyword: str(j.focus_keyword, 80),
    keywords: list(j.keywords, 8).join(', '),
    slugEn: str(j.slug_en, 90),
    socialWhatsapp: str(j?.social?.whatsapp, 500),
    socialX: str(j?.social?.x, 300),
    unmatched: unmatched.join(', '),
    imagePrompts: (Array.isArray(j.image_prompts) ? j.image_prompts : []).slice(0, 4).map((p: Any) => ({
      kind: str(p?.kind, 30),
      prompt: str(p?.prompt, 1500),
      alt: str(p?.alt, 200),
      caption: str(p?.caption, 200),
    })),
    model: `${r.provider}: ${r.model}${headlineMode ? ` · ${outlets.length} akhbaaron ki headline se — chhapne se pehle pushti karein` : ''}`,
    draftedAt: new Date().toISOString(),
    costUsd: Math.round(((story.costUsd || 0) + r.costUsd) * 1e6) / 1e6,
  }
  if (catDoc) data.category = catDoc.id
  if (['new', 'assigned'].includes(story.status)) data.status = 'drafted'
  if ((j.sensitive === true || risk.sensitive) && !story.sensitive) {
    data.sensitive = true
    data.sensitiveReasons = [story.sensitiveReasons, str(j.sensitive_reason, 200), ...risk.reasons].filter(Boolean).join(' | ')
  }
  if (img?.image && !story.officialImageUrl) {
    data.officialImageUrl = img.image
    data.officialImageCredit = img.credit
  }
  return payload.update({ collection: 'news-stories' as any, id: storyId, data, depth: 1, overrideAccess: true })
}

/** For newspaper-only tips: what to verify, whom to call — from headlines only (no article text). */
export async function reporterBrief(payload: Payload, storyId: number | string, userId?: number | string) {
  const s = await getSettings(payload)
  const block = await budgetCheck(payload, s)
  if (block) throw new Error(block)
  const items = (await payload.find({ collection: 'news-items' as any, where: { story: { equals: storyId } }, limit: 20, depth: 1, overrideAccess: true })).docs as Any[]
  const heads = items.map((it) => `- ${(it.source as Any)?.name || ''}: ${it.title}`).join('\n')
  const r = await generate(payload, s, {
    task: 'brief',
    system: `You help the editor of a Hindi news website in Chhattisgarh plan original reporting. You only see HEADLINES from other newspapers; you have not read their articles. Do not state anything as fact.`,
    user: `HEADLINES:\n${heads}\n\nReply with ONE JSON object: {"brief": "Hindi, 2-3 lines: what these headlines claim (as claims)", "verify": ["3-5 Hindi questions the reporter must confirm"], "contacts": ["3-5 Hindi: which official office / department / person-role to call or which official website to check"], "angle": "Hindi, 1 line: a local Chhattisgarh angle if any"}`,
    maxTokens: 900,
    storyId,
    userId,
    mock: () => JSON.stringify({ brief: 'टेस्ट ब्रीफ', verify: ['क्या यह सही है?'], contacts: ['जिला कलेक्टर कार्यालय'], angle: 'स्थानीय असर' }),
  })
  const j = parseJson(r.text) || {}
  const text = [
    str(j.brief, 600) && `दावा: ${str(j.brief, 600)}`,
    list(j.verify, 6).length && `पुष्टि करें:\n${list(j.verify, 6).map((x) => `• ${x}`).join('\n')}`,
    list(j.contacts, 6).length && `किससे पूछें:\n${list(j.contacts, 6).map((x) => `• ${x}`).join('\n')}`,
    str(j.angle, 300) && `स्थानीय एंगल: ${str(j.angle, 300)}`,
  ]
    .filter(Boolean)
    .join('\n\n')
  return payload.update({ collection: 'news-stories' as any, id: storyId, data: { brief: text || r.text.slice(0, 1500) } as any, depth: 1, overrideAccess: true })
}

/** Optional: draft the best new suggestions automatically (settings → "kitne top sujhav"). */
export async function autoDrafts(payload: Payload) {
  const s = await getSettings(payload)
  if (!s.enabled || s.autoDraftTop <= 0) return 0
  const done = await payload.count({
    collection: 'ai-usage' as any,
    where: { and: [{ task: { equals: 'draft' } }, { ok: { equals: true } }, { user: { exists: false } }, { createdAt: { greater_than_equal: istDayStartIso() } }] },
    overrideAccess: true,
  })
  if (done.totalDocs >= s.autoDraftTop) return 0
  const next = await payload.find({
    collection: 'news-stories' as any,
    where: {
      and: [
        { status: { equals: 'new' } },
        { officialCount: { greater_than: 0 } },
        { sensitive: { not_equals: true } },
        { headline: { exists: false } },
        { score: { greater_than: -50 } },
        { lastSeenAt: { greater_than: new Date(Date.now() - 12 * 3600_000).toISOString() } },
      ],
    },
    sort: '-score',
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const st: any = next.docs[0]
  if (!st) return 0
  try {
    await draftStory(payload, st.id, { auto: true })
    return 1
  } catch (err) {
    // don't retry the same card every minute
    await payload.update({ collection: 'news-stories' as any, id: st.id, data: { model: `auto-draft nahi bana: ${String((err as any)?.message || err).slice(0, 180)}`, score: (st.score || 0) - 100 } as any, depth: 0, overrideAccess: true })
    return 0
  }
}
