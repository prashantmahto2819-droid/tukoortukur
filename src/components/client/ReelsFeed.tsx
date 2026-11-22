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
  const [open, setOpen] = useState(false) // caption shown in full

  // The feed fills exactly what is left between the site header and the phone's bottom bar,
  // so the caption is never hidden under that bar. The breaking ticker gives its room to the video here.
  useEffect(() => {
    const el = feed.current
    if (!el) return
    document.body.classList.add('on-reels')
    const fit = () => {
      const top = el.getBoundingClientRect().top + window.scrollY
      const bar = document.querySelector<HTMLElement>('.bottom-nav')
      const barH = bar && getComputedStyle(bar).display !== 'none' ? bar.offsetHeight : 0
      el.style.setProperty('--reel-h', `${Math.max(360, window.innerHeight - top - barH)}px`)
    }
    fit()
    const t = setTimeout(fit, 400) // after fonts / header settle
    window.addEventListener('resize', fit)
    window.addEventListener('orientationchange', fit)
    return () => {
      clearTimeout(t)
      window.removeEventListener('resize', fit)
      window.removeEventListener('orientationchange', fit)
      document.body.classList.remove('on-reels')
    }
  }, [reels.length])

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
            {r.poster && near && <div className="reel-bg" style={{ backgroundImage: `url("${r.poster}")` }} aria-hidden="true" />}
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
              <div className={`reel-info${open ? ' open' : ''}${isPlaying && near && r.kind === 'upload' ? ' over-controls' : ''}`}>
                <h2 onClick={() => setOpen((v) => !v)}>{r.title}</h2>
                {r.caption && <p onClick={() => setOpen((v) => !v)}>{r.caption}</p>}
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
