'use client'
import { useState } from 'react'

type Labels = Record<'name' | 'phone' | 'phoneNote' | 'place' | 'pick' | 'other' | 'message' | 'messageHint' | 'send' | 'sending' | 'done' | 'again' | 'short' | 'phoneBad' | 'slow' | 'error' | 'consent' | 'cg' | 'cities', string>

/** 📨 A reader's news tip → the newsroom (never published as it is). */
export function TipForm({ places, labels }: { places: { name: string; label: string; cg: boolean }[]; labels: Labels }) {
  const [v, setV] = useState({ name: '', phone: '', place: '', message: '', website: '' })
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [err, setErr] = useState('')
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV((x) => ({ ...x, [k]: e.target.value }))

  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setErr('')
    try {
      const r = await fetch('/api/reader-tips/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(v) })
      const j = await r.json().catch(() => ({}))
      if (r.ok && j.ok) {
        setDone(true)
        setV((x) => ({ ...x, message: '' }))
      } else setErr(j.error === 'short' ? labels.short : j.error === 'phone' ? labels.phoneBad : j.error === 'slow' ? labels.slow : labels.error)
    } catch {
      setErr(labels.error)
    }
    setBusy(false)
  }

  if (done) {
    return (
      <div className="box" role="status" style={{ borderColor: '#9fd8b0', background: '#f1fbf4' }}>
        <h3 style={{ color: '#11663a', marginBottom: 8 }}>✅ {labels.done}</h3>
        <button type="button" className="btn btn-ghost" onClick={() => setDone(false)}>
          {labels.again}
        </button>
      </div>
    )
  }

  return (
    <form className="g-form" onSubmit={send}>
      {err && (
        <p className="note" role="alert" style={{ color: 'var(--red-deep-t)', fontWeight: 700 }}>
          {err}
        </p>
      )}
      <div className="g-row">
        <label>
          {labels.name} *
          <input value={v.name} onChange={set('name')} required minLength={2} maxLength={60} autoComplete="name" />
        </label>
        <label>
          {labels.phone}
          <input value={v.phone} onChange={set('phone')} type="tel" inputMode="tel" maxLength={15} autoComplete="tel" />
          <small style={{ fontWeight: 400 }}>{labels.phoneNote}</small>
        </label>
      </div>
      <label>
        {labels.place}
        <select value={v.place} onChange={set('place')}>
          <option value="">{labels.pick}</option>
          <optgroup label={labels.cg}>
            {places.filter((p) => p.cg).map((p) => (
              <option key={p.name} value={p.name}>
                {p.label}
              </option>
            ))}
          </optgroup>
          <optgroup label={labels.cities}>
            {places.filter((p) => !p.cg).map((p) => (
              <option key={p.name} value={p.name}>
                {p.label}
              </option>
            ))}
          </optgroup>
          <option value={labels.other}>{labels.other}</option>
        </select>
      </label>
      <label>
        {labels.message} *
        <textarea value={v.message} onChange={set('message')} required minLength={20} maxLength={2000} rows={7} placeholder={labels.messageHint} />
      </label>
      <input className="c-hp" tabIndex={-1} autoComplete="off" value={v.website} onChange={set('website')} name="website" aria-hidden="true" />
      <p className="note" style={{ margin: 0 }}>{labels.consent}</p>
      <button type="submit" className="btn" disabled={busy}>
        {busy ? labels.sending : labels.send}
      </button>
    </form>
  )
}
