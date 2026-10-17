'use server'

import { headers } from 'next/headers'
import { getPayload } from '@/lib/payload'
import { mailHtml, sendMail } from '@/lib/email'
import { alertStaff } from '@/lib/push/server'

// max 5 complaints per hour from one address (per server) — stops form flooding
const recent = new Map<string, number[]>()
const tooMany = (ip: string) => {
  const now = Date.now()
  const list = (recent.get(ip) || []).filter((t) => now - t < 3600_000)
  list.push(now)
  recent.set(ip, list)
  if (recent.size > 5000) recent.clear()
  return list.length > 5
}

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

  const h = await headers()
  const ip = h.get('cf-connecting-ip') || h.get('x-forwarded-for')?.split(',')[0]?.trim() || 'x'
  if (tooMany(ip)) return { ok: false, error: 'server' }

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

    // Notify: Grievance Officer by email, the reader gets an acknowledgement, staff get a push alert
    const s: any = await payload.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: true }).catch(() => ({}))
    const officer = s?.notifyEmail || s?.grievance?.email
    const site = (process.env.SITE_URL || 'https://tukoortukur.com').replace(/\/$/, '')
    const dueText = new Date(due).toLocaleDateString('hi-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })
    const tasks: Promise<unknown>[] = []
    if (officer) {
      tasks.push(
        sendMail({
          to: officer,
          replyTo: email,
          subject: `नई शिकायत ${ticket} — ${type}`,
          text: `टिकट: ${ticket}\nप्रकार: ${type}\nनाम: ${name}\nईमेल: ${email}\nफ़ोन: ${phone || '-'}\nलिंक: ${url || '-'}\n\n${message}\n\n24 घंटे में acknowledge, ${dueText} तक हल करें.\n${site}/admin/collections/grievances/${doc.id}`,
          html: mailHtml(`नई शिकायत ${ticket}`, [`प्रकार: ${type}`, `नाम: ${name} · ${email} · ${phone || '-'}`, `लिंक: ${url || '-'}`, message, `हल करने की आख़िरी तारीख़: ${dueText}`], { label: 'Admin में खोलें', href: `${site}/admin/collections/grievances/${doc.id}` }),
        }),
      )
    }
    tasks.push(
      sendMail({
        to: email,
        replyTo: officer || undefined,
        subject: `आपकी शिकायत मिल गई — ${ticket} | Tukoor Tukur`,
        text: `नमस्ते ${name},\n\nआपकी शिकायत हमें मिल गई है। शिकायत संख्या: ${ticket}\nहम ${dueText} तक इस पर निर्णय लेकर आपको ईमेल से बताएँगे।\n\nWe have received your complaint (${ticket}) and will respond by ${dueText}.\n\n— Grievance Officer, Tukoor Tukur`,
        html: mailHtml(`आपकी शिकायत मिल गई — ${ticket}`, [`नमस्ते ${name},`, `आपकी शिकायत हमें मिल गई है। शिकायत संख्या: ${ticket}`, `हम ${dueText} तक इस पर निर्णय लेकर आपको ईमेल से बताएँगे।`, `We have received your complaint (${ticket}) and will respond by ${dueText}.`]),
      }),
    )
    tasks.push(
      alertStaff(payload, { title: `⚖️ नई शिकायत ${ticket}`, body: `${name}: ${message.slice(0, 120)}`, url: `/admin/collections/grievances/${doc.id}`, tag: 'grievance' }),
    )
    await Promise.allSettled(tasks)
    return { ok: true, ticket }
  } catch (err) {
    console.error(err)
    return { ok: false, error: 'server' }
  }
}
