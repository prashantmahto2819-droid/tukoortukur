/** Read at request time (Workers fill process.env per request, not at import). */
export const siteUrl = () => (process.env.SITE_URL || 'http://localhost:3000').replace(/\/$/, '')

export const absUrl = (path = '/') =>
  path.startsWith('http') ? path : `${siteUrl()}${path.startsWith('/') ? '' : '/'}${path}`

/** Media relation may be an id (unpopulated) or an object. */
export const mediaOf = (m: any): { url: string; alt: string; width?: number; height?: number; credit?: string } | null => {
  if (!m || typeof m !== 'object' || !m.url) return null
  return { url: m.url, alt: m.alt || '', width: m.width, height: m.height, credit: m.credit }
}

export const catOf = (c: any): { name: string; nameEn?: string; slug: string; color?: string; icon?: string } | null =>
  c && typeof c === 'object' && c.slug ? c : null

export const articlePath = (a: any) => `/${catOf(a.category)?.slug || 'news'}/${a.slug}`

const IST = 'Asia/Kolkata'

export const formatDate = (iso?: string | null) => {
  if (!iso) return ''
  return new Intl.DateTimeFormat('hi-IN', {
    timeZone: IST,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso))
}

export const formatTime = (iso?: string | null) =>
  iso ? new Intl.DateTimeFormat('hi-IN', { timeZone: IST, hour: 'numeric', minute: '2-digit' }).format(new Date(iso)) : ''

export const timeAgo = (iso?: string | null) => {
  if (!iso) return ''
  const diff = (Date.now() - new Date(iso).getTime()) / 1000
  if (diff < 60) return 'अभी'
  if (diff < 3600) return `${Math.floor(diff / 60)} मिनट पहले`
  if (diff < 86400) return `${Math.floor(diff / 3600)} घंटे पहले`
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} दिन पहले`
  return formatDate(iso).split(',')[0]
}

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
