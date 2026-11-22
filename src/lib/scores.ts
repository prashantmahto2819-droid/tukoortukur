/**
 * 📊 Live scoreboards.
 *
 *  1. Election tally ("scoreboards" collection): party | won | leading. Filled three ways:
 *     - automatically from the Election Commission's party-wise results page (results.eci.gov.in)
 *     - by pasting the table copied from that page (works even when the ECI site refuses robots)
 *     - by hand
 *  2. Cricket: live matches from a licensed data API (cricketdata.org / CricAPI). Works only when the
 *     Cloudflare secret CRICKET_API_KEY exists. Each change in a score is kept as a short update line.
 *
 * Only numbers (facts) are taken; no text is copied from any site.
 */
import type { Endpoint, Payload } from 'payload'
import { sql } from '@payloadcms/db-d1-sqlite'
import { hasRole } from '../access'

type Row = { label: string; short?: string; won: number; leading: number; color?: string }

const num = (v: unknown) => Number(String(v ?? '').replace(/[^\d]/g, '')) || 0
const strip = (h: string) =>
  h
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim()

/** Known parties: short name → Hindi name + colour (anything else keeps the ECI name, grey). */
const PARTY: Record<string, [string, string]> = {
  BJP: ['भाजपा', '#f97316'],
  INC: ['कांग्रेस', '#0ea5e9'],
  AAAP: ['आप', '#2563eb'],
  AAP: ['आप', '#2563eb'],
  SP: ['सपा', '#dc2626'],
  BSP: ['बसपा', '#1d4ed8'],
  AITC: ['टीएमसी', '#16a34a'],
  'CPI(M)': ['माकपा', '#b91c1c'],
  CPI: ['भाकपा', '#b91c1c'],
  SAD: ['शिअद', '#f59e0b'],
  RLD: ['रालोद', '#15803d'],
  'JD(U)': ['जदयू', '#16a34a'],
  RJD: ['राजद', '#15803d'],
  NCP: ['राकांपा', '#0891b2'],
  NPP: ['एनपीपी', '#ca8a04'],
  NPF: ['एनपीएफ', '#0d9488'],
  MGP: ['एमजीपी', '#ea580c'],
  GFP: ['जीएफपी', '#0f766e'],
  'AD(S)': ['अपना दल (एस)', '#7c3aed'],
  SBSP: ['सुभासपा', '#ca8a04'],
  UKD: ['उक्रांद', '#16a34a'],
  IND: ['निर्दलीय', '#6b7280'],
}

/** Full ECI party name → short code (the constituency table gives only the full name). */
const PARTY_FULL: Record<string, string> = {
  'bharatiya janata party': 'BJP',
  'indian national congress': 'INC',
  'aam aadmi party': 'AAAP',
  'samajwadi party': 'SP',
  'bahujan samaj party': 'BSP',
  'all india trinamool congress': 'AITC',
  'communist party of india (marxist)': 'CPI(M)',
  'communist party of india': 'CPI',
  'shiromani akali dal': 'SAD',
  'rashtriya lok dal': 'RLD',
  'janata dal (united)': 'JD(U)',
  'rashtriya janata dal': 'RJD',
  'nationalist congress party': 'NCP',
  "national people's party": 'NPP',
  'naga peoples front': 'NPF',
  'maharashtrawadi gomantak party': 'MGP',
  'goa forward party': 'GFP',
  'apna dal (soneylal)': 'AD(S)',
  'suheldev bharatiya samaj party': 'SBSP',
  'uttarakhand kranti dal': 'UKD',
  independent: 'IND',
}

/** "Bharatiya Janata Party - BJP" → { label: 'भाजपा', short: 'BJP', color } */
export function partyOf(raw: string): { label: string; short: string; color: string } {
  const name = raw.replace(/\s+/g, ' ').trim()
  const m = name.match(/^(.*?)\s+-\s+([A-Za-z()\-.& ]{1,16})$/)
  const short = (m ? m[2] : /^independent/i.test(name) ? 'IND' : '').trim().toUpperCase().replace(/\s+/g, '')
  const full = PARTY_FULL[name.toLowerCase()]
  if (full && !m) return { label: PARTY[full][0], short: full, color: PARTY[full][1] }
  const key = Object.keys(PARTY).find((k) => k.toUpperCase() === short)
  if (key) return { label: PARTY[key][0], short: key, color: PARTY[key][1] }
  return { label: (m ? m[1] : name).trim().slice(0, 60), short: short || '', color: '#6b7280' }
}

/**
 * Party-wise table → rows. Accepts the page's HTML or text copied from it
 * ("Bharatiya Janata Party - BJP 207 0 207" per line). The "Total" line is skipped.
 */
export function parsePartyTable(input: string): Row[] {
  const lines: string[][] = []
  if (/<tr[\s>]/i.test(input)) {
    for (const tr of input.match(/<tr[\s\S]*?<\/tr>/gi) || []) {
      const cells = (tr.match(/<t[dh][\s\S]*?<\/t[dh]>/gi) || []).map(strip)
      if (cells.length >= 4) lines.push(cells)
    }
  } else {
    for (const ln of input.split(/\r?\n/)) {
      const m = ln.trim().match(/^(.+?)[\s\t|,]+(\d+)[\s\t|,]+(\d+)[\s\t|,]+(\d+)$/)
      if (m) lines.push([m[1], m[2], m[3], m[4]])
    }
  }
  const rows: Row[] = []
  for (const c of lines) {
    const [name, won, leading, total] = [c[0], c[c.length - 3], c[c.length - 2], c[c.length - 1]]
    if (!/^\d+$/.test(won) || !/^\d+$/.test(leading) || !/^\d+$/.test(total)) continue
    if (/^(total|कुल)$/i.test(name.trim()) || !name.trim()) continue
    if (num(won) + num(leading) !== num(total)) continue // not the party-wise table
    const p = partyOf(name)
    rows.push({ label: p.label, short: p.short, won: num(won), leading: num(leading), color: p.color })
  }
  return rows.sort((a, b) => b.won + b.leading - (a.won + a.leading))
}

const ECI_HOST = 'results.eci.gov.in'

/** Read the ECI page for one board and save the numbers. Returns what happened (never throws). */
export async function refreshBoard(payload: Payload, board: any): Promise<{ ok: boolean; rows?: number; error?: string }> {
  const fail = async (error: string) => {
    await payload
      .update({ collection: 'scoreboards' as any, id: board.id, data: { lastError: error.slice(0, 200) } as any, overrideAccess: true, depth: 0 })
      .catch(() => null)
    return { ok: false, error }
  }
  let url: URL
  try {
    url = new URL(String(board.sourceUrl || ''))
  } catch {
    return fail('Link sahi nahi hai')
  }
  if (url.hostname !== ECI_HOST || url.protocol !== 'https:') return fail(`Sirf https://${ECI_HOST} ka party-wise link chalega`)
  try {
    const { fetchText, robotsBlock } = await import('./desk/feeds')
    if (await robotsBlock(url.toString()).catch(() => null)) return fail('ECI site apne aap padhne nahi deti — table copy karke "Paste" karein')
    const page = await fetchText(url.toString(), { timeout: 15_000 })
    const rows = parsePartyTable(page.text)
    if (!rows.length) return fail('Is page par party-wise table nahi mili (ECI ne roka ho sakta hai) — table copy karke "Paste" karein')
    await saveRows(payload, board.id, rows, 'ECI')
    return { ok: true, rows: rows.length }
  } catch (err: any) {
    return fail(`ECI page nahi khula (${String(err?.message || err).slice(0, 80)}) — table copy karke "Paste" karein`)
  }
}

async function saveRows(payload: Payload, id: number | string, rows: Row[], via: string) {
  await payload.update({
    collection: 'scoreboards' as any,
    id,
    overrideAccess: true,
    depth: 0,
    data: { rows, lastFetchedAt: new Date().toISOString(), lastError: null, lastVia: via } as any,
  })
}

// ───────────────────────── 🏏 Cricket ─────────────────────────

const TEAMS_HI: Record<string, string> = {
  India: 'भारत', Australia: 'ऑस्ट्रेलिया', England: 'इंग्लैंड', Pakistan: 'पाकिस्तान', 'New Zealand': 'न्यूज़ीलैंड', 'South Africa': 'दक्षिण अफ्रीका',
  'Sri Lanka': 'श्रीलंका', Bangladesh: 'बांग्लादेश', Afghanistan: 'अफ़ग़ानिस्तान', 'West Indies': 'वेस्टइंडीज़', Ireland: 'आयरलैंड', Zimbabwe: 'ज़िम्बाब्वे',
  Netherlands: 'नीदरलैंड', Nepal: 'नेपाल', Scotland: 'स्कॉटलैंड', 'United Arab Emirates': 'यूएई', Oman: 'ओमान', 'United States of America': 'अमेरिका', Namibia: 'नामीबिया',
  'India Women': 'भारत महिला', 'Australia Women': 'ऑस्ट्रेलिया महिला', 'England Women': 'इंग्लैंड महिला', 'Pakistan Women': 'पाकिस्तान महिला',
  'New Zealand Women': 'न्यूज़ीलैंड महिला', 'South Africa Women': 'दक्षिण अफ्रीका महिला', 'Sri Lanka Women': 'श्रीलंका महिला', 'Bangladesh Women': 'बांग्लादेश महिला', 'West Indies Women': 'वेस्टइंडीज़ महिला',
  'India A': 'भारत ए', 'India U19': 'भारत अंडर-19',
  'Chennai Super Kings': 'चेन्नई सुपर किंग्स', 'Mumbai Indians': 'मुंबई इंडियंस', 'Royal Challengers Bengaluru': 'आरसीबी', 'Kolkata Knight Riders': 'केकेआर',
  'Delhi Capitals': 'दिल्ली कैपिटल्स', 'Rajasthan Royals': 'राजस्थान रॉयल्स', 'Punjab Kings': 'पंजाब किंग्स', 'Sunrisers Hyderabad': 'सनराइज़र्स हैदराबाद',
  'Gujarat Titans': 'गुजरात टाइटंस', 'Lucknow Super Giants': 'लखनऊ सुपर जायंट्स', Chhattisgarh: 'छत्तीसगढ़',
}
const hiTeam = (n: string) => TEAMS_HI[n] || n

export type Match = {
  id: string
  name: string
  type: string
  status: string
  teams: { name: string; hi: string; score: string }[]
  live: boolean
  ended: boolean
  startsAt?: string
  venue?: string
  updates: { at: string; text: string }[]
}

/** Is this a match our readers follow? India, internationals, IPL sides, Chhattisgarh. */
const wanted = (teams: string[]) => teams.some((t) => TEAMS_HI[t] !== undefined)

/** One innings line: "243/5 (42.3)" */
const inn = (s: any) => `${s.r ?? 0}/${s.w ?? 0}${s.o !== undefined ? ` (${s.o})` : ''}`

/** CricAPI v1 "currentMatches" → our matches (defensive: unknown shapes are skipped). */
export function parseCricket(json: any): Omit<Match, 'updates'>[] {
  const out: Omit<Match, 'updates'>[] = []
  for (const m of Array.isArray(json?.data) ? json.data : []) {
    const teams: string[] = Array.isArray(m?.teams) ? m.teams.map((t: any) => String(t)) : []
    if (teams.length !== 2 || !m?.id || !wanted(teams)) continue
    const scores: any[] = Array.isArray(m.score) ? m.score : []
    const scoreOf = (team: string) =>
      scores
        .filter((s) => String(s?.inning || '').toLowerCase().startsWith(team.toLowerCase()))
        .map(inn)
        .join(' & ')
    out.push({
      id: String(m.id),
      name: String(m.name || teams.join(' vs ')).slice(0, 160),
      type: String(m.matchType || '').toUpperCase(),
      status: String(m.status || '').slice(0, 200),
      teams: teams.map((t) => ({ name: t, hi: hiTeam(t), score: scoreOf(t) })),
      live: Boolean(m.matchStarted) && !m.matchEnded,
      ended: Boolean(m.matchEnded),
      startsAt: m.dateTimeGMT ? `${String(m.dateTimeGMT).replace(/Z$/, '')}Z` : undefined,
      venue: m.venue ? String(m.venue).slice(0, 120) : undefined,
    })
  }
  return out
}

async function cacheDb(payload: Payload) {
  const db = (payload.db as any).drizzle
  await db.run(sql`CREATE TABLE IF NOT EXISTS live_cache (key text PRIMARY KEY NOT NULL, json text, at text)`)
  return db
}
export async function cacheGet(payload: Payload, key: string): Promise<{ value: any; at: number } | null> {
  const db = await cacheDb(payload)
  const row: any = await db.get(sql`SELECT json, at FROM live_cache WHERE key = ${key}`)
  if (!row) return null
  const json = row.json ?? row[0]
  const at = row.at ?? row[1]
  try {
    return { value: JSON.parse(json), at: Date.parse(at) || 0 }
  } catch {
    return null
  }
}
export async function cacheSet(payload: Payload, key: string, value: unknown) {
  const db = await cacheDb(payload)
  await db.run(sql`INSERT OR REPLACE INTO live_cache (key, json, at) VALUES (${key}, ${JSON.stringify(value)}, ${new Date().toISOString()})`)
}

async function env(): Promise<Record<string, any>> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare')
    const c = await getCloudflareContext({ async: true })
    return { ...(process.env as any), ...(c.env as any) }
  } catch {
    return process.env as any
  }
}

/** Merge fresh scores into what we have: a changed score adds one update line (newest first, 40 kept). */
export function mergeMatches(old: Match[], fresh: Omit<Match, 'updates'>[], now = new Date().toISOString()): Match[] {
  const byId = new Map(old.map((m) => [m.id, m]))
  const out: Match[] = fresh.map((f) => {
    const prev = byId.get(f.id)
    const line = f.teams.filter((t) => t.score).map((t) => `${t.hi} ${t.score}`).join(' | ')
    const was = prev ? prev.teams.filter((t) => t.score).map((t) => `${t.hi} ${t.score}`).join(' | ') : ''
    const updates = prev?.updates ? [...prev.updates] : []
    if (line && line !== was) updates.unshift({ at: now, text: line })
    if (f.ended && f.status && (!prev || prev.status !== f.status)) updates.unshift({ at: now, text: `🏁 ${f.status}` })
    return { ...f, updates: updates.slice(0, 40) }
  })
  // keep a finished match visible for 6 hours after it leaves the feed
  for (const m of old) {
    if (!out.some((x) => x.id === m.id) && m.ended && m.updates[0] && Date.now() - Date.parse(m.updates[0].at) < 6 * 3600_000) out.push(m)
  }
  return out.sort((a, b) => Number(b.live) - Number(a.live) || Number(a.ended) - Number(b.ended))
}

export async function refreshCricket(payload: Payload, opts: { force?: boolean } = {}): Promise<{ ok: boolean; matches?: number; error?: string; skipped?: string }> {
  const e = await env()
  const key = e.CRICKET_API_KEY
  if (!key) return { ok: false, skipped: 'CRICKET_API_KEY secret nahi hai' }
  const cached = await cacheGet(payload, 'cricket')
  const old: Match[] = cached?.value?.matches || []
  // free plan = 100 calls a day → every 15 minutes; CRICKET_POLL_MIN lowers it on a paid plan
  const gap = Math.max(1, Number(e.CRICKET_POLL_MIN) || 15) * 60_000
  if (!opts.force && cached && Date.now() - cached.at < gap - 20_000) return { ok: true, skipped: 'abhi taza hai', matches: old.length }
  if (key === 'mock-for-tests') {
    // test harness only: a fixed match whose score moves, so the flow can be checked without the real API
    const n = (old[0]?.updates.length || 0) + 1
    const matches = mergeMatches(
      old,
      parseCricket({ data: [{ id: 'mock1', name: 'India vs New Zealand, 2nd ODI', matchType: 'odi', status: 'Live', venue: 'Raipur', teams: ['India', 'New Zealand'], score: [{ r: 286, w: 7, o: 50, inning: 'India Inning 1' }, { r: 200 + n * 7, w: n, o: 40 + n, inning: 'New Zealand Inning 1' }], matchStarted: true, matchEnded: false }] }),
    )
    await cacheSet(payload, 'cricket', { matches, hits: 'mock' })
    return { ok: true, matches: matches.length }
  }
  try {
    const res = await fetch(`https://api.cricapi.com/v1/currentMatches?apikey=${encodeURIComponent(String(key))}&offset=0`, { signal: AbortSignal.timeout(15_000) })
    const j: any = await res.json().catch(() => null)
    if (!res.ok || !j || j.status !== 'success') {
      const error = String(j?.reason || j?.status || `HTTP ${res.status}`).slice(0, 160)
      await cacheSet(payload, 'cricket', { matches: old, error })
      return { ok: false, error }
    }
    const matches = mergeMatches(old, parseCricket(j))
    await cacheSet(payload, 'cricket', { matches, hits: j.info ? `${j.info.hitsToday}/${j.info.hitsLimit}` : undefined })
    return { ok: true, matches: matches.length }
  } catch (err: any) {
    return { ok: false, error: String(err?.message || err).slice(0, 160) }
  }
}

let lastTick = 0
/** Cron (every minute): refresh auto election boards every 3 minutes and cricket when due. Never throws. */
export async function tickScores(payload: Payload) {
  try {
    await refreshCricket(payload)
    await import('./weather').then((m) => m.refreshWeather(payload)).catch(() => null)
    await import('./videoCompress').then((m) => m.tickVideo(payload)).catch(() => null)
    await import('./notices').then((m) => m.syncNotices(payload)).catch(() => null)
    await import('./kundali').then((m) => m.refreshKundali(payload)).catch(() => null)
    if (Date.now() - lastTick < 170_000) return
    lastTick = Date.now()
    const res = await payload.find({
      collection: 'scoreboards' as any,
      where: { and: [{ active: { equals: true } }, { auto: { equals: true } }, { sourceUrl: { exists: true } }] },
      limit: 6,
      depth: 0,
      overrideAccess: true,
    })
    for (const b of res.docs as any[]) {
      // be polite to the ECI site: one read per board in ~3 minutes, whichever server instance runs
      if (b.sourceUrl && (!b.lastFetchedAt || Date.now() - Date.parse(b.lastFetchedAt) > 150_000)) await refreshBoard(payload, b)
      if (b.sourceUrl && b.kind === 'election') {
        const sc = await cacheGet(payload, `seats:${b.id}`).catch(() => null)
        if (!sc || Date.now() - sc.at > 330_000) await refreshSeats(payload, b)
      }
    }
  } catch (err) {
    payload.logger.error({ err, msg: 'scores tick failed' })
  }
}

const boardOut = (b: any) => {
  const rows = (b.rows || []).map((r: any) => ({ label: r.label, short: r.short || '', won: r.won || 0, leading: r.leading || 0, color: r.color || '#6b7280' }))
  const done = rows.reduce((n: number, r: any) => n + r.won + r.leading, 0)
  return {
    id: b.id,
    title: b.title,
    kind: b.kind,
    note: b.note || '',
    totalSeats: b.totalSeats || 0,
    majority: b.majority || (b.totalSeats ? Math.floor(b.totalSeats / 2) + 1 : 0),
    rows,
    counted: done,
    declared: rows.reduce((n: number, r: any) => n + r.won, 0),
    updatedAt: b.lastFetchedAt || b.updatedAt,
    official: b.lastVia === 'ECI' || b.lastVia === 'paste',
  }
}

const mgr = (req: any) => hasRole(req.user, 'admin', 'editor')

export const scoreEndpoints: Endpoint[] = [
  {
    // GET /api/scoreboards/live — everything the site shows: active tallies + cricket matches
    path: '/live',
    method: 'get',
    handler: async (req) => {
      const [boards, cricket] = await Promise.all([
        req.payload.find({ collection: 'scoreboards' as any, where: { active: { equals: true } }, sort: '-updatedAt', limit: 6, depth: 0, overrideAccess: true }),
        cacheGet(req.payload, 'cricket').catch(() => null),
      ])
      const fresh = cricket && Date.now() - cricket.at < 3 * 3600_000
      return Response.json(
        { boards: boards.docs.map(boardOut), matches: fresh ? cricket!.value?.matches || [] : [], at: new Date().toISOString() },
        { headers: { 'Cache-Control': 'public, max-age=30' } },
      )
    },
  },
  {
    // POST /api/scoreboards/:id/refresh — read the ECI page now
    path: '/:id/refresh',
    method: 'post',
    handler: async (req) => {
      if (!mgr(req)) return Response.json({ error: 'Anumati nahi' }, { status: 403 })
      const b: any = await req.payload.findByID({ collection: 'scoreboards' as any, id: req.routeParams?.id as string, depth: 0, overrideAccess: true }).catch(() => null)
      if (!b) return Response.json({ error: 'Nahi mila' }, { status: 404 })
      return Response.json(await refreshBoard(req.payload, b))
    },
  },
  {
    // POST /api/scoreboards/:id/paste { text } — table copied from the ECI page
    path: '/:id/paste',
    method: 'post',
    handler: async (req) => {
      if (!mgr(req)) return Response.json({ error: 'Anumati nahi' }, { status: 403 })
      const body: any = await (req as any).json?.().catch(() => ({}))
      const rows = parsePartyTable(String(body?.text || ''))
      if (!rows.length) return Response.json({ ok: false, error: 'Table samajh nahi aayi. Har line aise ho: Party ka naam, Won, Leading, Total' })
      await saveRows(req.payload, req.routeParams?.id as string, rows, 'paste')
      return Response.json({ ok: true, rows: rows.length })
    },
  },
  {
    // GET /api/scoreboards/:id/seats — seat-by-seat results of an active board
    path: '/:id/seats',
    method: 'get',
    handler: async (req) => {
      const id = req.routeParams?.id as string
      const b: any = await req.payload.findByID({ collection: 'scoreboards' as any, id, depth: 0, overrideAccess: true }).catch(() => null)
      if (!b || !b.active) return Response.json({ seats: [] }, { status: 404 })
      const c = await cacheGet(req.payload, `seats:${id}`).catch(() => null)
      return Response.json({ seats: c?.value?.seats || [], at: c ? new Date(c.at).toISOString() : null }, { headers: { 'Cache-Control': 'public, max-age=60' } })
    },
  },
  {
    // POST /api/scoreboards/:id/refresh-seats — read ECI's constituency pages now
    path: '/:id/refresh-seats',
    method: 'post',
    handler: async (req) => {
      if (!mgr(req)) return Response.json({ error: 'Anumati nahi' }, { status: 403 })
      const b: any = await req.payload.findByID({ collection: 'scoreboards' as any, id: req.routeParams?.id as string, depth: 0, overrideAccess: true }).catch(() => null)
      if (!b) return Response.json({ error: 'Nahi mila' }, { status: 404 })
      return Response.json(await refreshSeats(req.payload, b))
    },
  },
  {
    // POST /api/scoreboards/:id/hindi-names — Devanagari spellings for seat and candidate names (AI desk; press again for the rest)
    path: '/:id/hindi-names',
    method: 'post',
    handler: async (req) => {
      if (!mgr(req)) return Response.json({ error: 'Anumati nahi' }, { status: 403 })
      const id = Number(req.routeParams?.id)
      const cached = await cacheGet(req.payload, `seats:${id}`).catch(() => null)
      const seats: Seat[] = cached?.value?.seats || []
      if (!seats.length) return Response.json({ ok: false, error: 'Pehle seat ke nateeje laayein' })
      const dict: Record<string, string> = (await cacheGet(req.payload, 'hi-names').catch(() => null))?.value?.map || {}
      const want = [...new Set(seats.flatMap((x) => [!x.nameHi && x.name, !x.leadHi && x.lead, !x.trailHi && x.trail]).filter((x): x is string => !!x && !dict[x]))]
      const { generate, getSettings } = await import('./desk/ai')
      const st = await getSettings(req.payload)
      let made = 0
      let error = ''
      // 3 calls of 40 names a press keeps one press inside the request time limit
      for (let i = 0; i < Math.min(want.length, 120); i += 40) {
        const part = want.slice(i, i + 40)
        try {
          const r = await generate(req.payload, st, {
            task: 'brief',
            system:
              'You write Indian place names and personal names in Hindi (Devanagari) exactly as Hindi newspapers spell them. Transliterate only — never translate, never add or drop a word. Reply with JSON only: {"names": {"<name as given>": "<Devanagari>"}} with one entry for every name given.',
            user: JSON.stringify(part),
            maxTokens: 3000,
            userId: (req.user as any)?.id,
            mock: () => JSON.stringify({ names: Object.fromEntries(part.map((x) => [x, `हि:${x}`])) }),
          })
          const j = JSON.parse(r.text.replace(/^```(?:json)?|```$/g, '').trim())
          for (const [en, hi] of Object.entries(j?.names || {})) {
            // only Devanagari answers for names we asked about
            if (part.includes(en) && typeof hi === 'string' && /[\u0900-\u097F]/.test(hi) && hi.length <= 80) {
              dict[en] = hi.trim()
              made++
            }
          }
        } catch (err: any) {
          error = String(err?.message || err).slice(0, 160)
          break
        }
      }
      if (made) await cacheSet(req.payload, 'hi-names', { map: dict })
      // read the seats again: the cron may have refreshed them while the AI was writing
      const now: Seat[] = (await cacheGet(req.payload, `seats:${id}`).catch(() => null))?.value?.seats || seats
      const out = now.map((x) => ({ ...x, nameHi: x.nameHi || dict[x.name], leadHi: x.leadHi || dict[x.lead], trailHi: x.trailHi || dict[x.trail] }))
      await cacheSet(req.payload, `seats:${id}`, { seats: out })
      const left = out.filter((x) => !x.nameHi || !x.leadHi || (x.trail && !x.trailHi)).length
      return Response.json({ ok: made > 0 || !left, made, left, error: error || undefined })
    },
  },
  {
    // POST /api/scoreboards/:id/hindi-clear — drop the Hindi spellings of this board (when the AI got names wrong)
    path: '/:id/hindi-clear',
    method: 'post',
    handler: async (req) => {
      if (!mgr(req)) return Response.json({ error: 'Anumati nahi' }, { status: 403 })
      const id = Number(req.routeParams?.id)
      const seats: Seat[] = (await cacheGet(req.payload, `seats:${id}`).catch(() => null))?.value?.seats || []
      await cacheSet(req.payload, `seats:${id}`, { seats: seats.map(({ nameHi: _a, leadHi: _b, trailHi: _c, ...x }) => x) })
      await cacheSet(req.payload, 'hi-names', { map: {} })
      return Response.json({ ok: true })
    },
  },
  {
    // POST /api/scoreboards/:id/paste-seats { text, clear } — rows copied from ECI's constituency table (page by page; they add up)
    path: '/:id/paste-seats',
    method: 'post',
    handler: async (req) => {
      if (!mgr(req)) return Response.json({ error: 'Anumati nahi' }, { status: 403 })
      const id = req.routeParams?.id as string
      const body: any = await (req as any).json?.().catch(() => ({}))
      if (body?.clear) {
        await cacheSet(req.payload, `seats:${id}`, { seats: [] })
        return Response.json({ ok: true, total: 0 })
      }
      const fresh = parseSeats(String(body?.text || ''))
      if (!fresh.length) return Response.json({ ok: false, error: 'Seat ki table samajh nahi aayi. ECI ke "Constituency Wise" page ki poori table copy karke chipkaayein.' })
      const old = (await cacheGet(req.payload, `seats:${id}`))?.value?.seats || []
      const all = mergeSeats(old, fresh)
      await cacheSet(req.payload, `seats:${id}`, { seats: all })
      return Response.json({ ok: true, added: fresh.length, total: all.length })
    },
  },
  {
    // POST /api/scoreboards/kundali-refresh — read panchang + rashifal from the Kundali API now (shows what came / what failed)
    path: '/kundali-refresh',
    method: 'post',
    handler: async (req) => {
      if (!mgr(req)) return Response.json({ error: 'Anumati nahi' }, { status: 403 })
      const { refreshKundali } = await import('./kundali')
      return Response.json(await refreshKundali(req.payload, true))
    },
  },
  {
    // POST /api/scoreboards/weather-refresh — fetch the weather now (shows why it failed, if it did)
    path: '/weather-refresh',
    method: 'post',
    handler: async (req) => {
      if (!mgr(req)) return Response.json({ error: 'Anumati nahi' }, { status: 403 })
      const { refreshWeather } = await import('./weather')
      return Response.json(await refreshWeather(req.payload, true))
    },
  },
  {
    // POST /api/scoreboards/cricket-refresh — fetch cricket now (shows why it is off / failing)
    path: '/cricket-refresh',
    method: 'post',
    handler: async (req) => {
      if (!mgr(req)) return Response.json({ error: 'Anumati nahi' }, { status: 403 })
      const r = await refreshCricket(req.payload, { force: true })
      const c = await cacheGet(req.payload, 'cricket').catch(() => null)
      return Response.json({ ...r, hits: c?.value?.hits, list: (c?.value?.matches || []).map((m: Match) => `${m.name} — ${m.status}`) })
    },
  },
]


// ───────────────────────── 🗳️ Seat-by-seat results ─────────────────────────

export type Seat = {
  no: number
  name: string
  lead: string
  leadParty: string
  leadShort: string
  color: string
  trail: string
  trailParty: string
  margin: number
  round: string
  status: string
  declared: boolean
  /** Devanagari spellings (made by the AI desk on request, kept across refreshes) */
  nameHi?: string
  leadHi?: string
  trailHi?: string
}

const titleCase = (v: string) => v.toLowerCase().replace(/(^|[\s\-.(])([a-z])/g, (_, a, b) => a + b.toUpperCase())
/** "Bharatiya Janata Partyi Party Wise State Trends …" → "Bharatiya Janata Party" */
const partyCell = (v: string) => {
  const cut = v.split(/\s*i?\s*Party Wise State Trends/i)
  return (cut.length > 1 ? cut[0].replace(/i$/, '') : v.replace(/\s+i$/, '')).trim()
}

function seatFrom(c: string[]): Seat | null {
  if (c.length < 9) return null
  const [name, no, lead, lp, trail, tp, margin, round, status] = c
  if (!/^\d{1,3}$/.test(no.trim()) || !name.trim() || /^constituency$/i.test(name.trim())) return null
  const p = partyOf(partyCell(lp))
  const t = partyOf(partyCell(tp))
  return {
    no: Number(no),
    name: titleCase(name.trim()).slice(0, 60),
    lead: titleCase(lead.trim()).slice(0, 70),
    leadParty: p.label,
    leadShort: p.short,
    color: p.color,
    trail: titleCase(trail.trim()).slice(0, 70),
    trailParty: t.short || t.label,
    margin: num(margin),
    round: round.trim().slice(0, 12),
    status: status.trim().slice(0, 40),
    declared: /declared/i.test(status),
  }
}

/** Top-level cells of every row of the outermost data table (cells may contain nested tooltip tables). */
function outerRows(html: string): string[][] {
  const rows: string[][] = []
  const re = /<(\/?)(table|tr|td|th)\b[^>]*>/gi
  let depth = 0 // table depth
  let rowDepth = -1
  let cell: { start: number; depth: number } | null = null
  let cur: string[] | null = null
  let m: RegExpExecArray | null
  while ((m = re.exec(html))) {
    const close = m[1] === '/'
    const tag = m[2].toLowerCase()
    if (tag === 'table') depth += close ? -1 : 1
    else if (tag === 'tr') {
      if (!close && !cell) {
        cur = []
        rowDepth = depth
      } else if (close && cur && depth === rowDepth && !cell) {
        rows.push(cur)
        cur = null
      }
    } else if (cur && depth === rowDepth) {
      if (!close && !cell) cell = { start: re.lastIndex, depth }
      else if (close && cell && cell.depth === depth) {
        cur.push(strip(html.slice(cell.start, m.index)))
        cell = null
      }
    }
  }
  return rows
}

/** Constituency-wise page (HTML) or rows copied from it (tab-separated text) → seats. */
export function parseSeats(input: string): Seat[] {
  const out: Seat[] = []
  if (/<tr[\s>]/i.test(input)) {
    for (const r of outerRows(input)) {
      const s = seatFrom(r)
      if (s) out.push(s)
    }
  } else {
    for (const ln of input.split(/\r?\n/)) {
      const cells = ln.split(/\t+|\s{2,}|\s*\|\s*/).map((x) => x.trim()).filter((x) => x && x !== 'i')
      const s = seatFrom(cells)
      if (s) out.push(s)
    }
  }
  return out
}

/** partywiseresult-S25.htm → (n) => …/statewiseS25{n}.htm */
function seatPages(sourceUrl: string): ((n: number) => string) | null {
  const m = String(sourceUrl || '').match(/^(https:\/\/results\.eci\.gov\.in\/[^/]+\/)partywiseresult-([A-Z]\d{2})\.htm/i)
  return m ? (n) => `${m[1]}statewise${m[2]}${n}.htm` : null
}

const mergeSeats = (old: Seat[], fresh: Seat[]) => {
  const by = new Map(old.map((s) => [s.no, s]))
  for (const s of fresh) {
    const o = by.get(s.no)
    // a refresh brings English only: keep the Hindi spelling while the English name is unchanged
    by.set(s.no, { ...s, nameHi: s.nameHi || (o?.name === s.name ? o.nameHi : undefined), leadHi: s.leadHi || (o?.lead === s.lead ? o.leadHi : undefined), trailHi: s.trailHi || (o?.trail === s.trail ? o.trailHi : undefined) })
  }
  return [...by.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/** Read all constituency pages of a board's state (20 seats a page). Never throws. */
export async function refreshSeats(payload: Payload, board: any): Promise<{ ok: boolean; seats?: number; error?: string }> {
  const page = seatPages(board.sourceUrl)
  if (!page) return { ok: false, error: 'Seat-wise ke liye party-wise link "…/partywiseresult-S24.htm" jaisa hona chahiye' }
  try {
    const { fetchText } = await import('./desk/feeds')
    const max = Math.min(25, Math.max(1, Math.ceil((Number(board.totalSeats) || 500) / 20)))
    let all: Seat[] = []
    for (let n = 1; n <= max; n += 3) {
      const got = await Promise.all(
        [n, n + 1, n + 2].filter((x) => x <= max).map((x) => fetchText(page(x), { timeout: 15_000 }).then((r) => parseSeats(r.text)).catch(() => [] as Seat[])),
      )
      all = all.concat(...got)
      if (got.some((g) => !g.length)) break // past the last page (or blocked)
    }
    if (!all.length) return { ok: false, error: 'Seat-wise pages nahi khule (ECI ne roka ho sakta hai) — seat ki table copy karke "Paste" karein' }
    const old = (await cacheGet(payload, `seats:${board.id}`))?.value?.seats || []
    await cacheSet(payload, `seats:${board.id}`, { seats: mergeSeats(old, all) })
    return { ok: true, seats: all.length }
  } catch (err: any) {
    return { ok: false, error: String(err?.message || err).slice(0, 120) }
  }
}
