import Link from 'next/link'
import { getLang, lp } from '@/lib/i18n'
import { clock, getToday, rupee } from '@/lib/today'
import { symbol } from '@/lib/weather'

/** One-line "आज" strip on the home page: tithi · sunrise · Raipur weather · gold → /aaj */
export async function TodayStrip() {
  const lang = await getLang()
  const hi = lang === 'hi'
  const d = await getToday().catch(() => null)
  if (!d) return null
  const p = d.panchang
  const w = d.weather?.cities?.[0]
  return (
    <Link href={lp(lang, '/aaj')} className="today-strip" aria-label={hi ? 'आज का पंचांग, मौसम और भाव' : "Today's panchang, weather and rates"}>
      <span>
        🕉️ <b>{hi ? `${p.paksha} ${p.tithi}` : `${p.pakshaEn} ${p.tithiEn}`}</b>
      </span>
      <span>
        🌅 {clock(p.sunrise, hi)} · 🌇 {clock(p.sunset, hi)}
      </span>
      {w && (
        <span>
          {symbol(w.now.code).icon} {hi ? w.name : w.en} <b>{w.now.temp}°C</b>
        </span>
      )}
      {d.rates?.gold24 ? (
        <span>
          🪙 {hi ? 'सोना' : 'Gold'} <b>{rupee(d.rates.gold24)}</b>
        </span>
      ) : null}
      <i>{hi ? 'पूरा देखें →' : 'More →'}</i>
    </Link>
  )
}
