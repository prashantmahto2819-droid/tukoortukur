'use client'
import { useCallback, useEffect, useState } from 'react'

type Labels = { on: string; off: string; ask: string; yes: string; later: string; blocked: string; done: string }
const DISMISS = 'tt-push-dismiss'

const supported = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

const toKey = (b64: string) => {
  const s = (b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(s)
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

async function currentSub() {
  const reg = await navigator.serviceWorker.getRegistration('/')
  return reg ? reg.pushManager.getSubscription() : null
}

async function subscribe(lang: string) {
  const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' })
  await navigator.serviceWorker.ready
  const { key } = await (await fetch('/api/push-subscriptions/key')).json()
  let sub = await reg.pushManager.getSubscription()
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(key) })
  const res = await fetch('/api/push-subscriptions/subscribe', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscription: sub.toJSON(), lang }),
  })
  return res.ok
}

async function unsubscribe() {
  const sub = await currentSub()
  if (!sub) return
  await fetch('/api/push-subscriptions/unsubscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint: sub.endpoint }),
  }).catch(() => {})
  await sub.unsubscribe()
}

function usePush(lang: string) {
  const [state, setState] = useState<'unknown' | 'unsupported' | 'off' | 'on' | 'blocked'>('unknown')
  useEffect(() => {
    if (!supported()) return setState('unsupported')
    if (Notification.permission === 'denied') return setState('blocked')
    currentSub()
      .then((s) => setState(s ? 'on' : 'off'))
      .catch(() => setState('off'))
  }, [])
  const enable = useCallback(async () => {
    try {
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') return setState(perm === 'denied' ? 'blocked' : 'off')
      setState((await subscribe(lang)) ? 'on' : 'off')
    } catch {
      setState('off')
    }
  }, [lang])
  const disable = useCallback(async () => {
    await unsubscribe().catch(() => {})
    setState('off')
  }, [])
  return { state, enable, disable }
}

/** Bell in the header: turn news notifications on/off. Hidden where the browser can't do push. */
export function PushBell({ lang, labels }: { lang: string; labels: Labels }) {
  const { state, enable, disable } = usePush(lang)
  if (state === 'unknown' || state === 'unsupported') return null
  const on = state === 'on'
  return (
    <button
      type="button"
      className={`icon-btn bell${on ? ' on' : ''}`}
      aria-pressed={on}
      aria-label={state === 'blocked' ? labels.blocked : on ? labels.off : labels.on}
      title={state === 'blocked' ? labels.blocked : on ? labels.off : labels.on}
      onClick={() => (state === 'blocked' ? alert(labels.blocked) : on ? disable() : enable())}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" fill={on ? 'currentColor' : 'none'} />
        <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        {!on && state === 'blocked' && <path d="M3 3l18 18" />}
      </svg>
    </button>
  )
}

/**
 * Friendly card (not the browser's sudden popup): appears after the reader has spent a little
 * time on the site, at most once a week if they say "later".
 */
export function PushPrompt({ lang, labels }: { lang: string; labels: Labels }) {
  const { state, enable } = usePush(lang)
  const [show, setShow] = useState(false)
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (state !== 'off') return
    let last = 0
    let consentChosen = false
    try {
      last = Number(localStorage.getItem(DISMISS) || 0)
      consentChosen = Boolean(localStorage.getItem('tt-consent')) // wait until the cookie box is answered
    } catch {}
    if (!consentChosen) return
    if (Date.now() - last < 7 * 24 * 3600 * 1000) return
    const t = setTimeout(() => setShow(true), 25000)
    return () => clearTimeout(t)
  }, [state])
  if (done) {
    return (
      <div className="push-card" role="status">
        <p>✅ {labels.done}</p>
      </div>
    )
  }
  if (!show || state !== 'off') return null
  return (
    <div className="push-card" role="dialog" aria-label={labels.ask}>
      <p>🔔 {labels.ask}</p>
      <div className="acts">
        <button
          type="button"
          className="btn btn-sm"
          onClick={async () => {
            await enable()
            setShow(false)
            if (Notification.permission === 'granted') {
              setDone(true)
              setTimeout(() => setDone(false), 3500)
            }
          }}
        >
          {labels.yes}
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            try {
              localStorage.setItem(DISMISS, String(Date.now()))
            } catch {}
            setShow(false)
          }}
        >
          {labels.later}
        </button>
      </div>
    </div>
  )
}
