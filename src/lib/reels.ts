import type { ReelItem } from '@/components/client/ReelsFeed'
import { articlePath, mediaOf, youtubeId } from './utils'

/** Normalise a Reel doc into what the client player needs. Returns null if the video is missing. */
export const toReelItem = (r: any, lang: 'hi' | 'en' = 'hi'): ReelItem | null => {
  const poster = mediaOf(r.poster)?.url
  let src = ''
  if (r.source === 'youtube') src = youtubeId(r.youtubeUrl) || ''
  else if (r.source === 'upload') src = mediaOf(r.video)?.url || ''
  else if (r.source === 'stream') src = (r.streamId || '').trim()
  if (!src) return null
  const art = r.relatedArticle && typeof r.relatedArticle === 'object' ? r.relatedArticle : null
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    caption: r.caption || undefined,
    kind: r.source,
    src,
    poster: poster || (r.source === 'youtube' ? `https://i.ytimg.com/vi/${src}/oardefault.jpg` : undefined),
    articleHref: art?.slug ? articlePath(art, lang) : undefined,
  }
}
