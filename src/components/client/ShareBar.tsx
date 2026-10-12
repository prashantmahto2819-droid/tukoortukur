'use client'
import { useState } from 'react'

export function ShareBar({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false)
  const u = encodeURIComponent(url)
  const t = encodeURIComponent(title)

  const nativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title, url })
        return
      } catch {
        /* cancelled */
      }
    }
    await navigator.clipboard?.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="share" aria-label="शेयर करें">
      <a className="wa" href={`https://wa.me/?text=${t}%20${u}`} target="_blank" rel="noopener noreferrer">
        WhatsApp
      </a>
      <a href={`https://www.facebook.com/sharer/sharer.php?u=${u}`} target="_blank" rel="noopener noreferrer">
        Facebook
      </a>
      <a href={`https://x.com/intent/tweet?text=${t}&url=${u}`} target="_blank" rel="noopener noreferrer">
        X
      </a>
      <a href={`https://t.me/share/url?url=${u}&text=${t}`} target="_blank" rel="noopener noreferrer">
        Telegram
      </a>
      <button type="button" onClick={nativeShare}>
        {copied ? 'लिंक कॉपी हो गया' : 'लिंक कॉपी करें'}
      </button>
    </div>
  )
}
