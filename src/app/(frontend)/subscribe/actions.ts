'use server'

import { headers } from 'next/headers'
import { getPayload } from '@/lib/payload'
import { mailHtml, sendMail } from '@/lib/email'

export type SubState = { ok: boolean; error?: 'invalid' | 'consent' | 'server'; again?: boolean }

const recent = new Map<string, number[]>()
const tooMany = (ip: string) => {
  const now = Date.now()
  const list = (recent.get(ip) || []).filter((t) => now - t < 3600_000)
  list.push(now)
  recent.set(ip, list)
  if (recent.size > 5000) recent.clear()
  return list.length > 8
}

const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? '').trim().slice(0, max)

/** "+91 98765-43210" / "098765 43210" → "+919876543210" (Indian mobiles only). */
const normPhone = (raw: string) => {
  const d = raw.replace(/\D/g, '').replace(/^0+/, '')
  const n = d.length === 12 && d.startsWith('91') ? d.slice(2) : d
  return /^[6-9]\d{9}$/.test(n) ? `+91${n}` : null
}

export async function subscribeAction(_prev: SubState, form: FormData): Promise<SubState> {
  if (clean(form.get('company'), 50)) return { ok: true } // honeypot
  const name = clean(form.get('name'), 80)
  const email = clean(form.get('email'), 160).toLowerCase()
  const phoneRaw = clean(form.get('whatsapp'), 30)
  const lang = clean(form.get('lang'), 2) === 'en' ? 'en' : 'hi'
  const source = clean(form.get('source'), 80)
  if (form.get('consent') !== 'on') return { ok: false, error: 'consent' }
  const emailOk = !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  const whatsapp = phoneRaw ? normPhone(phoneRaw) : null
  if (!emailOk || (phoneRaw && !whatsapp) || (!email && !whatsapp)) return { ok: false, error: 'invalid' }

  const h = await headers()
  const ip = h.get('cf-connecting-ip') || h.get('x-forwarded-for')?.split(',')[0]?.trim() || 'x'
  if (tooMany(ip)) return { ok: false, error: 'server' }

  try {
    const payload = await getPayload()
    const or: any[] = []
    if (email) or.push({ email: { equals: email } })
    if (whatsapp) or.push({ whatsapp: { equals: whatsapp } })
    const found = await payload.find({ collection: 'subscribers', where: { or }, limit: 1, depth: 0, overrideAccess: true })
    const token = (found.docs[0] as any)?.token || crypto.randomUUID().replace(/-/g, '')
    const data: any = { name, lang, status: 'active', consentAt: new Date().toISOString(), source, token }
    if (email) data.email = email
    if (whatsapp) data.whatsapp = whatsapp
    if (found.docs[0]) await payload.update({ collection: 'subscribers', id: found.docs[0].id, data, overrideAccess: true })
    else await payload.create({ collection: 'subscribers', data, overrideAccess: true })

    if (email && !found.docs[0]) {
      const site = (process.env.SITE_URL || 'https://tukoortukur.com').replace(/\/$/, '')
      const off = `${site}/unsubscribe?t=${token}`
      await sendMail({
        to: email,
        subject: lang === 'en' ? 'Welcome to Tukoor Tukur' : 'टुकूर टुकुर में आपका स्वागत है',
        text:
          lang === 'en'
            ? `Hi ${name || ''},\n\nYou will now get our top stories.\n\nUnsubscribe anytime: ${off}`
            : `नमस्ते ${name || ''},\n\nअब आपको हमारी बड़ी ख़बरें मिलती रहेंगी।\n\nकभी भी बंद करें: ${off}`,
        html: mailHtml(
          lang === 'en' ? 'Welcome to Tukoor Tukur' : 'टुकूर टुकुर में आपका स्वागत है',
          [lang === 'en' ? `Hi ${name || ''}, you will now get our top stories.` : `नमस्ते ${name || ''}, अब आपको हमारी बड़ी ख़बरें मिलती रहेंगी।`, `${lang === 'en' ? 'Unsubscribe anytime' : 'कभी भी बंद करें'}: ${off}`],
          { label: lang === 'en' ? 'Read latest news' : 'ताज़ा ख़बरें पढ़ें', href: `${site}${lang === 'en' ? '/en' : ''}/latest` },
        ),
      })
    }
    return { ok: true, again: Boolean(found.docs[0]) }
  } catch (err) {
    console.error(err)
    return { ok: false, error: 'server' }
  }
}
