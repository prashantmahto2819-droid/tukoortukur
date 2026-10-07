'use client'
import { useEffect } from 'react'

/** Counts one view per article per browser session (feeds the Trending list). */
export function ViewTracker({ collection, id }: { collection: 'articles' | 'reels'; id: number | string }) {
  useEffect(() => {
    const key = `v:${collection}:${id}`
    try {
      if (sessionStorage.getItem(key)) return
      sessionStorage.setItem(key, '1')
    } catch {
      /* private mode */
    }
    const t = setTimeout(() => {
      fetch(`/api/${collection}/${id}/view`, { method: 'POST', keepalive: true }).catch(() => {})
    }, 3000) // ignore instant bounces
    return () => clearTimeout(t)
  }, [collection, id])
  return null
}
