'use client'
import { useEffect, useState } from 'react'

const KEY = 'tt-text-size'
const SIZES = [0.9, 1, 1.12, 1.25]

/** Reading progress bar (top of screen) + A− / A+ text size for the story. */
export function ReadingTools({ labels }: { labels: { smaller: string; bigger: string } }) {
  const [p, setP] = useState(0)
  const [size, setSize] = useState(1)

  useEffect(() => {
    try {
      const v = Number(localStorage.getItem(KEY))
      if (SIZES.includes(v)) setSize(v)
    } catch {
      /* storage blocked */
    }
    const el = document.querySelector('article.article') as HTMLElement | null
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        if (!el) return
        const r = el.getBoundingClientRect()
        const total = r.height - window.innerHeight * 0.6
        setP(Math.max(0, Math.min(1, -r.top / Math.max(total, 1))))
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(raf)
    }
  }, [])

  useEffect(() => {
    document.documentElement.style.setProperty('--story-scale', String(size))
    try {
      localStorage.setItem(KEY, String(size))
    } catch {
      /* ignore */
    }
  }, [size])

  const step = (d: number) => {
    const i = SIZES.indexOf(size)
    setSize(SIZES[Math.max(0, Math.min(SIZES.length - 1, (i < 0 ? 1 : i) + d))])
  }

  return (
    <>
      <div className="read-progress" aria-hidden="true">
        <i style={{ transform: `scaleX(${p})` }} />
      </div>
      <div className="text-size" role="group" aria-label="Text size">
        <button type="button" onClick={() => step(-1)} aria-label={labels.smaller} disabled={size === SIZES[0]}>
          A<sup>−</sup>
        </button>
        <button type="button" onClick={() => step(1)} aria-label={labels.bigger} disabled={size === SIZES[SIZES.length - 1]}>
          A<sup>+</sup>
        </button>
      </div>
    </>
  )
}
