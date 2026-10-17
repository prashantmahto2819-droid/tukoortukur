'use client'
import { useState } from 'react'

/** Pause / play the scrolling breaking-news line (touch & keyboard users can't hover). */
export function TickerPause({ labels }: { labels: { pause: string; play: string } }) {
  const [paused, setPaused] = useState(false)
  return (
    <button
      type="button"
      className="ticker-pause"
      aria-pressed={paused}
      aria-label={paused ? labels.play : labels.pause}
      onClick={(e) => {
        const box = (e.currentTarget as HTMLElement).closest('.ticker')
        box?.classList.toggle('is-paused', !paused)
        setPaused(!paused)
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {paused ? <path d="M8 5v14l11-7z" fill="currentColor" /> : <path d="M9 5v14M15 5v14" />}
      </svg>
    </button>
  )
}
