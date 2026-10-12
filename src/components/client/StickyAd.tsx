'use client'
import { useState } from 'react'

/** Mobile-only bottom banner with a close button (closing hides it for this page view). */
export function StickyAd({ children, closeLabel }: { children: React.ReactNode; closeLabel: string }) {
  const [open, setOpen] = useState(true)
  if (!open) return null
  return (
    <div className="sticky-ad" role="complementary">
      <button type="button" className="sticky-close" onClick={() => setOpen(false)} aria-label={closeLabel}>
        ×
      </button>
      {children}
    </div>
  )
}
