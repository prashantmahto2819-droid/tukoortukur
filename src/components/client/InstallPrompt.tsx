'use client'
import { useEffect, useState } from 'react'

/**
 * "Add to home screen" bar. Shown only when the browser itself says the site can be installed
 * (beforeinstallprompt), from the third page view on, and not again for 30 days after "later".
 */
export function InstallPrompt({ lang }: { lang: string }) {
  const [evt, setEvt] = useState<any>(null)
  const [show, setShow] = useState(false)
  const hi = lang === 'hi'
  useEffect(() => {
    let views = 0
    try {
      if (Number(localStorage.getItem('tt-install-later') || 0) > Date.now()) return
      views = Number(localStorage.getItem('tt-views') || 0) + 1
      localStorage.setItem('tt-views', String(views))
    } catch {
      return
    }
    const on = (e: Event) => {
      e.preventDefault()
      setEvt(e)
      if (views >= 3) setShow(true)
    }
    const done = () => setShow(false)
    window.addEventListener('beforeinstallprompt', on)
    window.addEventListener('appinstalled', done)
    return () => {
      window.removeEventListener('beforeinstallprompt', on)
      window.removeEventListener('appinstalled', done)
    }
  }, [])
  if (!show || !evt) return null
  const later = () => {
    try {
      localStorage.setItem('tt-install-later', String(Date.now() + 30 * 86400_000))
    } catch {}
    setShow(false)
  }
  const install = async () => {
    try {
      await evt.prompt()
      await evt.userChoice
    } catch {}
    later()
  }
  return (
    <div className="install-bar no-print" role="dialog" aria-label={hi ? 'ऐप इंस्टॉल करें' : 'Install app'}>
      <img src="/icon-192.png" alt="" width={40} height={40} />
      <p>
        <b>{hi ? 'Tukoor Tukur को फ़ोन में रखें' : 'Keep Tukoor Tukur on your phone'}</b>
        <small>{hi ? 'एक टच में खुलेगा, कम डेटा में चलेगा' : 'Opens in one tap, uses less data'}</small>
      </p>
      <button type="button" className="btn btn-sm" onClick={install}>
        {hi ? 'इंस्टॉल' : 'Install'}
      </button>
      <button type="button" className="install-x" onClick={later} aria-label={hi ? 'बाद में' : 'Later'}>
        ✕
      </button>
    </div>
  )
}
