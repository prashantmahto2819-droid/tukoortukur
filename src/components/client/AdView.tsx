'use client'
import { useEffect, useRef } from 'react'

/**
 * Counts an ad impression when at least half of it was on screen for 1 second.
 * Only 1 in 10 views reports (with n=10) to keep database writes low.
 */
export function AdView({ id }: { id: number | string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = ref.current?.parentElement
    if (!el || Math.random() > 0.1) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          timer = setTimeout(() => {
            fetch(`/api/ads/${id}/view?n=10`, { method: 'POST', keepalive: true }).catch(() => {})
            io.disconnect()
          }, 1000)
        } else if (timer) clearTimeout(timer)
      },
      { threshold: 0.5 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      if (timer) clearTimeout(timer)
    }
  }, [id])
  return <span ref={ref} hidden />
}
