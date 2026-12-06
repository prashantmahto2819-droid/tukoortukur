/**
 * 👥 WhatsApp to our own team: when the desk hands a story to a reporter, the reporter gets a WhatsApp
 * message on the mobile number in their staff profile. It goes through our own Vivid Relay, straight from one
 * linked number (its "send" API), not through the publisher queue.
 *
 * Settings: Channel / Group auto-post → "Team ko WhatsApp soochna". The API key lives only in a Cloudflare
 * secret (default name VIVID_RELAY_API_KEY). A reporter with no mobile number simply gets no message.
 */
import type { Endpoint, Payload } from 'payload'

type Result = { ok: boolean; skipped?: 'off' | 'no-phone' | 'no-key' | 'no-session'; error?: string }

async function env(): Promise<Record<string, any>> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare')
    const c = await getCloudflareContext({ async: true })
    return { ...(process.env as any), ...(c.env as any) }
  } catch {
    return process.env as any
  }
}

/** "98261 23456", "+91-98261…", "098261…" → "9198261…" (India is assumed for a bare 10-digit number) */
export function waNumber(raw: unknown): string | null {
  let d = String(raw || '').replace(/\D/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1)
  if (d.length === 10 && /^[6-9]/.test(d)) d = `91${d}`
  return d.length >= 11 && d.length <= 15 ? d : null
}

export async function sendStaffWhatsapp(payload: Payload, phone: unknown, text: string): Promise<Result> {
  try {
    const g: any = await payload.findGlobal({ slug: 'social-relay' as any, depth: 0, overrideAccess: true })
    if (!g?.staffNotify) return { ok: false, skipped: 'off' }
    const to = waNumber(phone)
    if (!to) return { ok: false, skipped: 'no-phone' }
    const session = String(g.staffSession || '').trim()
    if (!session) return { ok: false, skipped: 'no-session' }
    const e = await env()
    const key = e[String(g.staffSecretName || 'VIVID_RELAY_API_KEY')]
    if (!key) return { ok: false, skipped: 'no-key' }
    const base = String(g.staffRelayUrl || 'https://relay.vividbrandify.com').replace(/\/+$/, '')
    if (!/^https:\/\//.test(base)) return { ok: false, error: 'Vivid Relay ka pata https:// se shuru hona chahiye' }
    if (e.NEWSDESK_MOCK === '1' && base.includes('mock.invalid')) return { ok: true }
    const res = await fetch(`${base}/api/sessions/${encodeURIComponent(session)}/send`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'X-API-Key': String(key) },
      body: JSON.stringify({ to, text, preview: false }),
      signal: AbortSignal.timeout(12_000),
    })
    if (res.ok) return { ok: true }
    const j: any = await res.json().catch(() => null)
    return { ok: false, error: `Vivid Relay: ${String(j?.error?.message || j?.message || j?.error || `HTTP ${res.status}`).slice(0, 140)}` }
  } catch (err: any) {
    return { ok: false, error: err?.name === 'TimeoutError' ? 'Vivid Relay ne samay par jawab nahi diya' : String(err?.message || err).slice(0, 140) }
  }
}

/** The message a reporter gets for a story handed to them. */
export async function notifyAssigned(payload: Payload, story: any, userId: number | string, byName: string): Promise<Result & { name?: string }> {
  const u: any = await payload.findByID({ collection: 'users', id: userId as any, depth: 0, overrideAccess: true }).catch(() => null)
  if (!u) return { ok: false, error: 'Reporter nahi mila' }
  const site = (process.env.SITE_URL || 'https://tukoortukur.com').replace(/\/$/, '')
  const text = [
    '📝 *नई खबर सौंपी गई*',
    '',
    `*${String(story?.title || '').slice(0, 220)}*`,
    story?.isBreaking ? '🔴 ब्रेकिंग — जल्दी देखें' : '',
    '',
    `सौंपने वाले: ${byName}`,
    `डेस्क खोलें: ${site}/admin/news-desk`,
    '',
    '— Tukoor Tukur न्यूज़ डेस्क',
  ]
    .filter((l, i, a) => l !== '' || a[i - 1] !== '')
    .join('\n')
  return { ...(await sendStaffWhatsapp(payload, u.phone, text)), name: u.name }
}

export const staffWaEndpoints: Endpoint[] = [
  {
    // POST /api/globals/social-relay/staff-test — a test message to the logged-in admin's own mobile
    path: '/staff-test',
    method: 'post',
    handler: async (req) => {
      if ((req.user as any)?.role !== 'admin') return Response.json({ error: 'Sirf Admin' }, { status: 403 })
      const me: any = await req.payload.findByID({ collection: 'users', id: (req.user as any).id, depth: 0, overrideAccess: true })
      const r = await sendStaffWhatsapp(req.payload, me?.phone, '✅ Tukoor Tukur: team ko WhatsApp soochna chalu hai. (yeh ek test sandesh hai)')
      const why: Record<string, string> = {
        off: 'Pehle "Team ko WhatsApp soochna" chalu karke Save karein',
        'no-phone': 'Aapki staff profile mein Mobile number nahi hai (Team → apna naam → Mobile)',
        'no-session': 'Vivid Relay ke number ka naam (session) bharein, phir Save',
        'no-key': 'Cloudflare mein API key wala secret nahi mila',
      }
      return Response.json(r.ok ? { ok: true, message: `WhatsApp bheja gaya: ${String(me?.phone || '').replace(/\d(?=\d{4})/g, '•')}` } : { ok: false, message: r.skipped ? why[r.skipped] : r.error })
    },
  },
]
