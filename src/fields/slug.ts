import type { Field, FieldHook } from 'payload'

/** URL paths used by the site itself — a category or page cannot take these slugs. */
export const RESERVED_SLUGS = [
  'admin', 'api', 'preview', 'columns', 'opinion-columns', 'team', 'write-for-us', 'slider-preview', 'subscribe', 'unsubscribe', 'grievance', 'advertise', 'img', 'en', 'reels', 'web-stories', 'live', 'search', 'author', 'tag', 'trending',
  'latest', 'feed.xml', 'sitemap.xml', 'news-sitemap.xml', 'robots.txt', 'ads.txt',
  'manifest.webmanifest', 'favicon.ico', '_next',
]

// ---- Hindi (Devanagari) → Roman letters, so Hindi headlines get readable URLs ----
const CONS: Record<string, string> = {
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n',
  ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n',
  प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v', श: 'sh',
  ष: 'sh', स: 's', ह: 'h', क़: 'q', ख़: 'kh', ग़: 'g', ज़: 'z', ड़: 'r', ढ़: 'rh', फ़: 'f', य़: 'y',
}
const NUKTA: Record<string, string> = { क: 'q', ख: 'kh', ग: 'g', ज: 'z', ड: 'r', ढ: 'rh', फ: 'f' }
const VOWELS: Record<string, string> = { अ: 'a', आ: 'a', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ऋ: 'ri', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au', ऑ: 'o', ऍ: 'e' }
const MATRA: Record<string, string> = { 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e' }
const SIGNS: Record<string, string> = { 'ं': 'n', 'ँ': 'n', 'ः': 'h' }
const isDeva = (ch?: string) => !!ch && /[\u0900-\u097F]/.test(ch)

export const transliterate = (input: string): string => {
  const s = input.normalize('NFC')
  let out = ''
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (CONS[ch] !== undefined) {
      let base = CONS[ch]
      let j = i + 1
      if (s[j] === '\u093C') {
        base = NUKTA[ch] || base
        j++
      }
      out += base
      const next = s[j]
      if (next === '\u094D') {
        i = j // halant: no vowel
      } else if (MATRA[next] !== undefined) {
        out += MATRA[next]
        i = j
      } else {
        // inherent "a", dropped at the end of a word (भारत → bharat)
        if (isDeva(next) && !/[\u0964\u0965]/.test(next)) out += 'a'
        i = j - 1
      }
      continue
    }
    if (VOWELS[ch] !== undefined) out += VOWELS[ch]
    else if (SIGNS[ch] !== undefined) out += SIGNS[ch]
    else if (ch >= '\u0966' && ch <= '\u096F') out += String(ch.charCodeAt(0) - 0x0966)
    else if (isDeva(ch)) continue // other marks
    else out += ch
  }
  return out
}

export const slugify = (value: string): string =>
  transliterate(value.toString())
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/[\s-]+/g, '-')
    .slice(0, 80)
    .replace(/-+$/g, '')

const formatSlug =
  (fallbackField: string): FieldHook =>
  async ({ value, data, originalDoc, req, collection }) => {
    if (typeof value === 'string' && value.trim()) return slugify(value) || value
    if (originalDoc?.slug) return originalDoc.slug
    const source = data?.[fallbackField]
    let slug = typeof source === 'string' ? slugify(source) : ''
    if (!slug) return `news-${Date.now().toString(36)}`
    // Two stories with the same headline → add -2, -3 … so the URL stays unique
    if (collection?.slug && req?.payload) {
      try {
        const base = slug
        for (let n = 2; n < 20; n++) {
          const found = await req.payload.find({
            collection: collection.slug as any,
            where: { slug: { equals: slug } },
            limit: 1,
            depth: 0,
            req,
            draft: true,
          } as any)
          const other = found.docs[0] as any
          if (!other || String(other.id) === String(originalDoc?.id ?? data?.id ?? '')) break
          slug = `${base}-${n}`
        }
      } catch {
        /* keep the plain slug */
      }
    }
    return slug
  }

export const slugField = (fallbackField = 'title', opts: { reserved?: boolean } = {}): Field => ({
  name: 'slug',
  type: 'text',
  index: true,
  unique: true,
  label: 'URL Slug (English)',
  admin: {
    position: 'sidebar',
    description:
      'English mein chhota URL, jaise "india-wins-world-cup". Khali chhodenge to title se ban jaayega.',
  },
  hooks: { beforeValidate: [formatSlug(fallbackField)] },
  validate: (value: unknown) => {
    if (opts.reserved && typeof value === 'string' && RESERVED_SLUGS.includes(value)) {
      return `"${value}" site ka reserved URL hai, koi aur slug chunein.`
    }
    return true
  },
})
