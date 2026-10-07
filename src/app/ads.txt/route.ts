import { getSettings } from '@/lib/queries'

export const dynamic = 'force-dynamic'

/** ads.txt is edited from Admin → Site Settings → Analytics & Ads. */
export async function GET() {
  const s = await getSettings()
  let body = (s?.adsTxt || '').trim()
  if (!body && s?.adsenseClient) {
    const pub = String(s.adsenseClient).replace(/^ca-/, '')
    body = `google.com, ${pub}, DIRECT, f08c47fec0942fa0`
  }
  return new Response(body + '\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } })
}
