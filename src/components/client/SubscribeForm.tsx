'use client'
import { useActionState } from 'react'
import { subscribeAction, type SubState } from '@/app/(frontend)/subscribe/actions'

export type SubLabels = {
  title: string
  text: string
  name: string
  email: string
  whatsapp: string
  consent: string
  button: string
  ok: string
  again: string
  invalid: string
  needConsent: string
  server: string
}

/** Email / WhatsApp sign-up with explicit consent (DPDP). */
export function SubscribeForm({ labels, lang, source, compact = false }: { labels: SubLabels; lang: string; source: string; compact?: boolean }) {
  const [state, action, pending] = useActionState<SubState, FormData>(subscribeAction, { ok: false })
  if (state.ok) {
    return (
      <div className="sub-form done" role="status">
        <strong>✅ {state.again ? labels.again : labels.ok}</strong>
      </div>
    )
  }
  return (
    <form action={action} className={`sub-form${compact ? ' compact' : ''}`}>
      {!compact && (
        <>
          <strong className="sub-title">📩 {labels.title}</strong>
          <p className="sub-text">{labels.text}</p>
        </>
      )}
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="source" value={source} />
      <input type="text" name="company" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
      <div className="sub-fields">
        {!compact && <input name="name" placeholder={labels.name} autoComplete="name" maxLength={80} aria-label={labels.name} />}
        <input name="email" type="email" placeholder={labels.email} autoComplete="email" maxLength={160} aria-label={labels.email} />
        <input name="whatsapp" type="tel" inputMode="tel" placeholder={labels.whatsapp} autoComplete="tel" maxLength={20} aria-label={labels.whatsapp} />
      </div>
      <label className="sub-consent">
        <input type="checkbox" name="consent" required /> <span>{labels.consent}</span>
      </label>
      {state.error && (
        <p className="sub-err" role="alert">
          {state.error === 'consent' ? labels.needConsent : state.error === 'invalid' ? labels.invalid : labels.server}
        </p>
      )}
      <button type="submit" className="btn btn-red btn-sm" disabled={pending}>
        {pending ? '…' : labels.button}
      </button>
    </form>
  )
}
