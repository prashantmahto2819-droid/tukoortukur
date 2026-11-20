/**
 * 🌦️ Weather for our main cities from MET Norway's open forecast API (api.met.no, licence CC BY 4.0 —
 * commercial use allowed with credit; they ask for an identifying User-Agent and caching, both done here).
 * Refreshed about once an hour by the cron and kept in live_cache; pages only read the cache.
 */
import type { Payload } from 'payload'
import { cacheGet, cacheSet } from './scores'

export const WEATHER_CITIES = [
  { slug: 'raipur', name: 'रायपुर', en: 'Raipur', lat: 21.2514, lon: 81.6296 },
  { slug: 'bilaspur', name: 'बिलासपुर', en: 'Bilaspur', lat: 22.0797, lon: 82.1409 },
  { slug: 'durg-bhilai', name: 'दुर्ग-भिलाई', en: 'Durg-Bhilai', lat: 21.1938, lon: 81.3509 },
  { slug: 'korba', name: 'कोरबा', en: 'Korba', lat: 22.3595, lon: 82.7501 },
  { slug: 'raigarh', name: 'रायगढ़', en: 'Raigarh', lat: 21.8974, lon: 83.395 },
  { slug: 'rajnandgaon', name: 'राजनांदगांव', en: 'Rajnandgaon', lat: 21.0972, lon: 81.0337 },
  { slug: 'jagdalpur', name: 'जगदलपुर', en: 'Jagdalpur', lat: 19.0748, lon: 82.008 },
  { slug: 'ambikapur', name: 'अंबिकापुर', en: 'Ambikapur', lat: 23.1193, lon: 83.1953 },
] as const

/** MET symbol code → emoji + Hindi + English */
const SYMBOL: [RegExp, string, string, string][] = [
  [/thunder/, '⛈️', 'गरज-चमक के साथ बारिश', 'Thunderstorm'],
  [/heavyrain/, '🌧️', 'तेज़ बारिश', 'Heavy rain'],
  [/lightrain|rainshowers|rain/, '🌦️', 'बारिश', 'Rain'],
  [/sleet|snow/, '🌨️', 'ओले / बर्फ़', 'Sleet / snow'],
  [/fog/, '🌫️', 'कोहरा', 'Fog'],
  [/cloudy$/, '☁️', 'बादल', 'Cloudy'],
  [/partlycloudy/, '⛅', 'आंशिक बादल', 'Partly cloudy'],
  [/fair/, '🌤️', 'साफ़, हल्के बादल', 'Mostly clear'],
  [/clearsky/, '☀️', 'साफ़ आसमान', 'Clear sky'],
]
export const symbol = (code: string) => {
  const s = SYMBOL.find(([re]) => re.test(code || ''))
  const night = /_night$/.test(code || '')
  return { icon: s ? (night && /fair|clearsky/.test(code) ? '🌙' : s[1]) : '🌡️', hi: s?.[2] || '', en: s?.[3] || '' }
}

export type CityWeather = {
  slug: string
  name: string
  en: string
  now: { temp: number; humidity: number; wind: number; code: string }
  days: { date: string; min: number; max: number; rain: number; code: string }[]
}

const IST = 5.5 * 3600_000
const istDay = (iso: string) => new Date(Date.parse(iso) + IST).toISOString().slice(0, 10)

/** MET "compact" forecast → now + up to 3 days of min / max / rain (days in Indian time). */
export function parseMet(json: any, city: { slug: string; name: string; en: string }): CityWeather | null {
  const ts: any[] = json?.properties?.timeseries
  if (!Array.isArray(ts) || !ts.length) return null
  const first = ts[0]?.data
  const d0 = first?.instant?.details
  if (!d0 || typeof d0.air_temperature !== 'number') return null
  const byDay = new Map<string, { temps: number[]; rain: number; codes: string[] }>()
  for (const t of ts) {
    const temp = t?.data?.instant?.details?.air_temperature
    if (typeof temp !== 'number') continue
    const key = istDay(t.time)
    const day = byDay.get(key) || { temps: [], rain: 0, codes: [] }
    day.temps.push(temp)
    const hour = new Date(Date.parse(t.time) + IST).getUTCHours()
    if (t.data.next_1_hours) day.rain += t.data.next_1_hours.details?.precipitation_amount || 0
    else if (t.data.next_6_hours) day.rain += t.data.next_6_hours.details?.precipitation_amount || 0
    const code = t.data.next_6_hours?.summary?.symbol_code || t.data.next_1_hours?.summary?.symbol_code
    if (code && hour >= 8 && hour <= 18) day.codes.push(code)
    byDay.set(key, day)
  }
  const worst = (codes: string[]) => SYMBOL.map(([re]) => codes.find((c) => re.test(c))).find(Boolean) || codes[0] || ''
  const days = [...byDay.entries()]
    .filter(([, d]) => d.temps.length >= 4)
    .slice(0, 3)
    .map(([date, d]) => ({ date, min: Math.round(Math.min(...d.temps)), max: Math.round(Math.max(...d.temps)), rain: Math.round(d.rain * 10) / 10, code: worst(d.codes) }))
  return {
    slug: city.slug,
    name: city.name,
    en: city.en,
    now: {
      temp: Math.round(d0.air_temperature),
      humidity: Math.round(d0.relative_humidity || 0),
      wind: Math.round((d0.wind_speed || 0) * 3.6),
      code: first.next_1_hours?.summary?.symbol_code || first.next_6_hours?.summary?.symbol_code || '',
    },
    days,
  }
}

/** Cron: refresh all cities when the cache is older than 55 minutes. Never throws. */
export async function refreshWeather(payload: Payload, force = false): Promise<{ ok: boolean; cities?: number; skipped?: boolean; error?: string }> {
  try {
    const cached = await cacheGet(payload, 'weather')
    if (!force && cached && Date.now() - cached.at < 55 * 60_000) return { ok: true, skipped: true }
    const out: CityWeather[] = []
    for (const c of WEATHER_CITIES) {
      try {
        const res = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${c.lat.toFixed(3)}&lon=${c.lon.toFixed(3)}`, {
          headers: { 'User-Agent': 'TukoorTukur/1.0 (https://tukoortukur.com; news site weather box)' },
          signal: AbortSignal.timeout(12_000),
        })
        if (!res.ok) continue
        const w = parseMet(await res.json(), c)
        if (w) out.push(w)
      } catch {
        /* one city failing must not stop the rest */
      }
    }
    if (!out.length) {
      // keep the old data but don't retry every minute
      if (cached) await cacheSet(payload, 'weather', cached.value)
      return { ok: false, error: 'MET Norway se mausam nahi aaya' }
    }
    await cacheSet(payload, 'weather', { cities: out })
    return { ok: true, cities: out.length }
  } catch (err: any) {
    return { ok: false, error: String(err?.message || err).slice(0, 120) }
  }
}

/** For pages: the cached weather if it is less than 6 hours old. */
export async function getWeather(payload: Payload): Promise<{ cities: CityWeather[]; at: number } | null> {
  const c = await cacheGet(payload, 'weather').catch(() => null)
  if (!c || Date.now() - c.at > 6 * 3600_000 || !Array.isArray(c.value?.cities)) return null
  return { cities: c.value.cities, at: c.at }
}
