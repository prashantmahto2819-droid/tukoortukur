/**
 * Cheap protection for the public view counters (they feed "Trending"):
 * only same-site browser requests count, bots are ignored, and one visitor (IP) counts once per
 * story per 30 minutes on each server. Not bullet-proof, but stops casual inflation.
 */
const seen = new Map<string, number>()
const BOT = /bot|crawl|spider|slurp|facebookexternalhit|preview|curl|wget|python|axios|node-fetch|headless/i

export function countThisView(req: { headers: Headers }, key: string): boolean {
  const h = req.headers
  const ua = h.get('user-agent') || ''
  if (!ua || BOT.test(ua)) return false
  const site = h.get('sec-fetch-site')
  if (site && site !== 'same-origin') return false
  const origin = h.get('origin')
  const host = h.get('host')
  if (origin && host && new URL(origin).host !== host) return false
  const ip = h.get('cf-connecting-ip') || h.get('x-forwarded-for')?.split(',')[0]?.trim() || 'x'
  const k = `${ip}|${key}`
  const now = Date.now()
  const last = seen.get(k)
  if (last && now - last < 30 * 60 * 1000) return false
  if (seen.size > 20000) seen.clear()
  seen.set(k, now)
  return true
}
