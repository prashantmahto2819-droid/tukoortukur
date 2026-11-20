'use client'
import { useRef, useState } from 'react'

type Photo = { src: string; srcSet?: string; alt: string; caption?: string }

/** 📸 Photo gallery under a story: swipe sideways (or use the arrows); the counter shows where you are. */
export function Gallery({ photos, title }: { photos: Photo[]; title: string }) {
  const track = useRef<HTMLDivElement>(null)
  const [i, setI] = useState(0)
  const go = (n: number) => {
    const el = track.current
    if (!el) return
    const next = Math.max(0, Math.min(photos.length - 1, n))
    el.scrollTo({ left: el.clientWidth * next, behavior: 'smooth' })
  }
  const onScroll = () => {
    const el = track.current
    if (el) setI(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)))
  }
  return (
    <section className="gallery" aria-label={title}>
      <div className="gal-head">
        <h2>📸 {title}</h2>
        <span>
          {i + 1} / {photos.length}
        </span>
      </div>
      <div className="gal-wrap">
        <div className="gal-track" ref={track} onScroll={onScroll} tabIndex={0}>
          {photos.map((p, n) => (
            <figure key={p.src + n}>
              <img src={p.src} srcSet={p.srcSet} sizes="(max-width: 860px) 100vw, 820px" alt={p.alt} loading="lazy" decoding="async" />
              {p.caption && <figcaption>{p.caption}</figcaption>}
            </figure>
          ))}
        </div>
        {i > 0 && (
          <button type="button" className="gal-btn prev" onClick={() => go(i - 1)} aria-label="Previous photo">
            ‹
          </button>
        )}
        {i < photos.length - 1 && (
          <button type="button" className="gal-btn next" onClick={() => go(i + 1)} aria-label="Next photo">
            ›
          </button>
        )}
      </div>
    </section>
  )
}
