'use client'
import { useEffect, useState } from 'react'

const KEY = 'tt-consent'

/**
 * DPDP-friendly consent: analytics & personalised ads stay OFF until the reader agrees.
 * Uses Google Consent Mode v2 (gtag 'consent' default/update), so GA/AdSense respect the choice.
 */
export function CookieConsent({
  labels,
  privacyHref,
}: {
  labels: { text: string; privacy: string; accept: string; reject: string }
  privacyHref: string
}) {
  const [show, setShow] = useState(false)

  useEffect(() => {
    let saved: string | null = null
    try {
      saved = localStorage.getItem(KEY)
    } catch {}
    if (saved === 'granted') update('granted')
    else if (!saved) setShow(true)
    // "Cookie settings" link in the footer re-opens this box
    const open = () => setShow(true)
    window.addEventListener('tt-open-consent', open)
    return () => window.removeEventListener('tt-open-consent', open)
  }, [])

  const update = (v: 'granted' | 'denied') => {
    const w = window as any
    w.dataLayer = w.dataLayer || []
    w.gtag = w.gtag || function () { w.dataLayer.push(arguments) } // eslint-disable-line
    w.gtag('consent', 'update', {
      ad_storage: v,
      ad_user_data: v,
      ad_personalization: v,
      analytics_storage: v,
    })
  }

  const choose = (v: 'granted' | 'denied') => {
    try {
      localStorage.setItem(KEY, v)
    } catch {}
    update(v)
    setShow(false)
  }

  if (!show) return null
  return (
    <div className="cookie" role="dialog" aria-live="polite" aria-label="Cookies">
      <p>
        🍪 {labels.text} <a href={privacyHref}>{labels.privacy}</a>
      </p>
      <div className="acts">
        <button type="button" className="btn btn-sm" onClick={() => choose('granted')}>
          {labels.accept}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => choose('denied')}>
          {labels.reject}
        </button>
      </div>
    </div>
  )
}
