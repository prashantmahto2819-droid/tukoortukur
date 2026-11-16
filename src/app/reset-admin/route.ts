import { getCloudflareContext } from '@opennextjs/cloudflare'
import config from '@payload-config'
import { getPayload } from 'payload'

/**
 * 🔑 Emergency admin password reset (for when the password is forgotten and email isn't set up).
 * Works ONLY while the Cloudflare secret ADMIN_RESET_TOKEN exists (24+ characters).
 * Delete that secret after use — the page then switches itself off.
 */
export const dynamic = 'force-dynamic'

const H = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' }

const page = (msg = '', ok = false) => `<!doctype html><html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Admin password reset</title>
<style>body{font-family:system-ui,sans-serif;background:#f4f6fb;margin:0;padding:24px 16px;color:#111}main{max-width:420px;margin:auto;background:#fff;border-radius:14px;padding:22px;box-shadow:0 4px 20px #0001}h1{font-size:20px;margin:0 0 6px}p{color:#555;font-size:14px}label{display:block;font-size:14px;margin:14px 0 4px;font-weight:600}input{width:100%;box-sizing:border-box;padding:11px;border:1px solid #ccd;border-radius:9px;font-size:16px}button{margin-top:18px;width:100%;padding:12px;border:0;border-radius:9px;background:#1d4ed8;color:#fff;font-size:16px;font-weight:700}.m{padding:10px 12px;border-radius:9px;margin:12px 0;background:${ok ? '#dcfce7' : '#fee2e2'}}a{color:#1d4ed8}</style></head><body><main>
<h1>🔑 Admin password reset</h1><p>Cloudflare mein rakha <b>ADMIN_RESET_TOKEN</b> daalein, login email aur naya password. Kaam hone ke baad woh secret Cloudflare se hata dein.</p>
${msg ? `<div class="m">${msg}</div>` : ''}
${ok ? '<p><a href="/admin/login">→ Ab login karein</a></p>' : `<form method="post" autocomplete="off">
<label>Reset token (Cloudflare secret)</label><input name="token" type="password" required>
<label>Login email</label><input name="email" type="email" required autocapitalize="none">
<label>Naya password (kam se kam 10 akshar)</label><input name="password" type="password" minlength="10" required autocomplete="new-password">
<button>Password badlein</button></form>`}
</main></body></html>`

async function resetToken(): Promise<string> {
  try {
    const { env } = await getCloudflareContext({ async: true })
    return String((env as any).ADMIN_RESET_TOKEN || process.env.ADMIN_RESET_TOKEN || '')
  } catch {
    return String(process.env.ADMIN_RESET_TOKEN || '')
  }
}

function sameText(a: string, b: string) {
  const x = new TextEncoder().encode(a)
  const y = new TextEncoder().encode(b)
  let diff = x.length ^ y.length
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0)
  return diff === 0
}

const off = () => new Response(page('Ye page band hai. Chalu karne ke liye Cloudflare mein secret <b>ADMIN_RESET_TOKEN</b> (24+ akshar) banayein.'), { status: 403, headers: H })

export async function GET() {
  if ((await resetToken()).length < 24) return off()
  return new Response(page(), { headers: H })
}

export async function POST(req: Request) {
  const token = await resetToken()
  if (token.length < 24) return off()
  const f = await req.formData()
  const given = String(f.get('token') || '')
  const email = String(f.get('email') || '').trim().toLowerCase()
  const password = String(f.get('password') || '')
  if (!sameText(given, token)) {
    await new Promise((r) => setTimeout(r, 1500))
    return new Response(page('❌ Token galat hai.'), { status: 401, headers: H })
  }
  if (password.length < 10) return new Response(page('❌ Password kam se kam 10 akshar ka ho.'), { status: 400, headers: H })
  const payload = await getPayload({ config })
  const found = await payload.find({ collection: 'users', where: { email: { equals: email } }, limit: 1, depth: 0, overrideAccess: true })
  const user: any = found.docs[0]
  if (!user) {
    // the token already proves this is the site owner, so show which login emails exist
    const all = await payload.find({ collection: 'users', limit: 50, depth: 0, overrideAccess: true, sort: 'createdAt' })
    const esc = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
    const list = all.docs
      .map((u: any) => `<li><b>${esc(u.email)}</b> — ${esc(u.role || '?')}${u.status && u.status !== 'active' ? ` (${esc(u.status)})` : ''}</li>`)
      .join('')
    return new Response(
      page(`❌ "${esc(email)}" ka koi user nahi mila. Site par ye login email hain — inmein se admin wali chunein:<ul>${list || '<li>Koi user nahi</li>'}</ul>`),
      { status: 404, headers: H },
    )
  }
  await payload.update({ collection: 'users', id: user.id, data: { password } as any, overrideAccess: true })
  await payload.unlock({ collection: 'users', data: { email }, overrideAccess: true }).catch(() => null)
  payload.logger.warn({ msg: 'emergency password reset used', userId: user.id })
  return new Response(page(`✅ ${user.name || email} ka password badal gaya aur account unlock ho gaya. Ab Cloudflare se ADMIN_RESET_TOKEN hata dein.`, true), { headers: H })
}
