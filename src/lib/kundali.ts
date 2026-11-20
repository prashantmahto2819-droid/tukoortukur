/**
 * Panchang, rashifal and vrat / festival dates from our own Kundali engine (kundali.vividbrandify.com).
 *
 *  - read a few times a day by the cron and kept in live_cache ('kundali'); pages never call the API
 *  - Cloudflare variable KUNDALI_API_URL changes the address; secret KUNDALI_API_KEY (optional) is sent
 *    as X-API-Key so the calls are counted against our own organisation there
 *  - when the API is down or the data is not for today, pages fall back to the in-house panchang
 */
import type { Payload } from 'payload'
import { cacheGet, cacheSet } from './scores'

const BASE = 'https://kundali.vividbrandify.com'
const PLACE = { lat: 21.2514, lon: 81.6296, tz: 'Asia/Kolkata' } // Raipur
const UA = 'TukoorTukur/1.0 (https://tukoortukur.com; panchang + rashifal box)'

export type Span = { start: string; end: string }
export type KPanchang = {
  date: string
  vara_hi?: string; vara?: string
  sunrise?: string; sunset?: string; moonrise?: string; moonset?: string
  tithi?: string; tithi_hi?: string; paksha?: string; paksha_hi?: string; tithi_ends?: string; tithi_ends_next_day?: boolean
  nakshatra?: string; nakshatra_hi?: string; nakshatra_ends?: string; nakshatra_ends_next_day?: boolean
  yoga?: string; yoga_hi?: string; yoga_ends?: string; yoga_ends_next_day?: boolean
  karana?: string; karana_hi?: string; karana_ends?: string
  masa_amanta?: string; masa_amanta_hi?: string; masa_purnimanta?: string; masa_purnimanta_hi?: string
  vikram_samvat?: number; shaka_samvat?: number
  sun_sign?: string; sun_sign_hi?: string; moon_sign?: string; moon_sign_hi?: string
  disha_shool?: string; disha_shool_hi?: string
  special?: { key: string; hi: string; en: string }[]
  rahu_kaal?: Span; yamaganda?: Span; gulika?: Span; abhijit?: Span; amrit_kalam?: Span
  varjyam?: Span[]; dur_muhurtam?: Span[]
  good_choghadiya?: { name: string; name_hi: string; start: string; end: string }[]
  events?: KEvent[]
}
export type KEvent = { key?: string; name_hi: string; name_en: string; date: string; kind?: string; region?: string; note_hi?: string; note_en?: string }
export type KSign = {
  sign: number
  sign_name: string; sign_name_hi: string
  score?: number; grade_hi?: string; grade_en?: string
  summary_hi?: string; summary_en?: string
  // richer text, shown when the engine starts sending it
  text_hi?: string; text_en?: string
  areas?: { key: string; label_hi?: string; label_en?: string; hi?: string; en?: string }[]
  lucky_colour_hi?: string; lucky_colour?: string; lucky_number?: number | string
  remedy_hi?: string; remedy_en?: string
}
export type KRashifal = {
  date: string; period: string
  span?: { from: string; to: string }
  day_lord_hi?: string; lucky_colour_hi?: string; lucky_colour?: string; lucky_number?: number
  signs: KSign[]
  review_status?: string; note_hi?: string; note_en?: string
}
export type Kundali = { date: string; panchang: KPanchang | null; daily: KRashifal | null; weekly: KRashifal | null; festivals: KEvent[]; festDay?: string }

export const istDate = (ms = Date.now()) => new Date(ms + 19800000).toISOString().slice(0, 10)

async function env(): Promise<Record<string, any>> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare')
    const c = await getCloudflareContext({ async: true })
    return { ...(process.env as any), ...(c.env as any) }
  } catch {
    return process.env as any
  }
}

const okPanchang = (j: any): j is KPanchang => !!j && typeof j.date === 'string' && typeof j.tithi_hi === 'string' && typeof j.sunrise === 'string'
const okRashifal = (j: any): j is KRashifal => !!j && Array.isArray(j.signs) && j.signs.length === 12 && j.signs.every((s: any) => typeof s?.sign_name_hi === 'string')
const clip = (s: any, n: number) => (typeof s === 'string' ? s.slice(0, n) : undefined)

/** keep only what the pages show, with length limits (the API is ours, but nothing unbounded goes into the cache) */
function tidySign(s: any): KSign {
  return {
    sign: Number(s.sign) || 0,
    sign_name: clip(s.sign_name, 30) || '',
    sign_name_hi: clip(s.sign_name_hi, 30) || '',
    score: typeof s.score === 'number' ? s.score : undefined,
    grade_hi: clip(s.grade_hi, 40), grade_en: clip(s.grade_en, 40),
    summary_hi: clip(s.summary_hi, 400), summary_en: clip(s.summary_en, 400),
    text_hi: clip(s.text_hi, 1200), text_en: clip(s.text_en, 1200),
    areas: Array.isArray(s.areas)
      ? s.areas.slice(0, 8).map((a: any) => ({ key: clip(a?.key, 30) || '', label_hi: clip(a?.label_hi, 40), label_en: clip(a?.label_en, 40), hi: clip(a?.hi, 400), en: clip(a?.en, 400) }))
      : undefined,
    lucky_colour_hi: clip(s.lucky_colour_hi, 60), lucky_colour: clip(s.lucky_colour, 60),
    lucky_number: typeof s.lucky_number === 'number' || typeof s.lucky_number === 'string' ? s.lucky_number : undefined,
    remedy_hi: clip(s.remedy_hi, 300), remedy_en: clip(s.remedy_en, 300),
  }
}
const tidyRashifal = (j: KRashifal): KRashifal => ({
  date: j.date, period: j.period, span: j.span,
  day_lord_hi: clip(j.day_lord_hi, 30), lucky_colour_hi: clip(j.lucky_colour_hi, 60), lucky_colour: clip(j.lucky_colour, 60), lucky_number: j.lucky_number,
  signs: j.signs.map(tidySign),
  review_status: clip(j.review_status, 20), note_hi: clip(j.note_hi, 500), note_en: clip(j.note_en, 500),
})
const tidyEvent = (e: any): KEvent => ({ key: clip(e.key, 60), name_hi: clip(e.name_hi, 80) || '', name_en: clip(e.name_en, 80) || '', date: String(e.date).slice(0, 10), kind: clip(e.kind, 20), region: clip(e.region, 40), note_hi: clip(e.note_hi, 200), note_en: clip(e.note_en, 200) })

function mock(date: string): Kundali {
  const names = ['मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या', 'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुंभ', 'मीन']
  const en = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrishchika', 'Dhanu', 'Makara', 'Kumbha', 'Meena']
  const r = (period: string): KRashifal => ({
    date, period, span: { from: date, to: date }, day_lord_hi: 'शुक्र', lucky_colour_hi: 'गुलाबी', lucky_colour: 'pink', lucky_number: 6,
    signs: names.map((n, i) => ({ sign: i, sign_name: en[i], sign_name_hi: n, score: i % 4, grade_hi: 'मध्यम', grade_en: 'average', summary_hi: `${n} नकली सार`, summary_en: `${en[i]} mock summary`, text_hi: i === 0 ? 'नकली विस्तृत राशिफल' : undefined })),
    review_status: 'draft', note_hi: 'नकली टिप्पणी', note_en: 'mock note',
  })
  return {
    date,
    panchang: { date, vara_hi: 'शुक्रवार', vara: 'Shukravara', sunrise: '06:16', sunset: '17:21', moonrise: '14:01', tithi: 'Dashami', tithi_hi: 'दशमी', paksha: 'Shukla', paksha_hi: 'शुक्ल', tithi_ends: '07:16', nakshatra: 'Revati', nakshatra_hi: 'रेवती', nakshatra_ends: '06:56', yoga: 'Harshana', yoga_hi: 'हर्षण', karana: 'Gara', karana_hi: 'गर', masa_purnimanta: 'Kartika', masa_purnimanta_hi: 'कार्तिक', vikram_samvat: 2083, shaka_samvat: 1948, sun_sign_hi: 'वृश्चिक', moon_sign_hi: 'मीन', disha_shool_hi: 'पश्चिम', disha_shool: 'West', special: [{ key: 'panchak', hi: 'पंचक', en: 'Panchak' }], rahu_kaal: { start: '10:26', end: '11:49' }, abhijit: { start: '11:27', end: '12:11' }, gulika: { start: '07:40', end: '09:03' }, yamaganda: { start: '14:35', end: '15:58' }, good_choghadiya: [{ name: 'Labh', name_hi: 'लाभ', start: '07:40', end: '09:03' }], events: [{ name_hi: 'नकली व्रत', name_en: 'Mock vrat', date }] },
    daily: r('daily'), weekly: r('weekly'),
    festivals: [{ name_hi: 'नकली पर्व', name_en: 'Mock festival', date: istDate(Date.now() + 3 * 86400000), kind: 'festival' }],
    festDay: date,
  }
}

/** Cron: refresh when the IST date changed or the cache is older than 3 hours. Never throws. */
export async function refreshKundali(payload: Payload, force = false): Promise<{ ok: boolean; skipped?: boolean; error?: string; got?: string[] }> {
  try {
    const today = istDate()
    const cached = await cacheGet(payload, 'kundali')
    const old: Kundali | null = cached?.value?.date ? cached.value : null
    const complete = old?.date === today && old.panchang && old.daily
    // complete data: every 3 hours · incomplete or yesterday's: retry every 10 minutes
    if (!force && cached && Date.now() - cached.at < (complete ? 180 : 10) * 60_000) return { ok: true, skipped: true }
    const e = await env()
    const base = String(e.KUNDALI_API_URL || BASE).replace(/\/+$/, '')
    if (base === 'mock') {
      await cacheSet(payload, 'kundali', mock(today))
      return { ok: true, got: ['mock'] }
    }
    if (!/^https:\/\//.test(base)) return { ok: false, error: 'KUNDALI_API_URL https:// se shuru hona chahiye' }
    const headers: Record<string, string> = { 'User-Agent': UA, Accept: 'application/json' }
    if (e.KUNDALI_API_KEY) headers['X-API-Key'] = String(e.KUNDALI_API_KEY)
    const errs: string[] = []
    const get = async (path: string) => {
      try {
        const res = await fetch(base + path, { headers, signal: AbortSignal.timeout(15_000) })
        if (!res.ok) {
          errs.push(`${path.split('?')[0]} → ${res.status}`)
          return null
        }
        return await res.json()
      } catch (err: any) {
        errs.push(`${path.split('?')[0]} → ${String(err?.message || err).slice(0, 60)}`)
        return null
      }
    }
    const q = `lat=${PLACE.lat}&lon=${PLACE.lon}&tz=${PLACE.tz}`
    const [p, d, w] = await Promise.all([get(`/v1/panchang/day?date=${today}&${q}`), get(`/v1/rashifal?date=${today}&period=daily&tz=${PLACE.tz}`), get(`/v1/rashifal?date=${today}&period=weekly&tz=${PLACE.tz}`)])
    const next: Kundali = {
      date: today,
      panchang: okPanchang(p) && p.date === today ? p : old?.date === today ? old.panchang : null,
      daily: okRashifal(d) ? tidyRashifal(d) : old?.date === today ? old.daily : null,
      weekly: okRashifal(w) ? tidyRashifal(w) : old?.weekly && (old.weekly.span?.to || '') >= today ? old.weekly : null,
      festivals: old?.festivals || [],
      festDay: old?.festDay,
    }
    if (next.panchang?.events) next.panchang.events = next.panchang.events.slice(0, 8).map(tidyEvent)
    // the year's vrat / festival list: once a day is plenty
    if (next.festDay !== today || !next.festivals.length) {
      const till = istDate(Date.now() + 45 * 86400000)
      const years = [...new Set([today.slice(0, 4), till.slice(0, 4)])]
      const all: KEvent[] = []
      for (const y of years) {
        const f = await get(`/v1/festivals?year=${y}&${q}`)
        if (Array.isArray(f?.events)) all.push(...f.events)
      }
      // same day, one name inside the other ("देवउठनी एकादशी" / "देवउठनी (प्रबोधिनी) एकादशी") = one entry, the longer name
      const bare = (n: string) => n.replace(/\(.*?\)/g, ' ').replace(/\s+/g, ' ').trim()
      const uniq: KEvent[] = []
      for (const x of all.filter((x) => typeof x?.date === 'string' && x.date > today && x.date <= till && x.name_hi).sort((a, b) => a.date.localeCompare(b.date))) {
        const i = uniq.findIndex((u) => u.date === x.date && (bare(u.name_hi).includes(bare(x.name_hi)) || bare(x.name_hi).includes(bare(u.name_hi))))
        if (i < 0) uniq.push(x)
        else if (x.name_hi.length > uniq[i].name_hi.length) uniq[i] = x
      }
      const upcoming = uniq.slice(0, 40).map(tidyEvent)
      if (upcoming.length) {
        next.festivals = upcoming
        next.festDay = today
      }
    }
    await cacheSet(payload, 'kundali', next)
    const got = [next.panchang && 'panchang', next.daily && 'daily', next.weekly && 'weekly', next.festivals.length && `festivals ${next.festivals.length}`].filter(Boolean) as string[]
    return { ok: !!(next.panchang || next.daily), got, error: errs.length ? errs.join(' · ') : undefined }
  } catch (err: any) {
    return { ok: false, error: String(err?.message || err).slice(0, 120) }
  }
}

/** For pages: today's data from the cache (null parts when the API did not answer today). */
export async function getKundali(payload: Payload): Promise<(Kundali & { at: number }) | null> {
  const c = await cacheGet(payload, 'kundali').catch(() => null)
  const v: Kundali | undefined = c?.value
  if (!c || !v?.date) return null
  const today = istDate()
  return {
    date: today,
    panchang: v.date === today ? v.panchang : null,
    daily: v.date === today ? v.daily : null,
    weekly: v.weekly && (v.weekly.span?.to || v.date) >= today ? v.weekly : null,
    festivals: (v.festivals || []).filter((x) => x.date > today),
    at: c.at,
  }
}

export const KUNDALI_SITE = BASE
