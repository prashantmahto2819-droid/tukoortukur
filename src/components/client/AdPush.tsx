'use client'
import { useEffect } from 'react'

export function AdPush() {
  useEffect(() => {
    try {
      ;((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({})
    } catch {
      /* ad blocked or not loaded */
    }
  }, [])
  return null
}
