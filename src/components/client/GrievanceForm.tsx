'use client'
import { useActionState } from 'react'
import type { GrievanceState } from '@/app/(frontend)/grievance/actions'

type Labels = Record<
  | 'type' | 'name' | 'email' | 'phone' | 'url' | 'message' | 'submit' | 'sending'
  | 'done' | 'ticket' | 'invalid' | 'server' | 'consent',
  string
> & { types: Record<string, string> }

export function GrievanceForm({
  action,
  labels,
}: {
  action: (s: GrievanceState, f: FormData) => Promise<GrievanceState>
  labels: Labels
}) {
  const [state, formAction, pending] = useActionState(action, { ok: false })

  if (state.ok && state.ticket) {
    return (
      <div className="box" role="status" style={{ borderColor: '#9fd8b0', background: '#f1fbf4' }}>
        <h3 style={{ color: '#11663a', marginBottom: 6 }}>✅ {labels.done}</h3>
        <p style={{ margin: 0 }}>
          {labels.ticket}: <strong style={{ fontSize: 20 }}>{state.ticket}</strong>
        </p>
      </div>
    )
  }

  return (
    <form action={formAction} className="g-form">
      {state.error && (
        <p className="note" role="alert" style={{ color: 'var(--red-deep-t)', fontWeight: 700 }}>
          {state.error === 'invalid' ? labels.invalid : labels.server}
        </p>
      )}
      <label>
        {labels.type}
        <select name="type" required defaultValue="correction">
          {Object.entries(labels.types).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <div className="g-row">
        <label>
          {labels.name} *
          <input name="name" required maxLength={120} autoComplete="name" />
        </label>
        <label>
          {labels.email} *
          <input name="email" type="email" required maxLength={160} autoComplete="email" />
        </label>
      </div>
      <div className="g-row">
        <label>
          {labels.phone}
          <input name="phone" type="tel" maxLength={30} autoComplete="tel" />
        </label>
        <label>
          {labels.url}
          <input name="url" type="url" maxLength={500} placeholder="https://tukoortukur.com/..." />
        </label>
      </div>
      <label>
        {labels.message} *
        <textarea name="message" required minLength={10} maxLength={4000} rows={6} />
      </label>
      {/* honeypot */}
      <input name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: '-9999px' }} />
      <p className="meta">{labels.consent}</p>
      <button type="submit" className="btn" disabled={pending}>
        {pending ? labels.sending : labels.submit}
      </button>
    </form>
  )
}
