'use client'
import { useState } from 'react'
import { LinkIcon, ShareIcon } from '../Icons'

type Labels = { share: string; copyLink: string; copied: string }

export function ShareBar({ url, title, labels }: { url: string; title: string; labels: Labels }) {
  const [copied, setCopied] = useState(false)
  const u = encodeURIComponent(url)
  const tt = encodeURIComponent(title)

  const copy = async () => {
    try {
      await navigator.clipboard?.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard blocked */
    }
  }
  const nativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title, url })
        return
      } catch {
        return
      }
    }
    copy()
  }

  return (
    <div className="share" aria-label={labels.share}>
      <span className="share-label">{labels.share}</span>
      <a className="btn btn-wa btn-sm" href={`https://wa.me/?text=${tt}%20${u}`} target="_blank" rel="noopener noreferrer">
        WhatsApp
      </a>
      <a className="btn btn-sm" href={`https://www.facebook.com/sharer/sharer.php?u=${u}`} target="_blank" rel="noopener noreferrer">
        Facebook
      </a>
      <a className="btn btn-ghost btn-sm" href={`https://x.com/intent/tweet?text=${tt}&url=${u}`} target="_blank" rel="noopener noreferrer">
        X
      </a>
      <a className="btn btn-ghost btn-sm" href={`https://t.me/share/url?url=${u}&text=${tt}`} target="_blank" rel="noopener noreferrer">
        Telegram
      </a>
      <button type="button" className="btn btn-ghost btn-sm" onClick={copy} aria-live="polite">
        <LinkIcon />
        {copied ? labels.copied : labels.copyLink}
      </button>
      <button type="button" className="btn btn-red btn-sm" onClick={nativeShare} aria-label={labels.share}>
        <ShareIcon />
      </button>
    </div>
  )
}
