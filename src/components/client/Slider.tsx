'use client'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import type { SliderData } from '@/lib/sliderTypes'

/**
 * Animated slider (no library = small & fast).
 * Effects: slide, fade, Ken Burns, 3D cards. Autoplay with progress bar, swipe, keyboard,
 * arrows, dots, thumbnails, counter, pause/play. Stops when off-screen or tab hidden, respects
 * "reduce motion", and loads only the photos near the current slide (saves mobile data).
 */
export function Slider({ data, priority = false }: { data: SliderData; priority?: boolean }) {
  const slides = data.slides
  const n = slides.length
  const [raw, setI] = useState(0)
  const i = n ? Math.min(raw, n - 1) : 0
  const [hover, setHover] = useState(false)
  const [userPaused, setUserPaused] = useState(false)
  const [inView, setInView] = useState(true)
  const [tabOn, setTabOn] = useState(true)
  const [reduced, setReduced] = useState(false)
  const [seen, setSeen] = useState<Set<number>>(() => new Set([0]))
  const root = useRef<HTMLElement>(null)
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null)

  const go = useCallback(
    (k: number) => {
      if (!n) return
      setI(data.loop ? ((k % n) + n) % n : Math.max(0, Math.min(n - 1, k)))
    },
    [n, data.loop],
  )

  useEffect(() => {
    setSeen((s) => (s.has(i) ? s : new Set(s).add(i)))
  }, [i])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const onTab = () => setTabOn(!document.hidden)
    document.addEventListener('visibilitychange', onTab)
    const el = root.current
    let io: IntersectionObserver | undefined
    if (el && 'IntersectionObserver' in window) {
      io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.3 })
      io.observe(el)
    }
    return () => {
      document.removeEventListener('visibilitychange', onTab)
      io?.disconnect()
    }
  }, [])

  const running = data.autoplay && n > 1 && !userPaused && !(data.pauseOnHover && hover) && inView && tabOn && !reduced

  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => go(i + 1 >= n ? 0 : i + 1), data.interval * 1000)
    return () => clearTimeout(t)
  }, [running, i, n, data.interval, go])

  if (!n) return null

  const near = (k: number) => {
    const d = Math.abs(k - i)
    return seen.has(k) || d <= 1 || (data.loop && d === n - 1)
  }
  // shortest signed distance (for the 3D cards effect with loop)
  const offset = (k: number) => {
    let o = k - i
    if (data.loop && n > 2) {
      if (o > n / 2) o -= n
      if (o < -n / 2) o += n
    }
    return o
  }

  const cardStyle = (k: number): CSSProperties | undefined => {
    if (data.effect !== 'cards') return undefined
    const o = offset(k)
    const a = Math.min(Math.abs(o), 2)
    return {
      transform: `translateX(${o * 58}%) scale(${1 - a * 0.16}) rotateY(${o * -16}deg)`,
      opacity: Math.abs(o) > 2 ? 0 : 1 - a * 0.3,
      zIndex: 10 - Math.abs(o),
      pointerEvents: o === 0 ? 'auto' : 'none',
    }
  }

  const onDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, moved: false }
  }
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(e.clientY - d.y)) {
      d.moved = true
      go(dx < 0 ? i + 1 : i - 1)
    }
  }
  const onClickCapture = (e: React.MouseEvent) => {
    if (drag.current?.moved) {
      e.preventDefault()
      e.stopPropagation()
    }
    drag.current = null
  }

  const hero = data.aspect === 'hero'
  const style = {
    '--tts-speed': `${data.speed}ms`,
    '--tts-int': `${data.interval}s`,
    '--tts-ar': hero ? 'auto' : data.aspect,
    '--tts-mar': data.mAspect,
    '--tts-accent': data.accent,
  } as CSSProperties

  const cls = [
    'tts',
    `tts--${data.effect}`,
    `tts--pos-${data.textPos}`,
    `tts--ov-${data.overlay}`,
    `tts--anim-${data.textAnim}`,
    data.rounded ? 'tts--round' : '',
    hero ? 'tts--hero' : '',
  ].join(' ')

  const renderSlide = (s: (typeof slides)[number], k: number) => {
    const active = k === i
    const load = near(k)
    const first = k === 0 && priority
    return (
      <div
        key={s.id}
        className={`tts-slide${active ? ' is-active' : ''}`}
        style={cardStyle(k)}
        role="group"
        aria-roledescription="slide"
        aria-label={`${k + 1} / ${n}`}
        aria-hidden={!active}
      >
        <div className="tts-media">
          {s.video && active ? (
            <video src={s.video} poster={s.img?.src} muted loop playsInline autoPlay preload="metadata" />
          ) : (
            load &&
            s.img && (
              <picture>
                {s.mImg && <source media="(max-width: 640px)" srcSet={s.mImg.src} />}
                <img
                  src={s.img.src}
                  srcSet={s.img.srcSet}
                  sizes="(min-width: 1200px) 1200px, 100vw"
                  alt={s.img.alt}
                  width={s.img.w}
                  height={s.img.h}
                  loading={first ? 'eager' : 'lazy'}
                  fetchPriority={first ? 'high' : undefined}
                  decoding="async"
                  draggable={false}
                />
              </picture>
            )
          )}
        </div>
        <div className="tts-ov" aria-hidden="true" />
        {s.href && (
          <a className="tts-link" href={s.href} tabIndex={active ? 0 : -1} aria-label={s.title || `Slide ${k + 1}`} />
        )}
        {(s.badge || s.title || s.text || s.buttons.length > 0) && (
          <div className="tts-cap">
            {s.badge && <span className="tts-badge">{s.badge}</span>}
            {s.title && <h2 className="tts-title">{s.title}</h2>}
            {s.text && <p className="tts-text">{s.text}</p>}
            {s.buttons.length > 0 && (
              <div className="tts-btns">
                {s.buttons.map((b) => (
                  <a key={b.label + b.href} href={b.href} className={b.alt ? 'tts-btn alt' : 'tts-btn'} tabIndex={active ? 0 : -1}>
                    {b.label}
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    )
  }

  return (
    <section
      ref={root}
      className={cls}
      style={style}
      aria-roledescription="carousel"
      aria-label={data.name}
      tabIndex={0}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(i + 1)
        if (e.key === 'ArrowLeft') go(i - 1)
      }}
    >
      <div className="tts-view" onPointerDown={onDown} onPointerUp={onUp} onClickCapture={onClickCapture}>
        {data.effect === 'slide' ? (
          <div className="tts-track" style={{ transform: `translate3d(-${i * 100}%, 0, 0)` }}>
            {slides.map(renderSlide)}
          </div>
        ) : (
          slides.map(renderSlide)
        )}

        {n > 1 && data.arrows && (
          <>
            <button type="button" className="tts-arrow prev" onClick={() => go(i - 1)} aria-label="Previous slide" disabled={!data.loop && i === 0}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            </button>
            <button type="button" className="tts-arrow next" onClick={() => go(i + 1)} aria-label="Next slide" disabled={!data.loop && i === n - 1}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
            </button>
          </>
        )}

        {n > 1 && (data.counter || data.autoplay) && (
          <div className="tts-top">
            {data.autoplay && (
              <button
                type="button"
                className="tts-pause"
                onClick={() => setUserPaused((p) => !p)}
                aria-label={userPaused ? 'Play' : 'Pause'}
                aria-pressed={userPaused}
              >
                {userPaused ? (
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" stroke="none" /></svg>
                ) : (
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14M15 5v14" /></svg>
                )}
              </button>
            )}
            {data.counter && (
              <span className="tts-count">
                {i + 1} / {n}
              </span>
            )}
          </div>
        )}

        {n > 1 && data.dots && (
          <div className="tts-dots" role="tablist" aria-label="Slides">
            {slides.map((s, k) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                className="tts-dot"
                aria-selected={k === i}
                aria-current={k === i}
                aria-label={`Slide ${k + 1}`}
                onClick={() => go(k)}
              />
            ))}
          </div>
        )}

        {n > 1 && data.progress && data.autoplay && (
          <div className="tts-prog" aria-hidden="true">
            <i key={`${i}-${running ? 1 : 0}`} style={{ animationPlayState: running ? 'running' : 'paused' }} />
          </div>
        )}
      </div>

      {n > 1 && data.thumbs && (
        <div className="tts-thumbs">
          {slides.map((s, k) => (
            <button key={s.id} type="button" className="tts-thumb" aria-current={k === i} aria-label={s.title || `Slide ${k + 1}`} onClick={() => go(k)}>
              {s.thumb && <img src={s.thumb} alt="" loading="lazy" />}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
