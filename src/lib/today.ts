import { getPayload } from './payload'
import { panchang } from './panchang'
import { memo } from './queries'
import { getWeather } from './weather'
import { getKundali } from './kundali'

/** Everything for the "आज" box and page: panchang (computed here + the fuller one from our Kundali engine), weather (cache) and the desk's rates. */
export const getToday = () =>
  memo('today', 120, async () => {
    const payload = await getPayload()
    const [weather, kundali, rates] = await Promise.all([
      getWeather(payload).catch(() => null),
      getKundali(payload).catch(() => null),
      payload.findGlobal({ slug: 'daily-rates' as any, depth: 0 }).catch(() => null) as Promise<any>,
    ])
    // rates older than 2 days are not shown (a stale price is worse than none)
    const fresh = rates?.rateDate && Date.now() - Date.parse(rates.rateDate) < 2.5 * 86400_000 && (rates.gold24 || rates.gold22 || rates.silver || rates.petrol || rates.diesel || rates.lpg)
    return { panchang: panchang(Date.now()), weather, kundali, rates: fresh ? rates : null }
  })

export const clock = (ms: number, hi: boolean) => new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }).format(new Date(ms))
export const dayName = (ms: number, hi: boolean) => new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(ms))
export const rupee = (n: number) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

/** "06:16" (24h, IST, as the Kundali API sends it) → "6:16 am" / "सुबह 6:16" style of the rest of the page */
export const hm = (t: string | undefined, hi: boolean) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(t || '')
  if (!m) return t || ''
  return clock(Date.UTC(2026, 0, 1, Number(m[1]), Number(m[2])) - 19800000, hi)
}
