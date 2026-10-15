import type { Field, FieldHook } from 'payload'

/** URL paths used by the site itself — a category or page cannot take these slugs. */
export const RESERVED_SLUGS = [
  'admin', 'api', 'preview', 'columns', 'opinion-columns', 'team', 'write-for-us', 'slider-preview', 'grievance', 'advertise', 'img', 'en', 'reels', 'web-stories', 'live', 'search', 'author', 'tag', 'trending',
  'latest', 'feed.xml', 'sitemap.xml', 'news-sitemap.xml', 'robots.txt', 'ads.txt',
  'manifest.webmanifest', 'favicon.ico', '_next',
]

export const slugify = (value: string): string =>
  value
    .toString()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ') // Hindi letters are dropped: write an English slug for best SEO
    .trim()
    .replace(/[\s-]+/g, '-')
    .slice(0, 90)
    .replace(/-+$/g, '')

const formatSlug =
  (fallbackField: string): FieldHook =>
  ({ value, data, originalDoc }) => {
    if (typeof value === 'string' && value.trim()) return slugify(value) || value
    if (originalDoc?.slug) return originalDoc.slug
    const source = data?.[fallbackField]
    const fromTitle = typeof source === 'string' ? slugify(source) : ''
    // Hindi-only title → short unique slug, editor can rename it later
    return fromTitle || `news-${Date.now().toString(36)}`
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
