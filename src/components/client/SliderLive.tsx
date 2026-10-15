'use client'
import { useEffect, useRef, useState } from 'react'
import type { SliderData } from '@/lib/sliderTypes'
import { Slider } from './Slider'

/**
 * Slider Studio live preview: listens to the admin form (Payload live preview messages),
 * asks the server to resolve photos/articles, and re-draws the slider instantly.
 */
export function SliderLive({ initial }: { initial: SliderData | null }) {
  const [data, setData] = useState<SliderData | null>(initial)
  const [busy, setBusy] = useState(false)
  const [version, setVersion] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const seq = useRef(0)

  useEffect(() => {
    const target = window.opener || window.parent
    if (target && target !== window) target.postMessage({ type: 'payload-live-preview', ready: true }, window.location.origin)

    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return
      const msg = e.data
      if (!msg || typeof msg !== 'object' || msg.type !== 'payload-live-preview' || !msg.data) return
      clearTimeout(timer.current)
      timer.current = setTimeout(async () => {
        const mine = ++seq.current
        setBusy(true)
        try {
          const res = await fetch('/api/sliders/resolve', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ data: msg.data, locale: msg.locale }),
          })
          const json: any = await res.json()
          if (mine === seq.current && json?.slider) {
            setData(json.slider)
            setVersion((v) => v + 1)
          }
        } catch {
          /* keep the last good preview */
        } finally {
          if (mine === seq.current) setBusy(false)
        }
      }, 350)
    }
    window.addEventListener('message', onMessage)
    return () => {
      window.removeEventListener('message', onMessage)
      clearTimeout(timer.current)
    }
  }, [])

  return (
    <div className="studio-stage">
      <div className="studio-bar">
        <span className="studio-dot" data-busy={busy} /> Slider Studio — Live Preview
        {data && (
          <small>
            {data.slides.length} slide · {data.effect} · {data.interval}s
          </small>
        )}
      </div>
      {data && data.slides.length ? (
        <Slider key={version} data={data} priority />
      ) : (
        <div className="studio-empty">
          <strong>Abhi koi slide nahi</strong>
          <p>Baayein taraf "Slides" mein photo wali slide jodein, ya "apne aap" wala source chunein.</p>
        </div>
      )}
      <div className="studio-sample" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  )
}
