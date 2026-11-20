/** Read at request time (Workers fill process.env per request, not at import). */
export const siteUrl = () => (process.env.SITE_URL || 'http://localhost:3000').replace(/\/$/, '')

export const absUrl = (path = '/') =>
  path.startsWith('http') ? path : `${siteUrl()}${path.startsWith('/') ? '' : '/'}${path}`

/** Media relation may be an id (unpopulated) or an object. */
export const mediaOf = (m: any): { url: string; alt: string; width?: number; height?: number; credit?: string } | null => {
  if (!m || typeof m !== 'object' || !m.url) return null
  return { url: m.url, alt: m.alt || '', width: m.width, height: m.height, credit: m.credit }
}

/** URL of a resized copy (served by /img/<w>/<file>); external/unknown images are returned as-is. */
export const imgSrc = (m: any, width: number): string | undefined => {
  const img = mediaOf(m)
  if (!img) return undefined
  const file = m?.filename
  if (!file || /\.(gif|svg)$/i.test(file)) return img.url
  if (img.width && img.width <= width) return img.url
  return `/img/${width}/${encodeURIComponent(file)}`
}

/** srcset for responsive <img>: browser picks the smallest file that looks sharp. */
export const imgSrcSet = (m: any, widths: number[] = [320, 480, 800, 1200]) => {
  const img = mediaOf(m)
  if (!img || !m?.filename || /\.(gif|svg)$/i.test(m.filename)) return undefined
  const max = img.width || 1600
  const list = widths.filter((w) => w < max).map((w) => `/img/${w}/${encodeURIComponent(m.filename)} ${w}w`)
  list.push(`${img.url} ${max}w`)
  return list.join(', ')
}

export const catOf = (c: any): { name: string; nameEn?: string; slug: string; color?: string; icon?: string } | null =>
  c && typeof c === 'object' && c.slug ? c : null

/** Article URL. Pass "en" for the English edition (/en/...). */
export const articlePath = (a: any, lang: 'hi' | 'en' = 'hi') =>
  `${lang === 'en' ? '/en' : ''}/${catOf(a.category)?.slug || 'news'}/${a.slug}`

export const youtubeId = (url?: string | null) => {
  if (!url) return null
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:shorts\/|watch\?v=|embed\/|live\/))([\w-]{11})/)
  return m ? m[1] : null
}

/** Turn a social URL into an iframe src we can embed safely. */
export const embedSrc = (url: string): { src: string; ratio: string } | null => {
  const yt = youtubeId(url)
  if (yt) return { src: `https://www.youtube-nocookie.com/embed/${yt}`, ratio: url.includes('/shorts/') ? '9 / 16' : '16 / 9' }
  const insta = url.match(/instagram\.com\/(p|reel|tv)\/([\w-]+)/)
  if (insta) return { src: `https://www.instagram.com/${insta[1]}/${insta[2]}/embed`, ratio: '4 / 5' }
  const x = url.match(/(?:twitter|x)\.com\/\w+\/status\/(\d+)/)
  if (x) return { src: `https://platform.twitter.com/embed/Tweet.html?id=${x[1]}`, ratio: '4 / 5' }
  if (/facebook\.com/.test(url))
    return { src: `https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(url)}&show_text=true`, ratio: '4 / 5' }
  return null
}

export const truncate = (s: string | undefined | null, n: number) => (!s ? '' : s.length > n ? `${s.slice(0, n - 1)}…` : s)

export const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')

/** Robots meta for every indexable page: lets Google show large image previews (needed for Discover). */
export const ROBOTS_FULL = { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 } as const
