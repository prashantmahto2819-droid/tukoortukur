'use server'

import { getPayload } from '@/lib/payload'

export type GrievanceState = { ok: boolean; ticket?: string; error?: string }

const TYPES = ['correction', 'defamation', 'privacy', 'copyright', 'objectionable', 'other']
const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? '').trim().slice(0, max)

export async function submitGrievance(_prev: GrievanceState, form: FormData): Promise<GrievanceState> {
  // Honeypot: bots fill every field, people never see this one.
  if (clean(form.get('company'), 100)) return { ok: true, ticket: 'TT-0' }

  const name = clean(form.get('name'), 120)
  const email = clean(form.get('email'), 160)
  const phone = clean(form.get('phone'), 30)
  const url = clean(form.get('url'), 500)
  const message = clean(form.get('message'), 4000)
  const type = clean(form.get('type'), 30)

  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 10 || !TYPES.includes(type)) {
    return { ok: false, error: 'invalid' }
  }

  try {
    const payload = await getPayload()
    const due = new Date(Date.now() + 15 * 24 * 3600 * 1000).toISOString()
    const doc = await payload.create({
      collection: 'grievances',
      data: { name, email, phone, url, message, type, status: 'new', dueBy: due } as any,
      overrideAccess: true,
    })
    const d = new Date()
    const ticket = `TT-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}-${String(doc.id).padStart(5, '0')}`
    await payload.update({ collection: 'grievances', id: doc.id, data: { ticket } as any, overrideAccess: true })
    return { ok: true, ticket }
  } catch (err) {
    console.error(err)
    return { ok: false, error: 'server' }
  }
}
