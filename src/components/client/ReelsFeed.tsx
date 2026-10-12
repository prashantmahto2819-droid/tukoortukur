'use client'
import { useEffect, useRef, useState } from 'react'
import { PlayIcon } from '../Icons'

export type ReelItem = {
  id: number | string
  slug: string
  title: string
  caption?: string
  kind: 'youtube' | 'upload' | 'stream'
  src: string // youtube id | mp4 url | stream id
  poster?: string
  articleHref?: string
}

/** Instagram-style vertical swipe. Only the reel on screen loads its player (saves data + speed). */
type Labels = { empty: string; play: string; readFull: string }

export function ReelsFeed({
  reels,
  startSlug,
  basePath = '/reels',
  labels,
}: {
  reels: ReelItem[]
  startSlug?: string
  basePath?: string
  labels: Labels
}) {
  const feed = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const [playing, setPlaying] = useState<number | null>(null)

  useEffect(() => {
    const el = feed.current
    if (!el) return
    const start = startSlug ? reels.findIndex((r) => r.slug === startSlug) : 0
    if (start > 0) el.children[start]?.scrollIntoView({ behavior: 'instant' as ScrollBehavior })
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            const i = Number((e.target as HTMLElement).dataset.i)
            setActive(i)
            const r = reels[i]
            if (r) {
              history.replaceState(null, '', `${basePath}/${r.slug}`)
              try {
                const k = `v:reels:${r.id}`
                if (!sessionStorage.getItem(k)) {
                  sessionStorage.setItem(k, '1')
                  fetch(`/api/reels/${r.id}/view`, { method: 'POST', keepalive: true }).catch(() => {})
                }
              } catch {}
            }
          }
        })
      },
      { root: el, threshold: 0.6 },
    )
    Array.from(el.children).forEach((c) => io.observe(c))
    return () => io.disconnect()
  }, [reels, startSlug, basePath])

  // autoplay the visible reel once the user has tapped play on any reel
  useEffect(() => {
    if (playing !== null && playing !== active) setPlaying(active)
  }, [active, playing])

  if (!reels.length) return <p className="empty wrap">{labels.empty}</p>

  return (
    <div className="reels-feed" ref={feed}>
      {reels.map((r, i) => {
        const near = Math.abs(i - active) <= 1
        const isPlaying = playing === i
        return (
          <article className="reel" key={r.id} data-i={i} aria-label={r.title}>
            <div className="reel-frame">
              {isPlaying && near ? (
                r.kind === 'youtube' ? (
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${r.src}?autoplay=1&playsinline=1&loop=1&playlist=${r.src}&rel=0`}
                    title={r.title}
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                  />
                ) : r.kind === 'stream' ? (
                  <iframe
                    src={`https://iframe.videodelivery.net/${r.src}?autoplay=true&loop=true`}
                    title={r.title}
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <video src={r.src} poster={r.poster} autoPlay loop playsInline controls />
                )
              ) : (
                <button type="button" className="reel-poster" onClick={() => setPlaying(i)} aria-label={`${labels.play}: ${r.title}`}>
                  {r.poster && near && <img src={r.poster} alt="" />}
                  <span className="play" aria-hidden="true">
                    <PlayIcon />
                  </span>
                </button>
              )}
              <div className="reel-info">
                <h2>{r.title}</h2>
                {r.caption && <p>{r.caption}</p>}
                {r.articleHref && (
                  <a className="btn btn-sm" href={r.articleHref}>
                    {labels.readFull}
                  </a>
                )}
              </div>
            </div>
          </article>
        )
      })}
    </div>
  )
}
