/**
 * /appdata/<name> — JSON for the Android app (see src/lib/appApi.ts). Public, read-only, GET only.
 *   home · list?cat=&q=&page= · article?slug= · offline?page= · reels · jobs · today · fresh     (+ lang=hi|en)
 * The worker keeps each answer at the edge for a minute, so the app costs the site almost nothing.
 */
import { article, feed, fresh, home, jobs, offline, reels, today, type Lang } from '@/lib/appApi'

export const dynamic = 'force-dynamic'

const json = (data: unknown, status = 200, maxAge = 60) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': status === 200 ? `public, max-age=${maxAge}` : 'no-store' } })

export async function GET(req: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params
  const u = new URL(req.url)
  const lang: Lang = u.searchParams.get('lang') === 'en' ? 'en' : 'hi'
  try {
    switch (name) {
      case 'home':
        return json(await home(lang))
      case 'list':
        return json(await feed(lang, { cat: u.searchParams.get('cat') || undefined, q: u.searchParams.get('q') || undefined, page: Number(u.searchParams.get('page')) || 1 }))
      case 'article': {
        const slug = (u.searchParams.get('slug') || '').slice(0, 200)
        if (!slug) return json({ error: 'slug' }, 400)
        const a = await article(lang, slug)
        return a ? json(a) : json({ error: 'not-found' }, 404)
      }
      case 'offline':
        return json(await offline(lang, Number(u.searchParams.get('page')) || 1), 200, 300)
      case 'reels':
        return json(await reels(lang))
      case 'jobs':
        return json(await jobs(lang), 200, 300)
      case 'today':
        return json(await today(lang), 200, 300)
      case 'fresh':
        return json(await fresh(lang))
      default:
        return json({ error: 'unknown' }, 404)
    }
  } catch (e) {
    console.error('APPDATA_FAILED', name, String(e).slice(0, 300))
    return json({ error: 'failed' }, 500)
  }
}
