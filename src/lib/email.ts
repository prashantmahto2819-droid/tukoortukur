/**
 * Email through Cloudflare Email Service (the `EMAIL` send_email binding — Workers Paid includes
 * 3,000 emails a month). One-time setup in Cloudflare: Email Service → Email Sending → Onboard
 * Domain → tukoortukur.com. Until then sends are skipped quietly and nothing else breaks.
 */
export type Mail = { to: string; subject: string; text: string; html?: string; replyTo?: string }

const FROM = { email: 'noreply@tukoortukur.com', name: 'Tukoor Tukur' }

export async function sendMail(mail: Mail): Promise<boolean> {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail.to)) return false
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare')
    const { env } = await getCloudflareContext({ async: true })
    const binding = (env as any).EMAIL
    if (!binding?.send) return false
    await binding.send({
      to: mail.to,
      from: FROM,
      subject: mail.subject.slice(0, 200),
      text: mail.text,
      html: mail.html,
      replyTo: mail.replyTo,
    })
    return true
  } catch (err) {
    console.error('EMAIL_FAILED', (err as any)?.message || err)
    return false
  }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** Simple branded HTML around plain text paragraphs. */
export const mailHtml = (title: string, paras: string[], cta?: { label: string; href: string }) => `<!doctype html><html><body style="margin:0;background:#f1f5fb;font-family:Arial,sans-serif;color:#0e1a2b">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
<div style="background:#0a4ba0;color:#fff;padding:14px 18px;border-radius:12px 12px 0 0;font-weight:700;font-size:18px">Tukoor Tukur · टुकूर टुकुर</div>
<div style="background:#fff;padding:20px 18px;border-radius:0 0 12px 12px;border:1px solid #dce4ef;border-top:0">
<h2 style="margin:0 0 12px;font-size:19px">${esc(title)}</h2>
${paras.map((p) => `<p style="margin:0 0 10px;line-height:1.6;white-space:pre-wrap">${esc(p)}</p>`).join('')}
${cta ? `<p style="margin:18px 0 0"><a href="${esc(cta.href)}" style="background:#e1262d;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:700">${esc(cta.label)}</a></p>` : ''}
</div><p style="font-size:12px;color:#5d6b7f;text-align:center;margin-top:12px">tukoortukur.com</p></div></body></html>`
