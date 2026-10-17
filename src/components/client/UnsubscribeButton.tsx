'use client'
import { useActionState } from 'react'
import { unsubscribeAction } from '@/app/(frontend)/unsubscribe/actions'

/** One click to stop emails / WhatsApp (a button, so link scanners can't unsubscribe people). */
export function UnsubscribeButton({ token, labels }: { token: string; labels: { button: string; done: string } }) {
  const [state, action, pending] = useActionState(unsubscribeAction, { done: false })
  if (state.done) return <p className="note">✅ {labels.done}</p>
  return (
    <form action={action}>
      <input type="hidden" name="t" value={token} />
      <button type="submit" className="btn btn-red" disabled={pending}>
        {labels.button}
      </button>
    </form>
  )
}
