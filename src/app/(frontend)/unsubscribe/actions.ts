'use server'

import { getPayload } from '@/lib/payload'

export async function unsubscribeAction(_prev: { done: boolean }, form: FormData): Promise<{ done: boolean }> {
  const token = String(form.get('t') || '').trim()
  if (!/^[a-f0-9]{16,64}$/.test(token)) return { done: false }
  const payload = await getPayload()
  const r = await payload.find({ collection: 'subscribers', where: { token: { equals: token } }, limit: 1, depth: 0, overrideAccess: true })
  if (r.docs[0]) await payload.update({ collection: 'subscribers', id: r.docs[0].id, data: { status: 'unsubscribed' } as any, overrideAccess: true })
  return { done: true }
}
