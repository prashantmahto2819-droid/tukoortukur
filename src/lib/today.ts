import { getPayload } from './payload'
import { panchang } from './panchang'
import { memo } from './queries'
import { getWeather } from './weather'

/** Everything for the "आज" box and page: panchang (computed), weather (cache) and the desk's rates. */
export const getToday = () =>
  memo('today', 120, async () => {
    const payload = await getPayload()
    const [weather, rates] = await Promise.all([
      getWeather(payload).catch(() => null),
      payload.findGlobal({ slug: 'daily-rates' as any, depth: 0 }).catch(() => null) as Promise<any>,
    ])
    // rates older than 2 days are not shown (a stale price is worse than none)
    const fresh = rates?.rateDate && Date.now() - Date.parse(rates.rateDate) < 2.5 * 86400_000 && (rates.gold24 || rates.gold22 || rates.silver || rates.petrol || rates.diesel || rates.lpg)
    return { panchang: panchang(Date.now()), weather, rates: fresh ? rates : null }
  })

export const clock = (ms: number, hi: boolean) => new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }).format(new Date(ms))
export const dayName = (ms: number, hi: boolean) => new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(ms))
export const rupee = (n: number) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
