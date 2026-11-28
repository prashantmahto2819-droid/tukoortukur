/**
 * Reading sources politely: robots.txt is respected, every request has a timeout and a size cap,
 * and the desk identifies itself. Parsing is plain string work (no DOM in Workers).
 */
// Honest bot identity in the usual "compatible" form (some government firewalls block other shapes)
export const UA = 'Mozilla/5.0 (compatible; TukoorTukurNewsDesk/1.0; +https://tukoortukur.com/about)'
const MAX_BYTES = 2_500_000
const MAX_PDF = 8_000_000

export type FeedEntry = { title: string; link: string; published?: string; summary?: string; image?: string }

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…' }

export const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : ''
    }
    return ENT[e.toLowerCase()] ?? m
  })

const unCdata = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')

/** HTML → plain text (one line). */
export const plain = (s: string) =>
  decode(
    unCdata(s)
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/\s+/g, ' ')
    .trim()

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const tag = (block: string, name: string): string | undefined => {
  const m = block.match(new RegExp(`<${esc(name)}(?:\\s[^>]*)?>([\\s\\S]*?)</${esc(name)}>`, 'i'))
  return m ? m[1] : undefined
}
const attr = (block: string, re: RegExp) => {
  const m = block.match(re)
  return m ? decode(m[1]) : undefined
}

// ---------- 🇮🇳 India reader ----------
// Many *.gov.in / *.nic.in sites accept connections only from inside India, and this server is often
// abroad. When such a site does not answer, the page is read through our own small reader that runs
// on a computer in India (tools/india-reader). Variable INDIA_READER_URL + secret INDIA_READER_KEY.
// A 403 is tried through the reader ONCE: many NIC-hosted sites (PIB, PMO, MEA…) answer "Access Denied" to
// every network outside India, robots.txt included — that is the same wall as the silent ones, not a "no" to us.
// When the reader gets 403 as well, it IS a "no": the host is then left alone (for 6 hours at a time), and in
// every case the site's robots.txt, read from inside India, still decides what may be fetched.

const indiaHost = (h: string) => /\.(gov|nic)\.in$/i.test(h)
const viaReader = new Map<string, number>() // host → use the reader straight away until this time
const refused = new Map<string, number>() // host → said no from inside India too: no reader until this time
let readerCfg: { at: number; url: string; key: string; always: boolean } | null = null

async function reader(): Promise<{ url: string; key: string; always: boolean } | null> {
  if (!readerCfg || Date.now() - readerCfg.at > 300_000) {
    let env: Record<string, any> = process.env as any
    try {
      const { getCloudflareContext } = await import('@opennextjs/cloudflare')
      env = { ...env, ...((await getCloudflareContext({ async: true })).env as any) }
    } catch {
      /* not on Cloudflare (tests) */
    }
    const url = String(env.INDIA_READER_URL || '').replace(/\/+$/, '')
    const key = String(env.INDIA_READER_KEY || '')
    // tests only: a reader on the same machine may be plain http
    const okUrl = /^https:\/\//.test(url) || (env.NEWSDESK_MOCK === '1' && /^http:\/\/127\.0\.0\.1:\d+$/.test(url))
    // INDIA_READER_ALWAYS=1: Indian government sites are read through the reader without trying directly first
    readerCfg = { at: Date.now(), url: okUrl && key.length >= 24 ? url : '', key, always: env.INDIA_READER_ALWAYS === '1' }
  }
  return readerCfg.url ? readerCfg : null
}

export const readerStatus = async () => {
  const r = await reader()
  if (!r) return { set: false as const }
  try {
    const res = await fetch(`${r.url}/ping`, { headers: { 'x-reader-key': r.key }, signal: AbortSignal.timeout(10_000) })
    const j: any = await res.json().catch(() => null)
    return { set: true as const, ok: res.ok && j?.ok === true, status: res.status, error: res.ok ? undefined : String(j?.error || `HTTP ${res.status}`) }
  } catch (err: any) {
    return { set: true as const, ok: false, error: String(err?.message || err).slice(0, 120) }
  }
}

type Got = { status: number; type: string; text: string; url: string; len: number; buf?: ArrayBuffer }

async function direct(url: string, headers: Record<string, string>, timeout: number, bin = false): Promise<Got> {
  const res = await fetch(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(timeout) })
  const len = Number(res.headers.get('content-length') || 0)
  const got: Got = { status: res.status, type: res.headers.get('content-type') || '', text: '', url: res.url || url, len }
  // the body is read only when it will be used
  if (res.ok && len <= (bin ? MAX_PDF : MAX_BYTES)) {
    if (bin) got.buf = await res.arrayBuffer()
    else got.text = await res.text()
  }
  return got
}

async function throughReader(r: { url: string; key: string }, url: string, accept: string, timeout: number, bin = false): Promise<Got> {
  const res = await fetch(`${r.url}/read?u=${encodeURIComponent(url)}&accept=${encodeURIComponent(accept)}`, { headers: { 'x-reader-key': r.key }, signal: AbortSignal.timeout(Math.max(timeout, 30_000)) })
  const up = Number(res.headers.get('x-upstream-status') || 0)
  if (!up) {
    const j: any = await res.json().catch(() => null)
    throw new Error(`India reader: ${String(j?.error || `HTTP ${res.status}`).slice(0, 100)}`)
  }
  const got: Got = { status: up, type: res.headers.get('content-type') || '', text: '', url: res.headers.get('x-upstream-url') || url, len: 0 }
  if (up >= 200 && up < 300) {
    if (bin) got.buf = await res.arrayBuffer()
    else got.text = await res.text()
    got.len = bin ? got.buf!.byteLength : got.text.length
  }
  return got
}

/** One GET, with the India reader as the second road for Indian government sites that don't answer. */
async function reach(url: string, headers: Record<string, string>, timeout: number, bin = false): Promise<Got> {
  const host = new URL(url).hostname
  const r = indiaHost(host) ? await reader() : null
  const accept = headers.accept || '*/*'
  if (r && (r.always || (viaReader.get(host) || 0) > Date.now())) return throughReader(r, url, accept, timeout, bin)
  try {
    // with a reader at hand, a silent site is given 8 seconds, not the full wait
    const got = await direct(url, headers, r ? Math.min(timeout, 8_000) : timeout, bin)
    // 520–530: the connection to the site itself could not be made (seen from abroad)
    if (r && got.status >= 520 && got.status <= 530) {
      viaReader.set(host, Date.now() + 6 * 3600_000)
      return throughReader(r, url, accept, timeout, bin)
    }
    if (r && got.status === 403 && (refused.get(host) || 0) < Date.now()) {
      const inside = await throughReader(r, url, accept, timeout, bin).catch(() => null)
      if (inside && inside.status !== 403) {
        viaReader.set(host, Date.now() + 6 * 3600_000)
        return inside
      }
      refused.set(host, Date.now() + 6 * 3600_000)
    }
    return got
  } catch (err) {
    if (!r) throw err
    viaReader.set(host, Date.now() + 6 * 3600_000)
    return throughReader(r, url, accept, timeout, bin)
  }
}

export async function fetchText(url: string, init: { headers?: Record<string, string>; timeout?: number } = {}) {
  const go = (accept: string) => reach(url, { 'user-agent': UA, accept, 'accept-language': 'hi-IN,hi;q=0.9,en-IN;q=0.8,en;q=0.7', ...(init.headers || {}) }, init.timeout ?? 20_000)
  let res = await go('application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.9, */*;q=0.5')
  if (res.status === 406) res = await go('*/*') // some servers reject a specific Accept list
  if (res.status < 200 || res.status >= 300) throw new Error(`HTTP ${res.status}${res.status === 403 ? ' (site ne mana kiya — firewall)' : ''}`)
  if (res.len > MAX_BYTES) throw new Error('bahut badi file')
  return { text: res.text.length > MAX_BYTES ? res.text.slice(0, MAX_BYTES) : res.text, type: res.type, url: res.url }
}

// ---------- robots.txt ----------

type Rules = { allow: string[]; disallow: string[] }
const robotsCache = new Map<string, { at: number; rules: Rules | null }>()

export function parseRobots(txt: string): Rules | null {
  const groups: { agents: string[]; rules: Rules }[] = []
  let cur: { agents: string[]; rules: Rules } | null = null
  let lastWasAgent = false
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim()
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i)
    if (!m) continue
    const key = m[1].toLowerCase()
    const val = m[2].trim()
    if (key === 'user-agent') {
      if (!cur || !lastWasAgent) {
        cur = { agents: [], rules: { allow: [], disallow: [] } }
        groups.push(cur)
      }
      cur.agents.push(val.toLowerCase())
      lastWasAgent = true
      continue
    }
    lastWasAgent = false
    if (!cur) continue
    if (key === 'allow' && val) cur.rules.allow.push(val)
    if (key === 'disallow' && val) cur.rules.disallow.push(val)
  }
  const mine = groups.find((g) => g.agents.some((a) => a !== '*' && 'tukoortukurnewsdesk'.includes(a.replace(/\/.*/, ''))))
  const star = groups.find((g) => g.agents.includes('*'))
  return (mine || star)?.rules || null
}

const ruleMatch = (path: string, rule: string) => {
  const re = new RegExp('^' + rule.split('*').map(esc).join('.*').replace(/\\\$$/, '$'))
  return re.test(path)
}

export function robotsRule(rules: Rules | null, path: string): string | null {
  if (!rules) return null
  let best = { len: -1, allow: true, rule: '' }
  for (const r of rules.disallow) if (ruleMatch(path, r) && r.length > best.len) best = { len: r.length, allow: false, rule: r }
  for (const r of rules.allow) if (ruleMatch(path, r) && r.length >= best.len) best = { len: r.length, allow: true, rule: r }
  return best.allow ? null : best.rule
}
export const robotsAllowsPath = (rules: Rules | null, path: string) => robotsRule(rules, path) === null

/** null = allowed; otherwise the robots.txt rule that forbids the URL. */
export async function robotsBlock(url: string): Promise<string | null> {
  const u = new URL(url)
  await robotsAllows(url)
  return robotsRule(robotsCache.get(u.origin)?.rules ?? null, u.pathname + u.search)
}

export async function robotsAllows(url: string): Promise<boolean> {
  const u = new URL(url)
  const hit = robotsCache.get(u.origin)
  let rules: Rules | null
  if (hit && Date.now() - hit.at < 6 * 3600_000) rules = hit.rules
  else {
    try {
      // read the same way as the pages (so a site reached through the India reader has its robots.txt honoured too)
      const res = await reach(`${u.origin}/robots.txt`, { 'user-agent': UA, accept: 'text/plain, */*;q=0.5' }, 6000)
      rules = res.status >= 200 && res.status < 300 && /text\/plain/i.test(res.type || 'text/plain') ? parseRobots(res.text.slice(0, 200_000)) : null
    } catch {
      rules = null
    }
    robotsCache.set(u.origin, { at: Date.now(), rules })
  }
  return robotsAllowsPath(rules, u.pathname + u.search)
}

// ---------- feeds ----------

export const isFeed = (text: string) => /<(rss|feed|rdf:RDF)[\s>]/i.test(text.slice(0, 3000))

/** <link rel="alternate" type="application/rss+xml" href="..."> on an HTML page. */
export function discoverFeed(html: string, base: string): string | null {
  const links = html.match(/<link\b[^>]*>/gi) || []
  for (const l of links) {
    if (!/type=["']application\/(rss|atom)\+xml["']/i.test(l)) continue
    const href = attr(l, /href=["']([^"']+)["']/i)
    if (href) {
      try {
        return new URL(href, base).toString()
      } catch {
        /* next */
      }
    }
  }
  return null
}

const firstImg = (html?: string) => (html ? attr(unCdata(html), /<img[^>]+src=["']([^"']+)["']/i) : undefined)

export function parseFeed(xml: string, base: string): FeedEntry[] {
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || []
  const out: FeedEntry[] = []
  for (const b of blocks.slice(0, 60)) {
    const title = plain(tag(b, 'title') || '')
    let link = plain(tag(b, 'link') || '')
    if (!/^https?:/i.test(link)) link = attr(b, /<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i) || attr(b, /<link[^>]*href=["']([^"']+)["']/i) || ''
    if (!link) {
      const guid = plain(tag(b, 'guid') || '')
      if (/^https?:/i.test(guid)) link = guid
    }
    if (!title || !link) continue
    try {
      link = new URL(link, base).toString()
    } catch {
      continue
    }
    const desc = tag(b, 'description') || tag(b, 'summary') || tag(b, 'content:encoded') || tag(b, 'content') || ''
    const image =
      attr(b, /<media:content[^>]*url=["']([^"']+)["'][^>]*medium=["']image["']/i) ||
      attr(b, /<media:content[^>]*url=["']([^"']+\.(?:jpe?g|png|webp)[^"']*)["']/i) ||
      attr(b, /<media:thumbnail[^>]*url=["']([^"']+)["']/i) ||
      attr(b, /<enclosure[^>]*url=["']([^"']+)["'][^>]*type=["']image\//i) ||
      attr(b, /<enclosure[^>]*type=["']image\/[^"']*["'][^>]*url=["']([^"']+)["']/i) ||
      firstImg(desc)
    const date = plain(tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated') || tag(b, 'dc:date') || '')
    const t = date ? Date.parse(date) : NaN
    out.push({
      title: title.slice(0, 300),
      link,
      published: Number.isFinite(t) ? new Date(t).toISOString() : undefined,
      summary: plain(desc).slice(0, 700) || undefined,
      image: image && /^https?:/i.test(image) ? image : undefined,
    })
  }
  return out
}

/** A list page (no RSS): links whose URL matches the pattern become entries. */
const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
  जनवरी: 1, फरवरी: 2, फ़रवरी: 2, मार्च: 3, अप्रैल: 4, मई: 5, जून: 6, जुलाई: 7, अगस्त: 8, सितंबर: 9, सितम्बर: 9, अक्टूबर: 10, अक्तूबर: 10, नवंबर: 11, नवम्बर: 11, दिसंबर: 12, दिसम्बर: 12,
}
const MON = Object.keys(MONTHS).join('|')

/**
 * The date a notice / release carries in its own words or address ("(23-12-2024)", "12 Nov 2026", "/2026/11/").
 * List pages have no feed dates, so this is how an old notice is told from today's. The latest date found wins
 * ("Exam 2024 — result, 12-11-2026" is a 2026 item). Only a year, two or more years back → the end of that year.
 * Nothing found → undefined (the caller then goes by "was it already on the page").
 */
export function dateIn(text: string, now = Date.now()): string | undefined {
  const t = ` ${text} `
  const found: number[] = []
  const add = (y: number, m: number, d: number, monthOnly = false) => {
    if (y < 2000 || m < 1 || m > 12 || d < 1 || d > 31) return
    const ms = Date.UTC(y, m - 1, d, 6, 30) // noon in India
    if (ms <= now + 2 * 86400_000) found.push(ms)
    // "this month" with no day: it cannot be later than today
    else if (monthOnly && Date.UTC(y, m - 1, 1) <= now) found.push(now)
  }
  for (const m of t.matchAll(/(?<!\d)(\d{1,2})[-./](\d{1,2})[-./](20\d{2})(?!\d)/g)) add(+m[3], +m[2], +m[1])
  for (const m of t.matchAll(/(?<!\d)(20\d{2})[-./](\d{1,2})[-./](\d{1,2})(?!\d)/g)) add(+m[1], +m[2], +m[3])
  for (const m of t.matchAll(new RegExp(`(?<!\\d)(\\d{1,2})(?:st|nd|rd|th)?[\\s,._-]*(${MON})[a-z]*\\.?[\\s,._-]*(20\\d{2})(?!\\d)`, 'gi'))) add(+m[3], MONTHS[m[2].toLowerCase()] || 0, +m[1])
  for (const m of t.matchAll(new RegExp(`(${MON})[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(20\\d{2})(?!\\d)`, 'gi'))) add(+m[3], MONTHS[m[1].toLowerCase()] || 0, +m[2])
  // month only ("/2026/11/", "nov-2026"): the last day of that month
  for (const m of t.matchAll(/\/(20\d{2})\/(0?[1-9]|1[0-2])\//g)) add(+m[1], +m[2], new Date(Date.UTC(+m[1], +m[2], 0)).getUTCDate(), true)
  for (const m of t.matchAll(new RegExp(`(?<![a-z])(${MON})[a-z]*[\\s._-]+(20\\d{2})(?!\\d)`, 'gi'))) {
    const mo = MONTHS[m[1].toLowerCase()] || 0
    if (mo) add(+m[2], mo, new Date(Date.UTC(+m[2], mo, 0)).getUTCDate(), true)
  }
  if (found.length) return new Date(Math.max(...found)).toISOString()
  const years = [...t.matchAll(/(?<!\d)(20\d{2})(?!\d)/g)].map((m) => +m[1])
  const thisYear = new Date(now).getUTCFullYear()
  if (years.length && Math.max(...years) <= thisYear - 2) return new Date(Date.UTC(Math.max(...years), 11, 31, 6, 30)).toISOString()
  return undefined
}

export function parseLinks(html: string, base: string, pattern?: string | null): FeedEntry[] {
  let re: RegExp | null = null
  if (pattern) {
    try {
      re = new RegExp(pattern, 'i')
    } catch {
      re = null
    }
  }
  const seen = new Set<string>()
  const out: FeedEntry[] = []
  const anchors = html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)
  for (const m of anchors) {
    let link: string
    try {
      link = new URL(decode(m[1]), base).toString()
    } catch {
      continue
    }
    if (!/^https?:/i.test(link)) continue
    if (re && !re.test(link)) continue
    const title = plain(m[2])
    if (title.length < 15 || seen.has(link)) continue
    seen.add(link)
    // its date: in the words or the address, else in the same table row / list line (a "date" cell beside the link)
    let published = dateIn(`${title} ${decodeURIComponent(link.replace(/%(?![0-9a-f]{2})/gi, '%25')).slice(-200)}`)
    if (!published && m.index != null) {
      const before = html.slice(Math.max(0, m.index - 400), m.index)
      const after = html.slice(m.index + m[0].length, m.index + m[0].length + 400)
      const open = Math.max(before.lastIndexOf('<tr'), before.lastIndexOf('<li'))
      const close = after.search(/<\/tr>|<\/li>/i)
      if (open >= 0 && close >= 0) published = dateIn(plain(before.slice(open) + ' ' + after.slice(0, close)))
    }
    out.push({ title: title.slice(0, 300), link, published })
    if (out.length >= 60) break
  }
  return out
}

// ---------- PDF press releases ----------
// Many official releases (SEBI, public service commissions, election offices…) are a PDF, either as the
// link itself or shown inside the page. The PDF's text is taken out with Workers AI "Markdown Conversion"
// (env.AI.toMarkdown). Scanned PDFs (pictures of paper) give no text: the desk then asks for a paste.

const isPdfUrl = (u: string) => /\.pdf(?:$|[?#])/i.test(u)

/** The PDF a page shows in place of text: <iframe|embed|object> (also the "viewer?file=<pdf>" form), else its only PDF link. */
export function pdfOnPage(html: string, base: string): string | null {
  const abs = (raw: string) => {
    try {
      const u = new URL(decode(raw), base)
      const inner = u.searchParams.get('file')
      const out = inner && isPdfUrl(inner) ? new URL(inner, u) : u
      return out.protocol === 'https:' && isPdfUrl(out.pathname) ? out.toString() : null
    } catch {
      return null
    }
  }
  for (const m of html.matchAll(/<(?:iframe|embed|object)\b[^>]*?(?:src|data)=["']([^"']+)["']/gi)) {
    const u = abs(m[1])
    if (u) return u
  }
  const body = html.replace(/<(nav|header|footer|aside)\b[\s\S]*?<\/\1>/gi, ' ')
  const links = new Set<string>()
  for (const m of body.matchAll(/<a\b[^>]*href=["']([^"'#]+)["']/gi)) {
    const u = abs(m[1])
    if (u) links.add(u)
  }
  return links.size === 1 ? [...links][0] : null
}

function mdToText(md: string) {
  return md
    .replace(/^---[\s\S]*?---\s*/, '') // front matter
    .replace(/^#{1,6}\s*Metadata[\s\S]*?(?=^#{1,6}\s)/m, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/^\s*\|?[\s:|-]{5,}\|?\s*$/gm, '')
    .replace(/[*_`]{1,3}/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** PDF at a URL → its text ('' when it has none, e.g. a scan). Throws only on fetch problems. */
export async function pdfText(url: string, timeout = 25_000): Promise<string> {
  const blocked = await robotsBlock(url)
  if (blocked) throw new Error(`robots.txt PDF padhne se mana karta hai (Disallow: ${blocked})`)
  let env: Record<string, any> = process.env as any
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare')
    env = { ...env, ...((await getCloudflareContext({ async: true })).env as any) }
  } catch {
    /* tests */
  }
  if (env.NEWSDESK_MOCK === '1') return `नकली PDF पाठ (${url.split('/').pop()}). ` + 'यह परीक्षण के लिए PDF से निकला हुआ पाठ है। '.repeat(8)
  const got = await reach(url, { 'user-agent': UA, accept: 'application/pdf, */*;q=0.5' }, timeout, true)
  if (got.status < 200 || got.status >= 300) throw new Error(`PDF: HTTP ${got.status}`)
  if (!got.buf || got.buf.byteLength < 200) throw new Error('PDF bahut badi hai ya khaali hai')
  if (new TextDecoder('latin1').decode(got.buf.slice(0, 5)) !== '%PDF-') throw new Error('Ye file PDF nahi hai')
  if (!env.AI?.toMarkdown) throw new Error('PDF padhne ke liye Workers AI binding nahi mila')
  const res: any = await env.AI.toMarkdown({ name: 'release.pdf', blob: new Blob([got.buf], { type: 'application/pdf' }) })
  const one = Array.isArray(res) ? res[0] : res
  if (!one || one.format === 'error') throw new Error(`PDF nahi padh paaye: ${String(one?.error || 'unknown').slice(0, 80)}`)
  return mdToText(String(one.data || '')).slice(0, 20_000)
}

/** A story's page → text + picture. When the page carries its text as a PDF (or is one), the PDF is read. */
export async function readStory(link: string, timeout = 20_000): Promise<{ text: string; image?: string; url: string; html: string; pdf?: string }> {
  if (isPdfUrl(link)) return { text: await pdfText(link), url: link, html: '', pdf: link }
  const page = await fetchText(link, { timeout })
  // a PDF served from an address that does not end in .pdf
  if (/application\/pdf/i.test(page.type) || page.text.startsWith('%PDF-')) return { text: await pdfText(page.url), url: page.url, html: '', pdf: page.url }
  const art = extractArticle(page.text, page.url)
  if (art.text.replace(/\s+/g, '').length >= 150) return { text: art.text, image: art.image, url: page.url, html: page.text }
  const pdf = pdfOnPage(page.text, page.url)
  if (!pdf) return { text: art.text, image: art.image, url: page.url, html: page.text }
  const text = await pdfText(pdf).catch(() => '')
  return { text: text.length > art.text.length ? text : art.text, image: art.image, url: page.url, html: page.text, pdf }
}

/** For a page that gave no stories: what links it does have (address + words), so the pattern can be corrected. */
export function peekLinks(html: string, base: string) {
  const out: string[] = []
  const seen = new Set<string>()
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let link: string
    try {
      link = new URL(decode(m[1]), base).toString()
    } catch {
      continue
    }
    const title = plain(m[2])
    if (!/^https?:/i.test(link) || title.length < 4 || seen.has(link)) continue
    seen.add(link)
    out.push(`${link.replace(/^https?:\/\//, '').slice(0, 110)} :: ${title.slice(0, 70)}`)
    if (out.length >= 60) break
  }
  // a page built by JavaScript has no links of its own: its scripts and the addresses they call are the clue
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)].map((m) => m[1].slice(0, 120)).slice(0, 12)
  const calls = [...new Set([...html.matchAll(/["'`]((?:https?:)?\/?\/?[\w./-]*(?:api|json|ajax|notice|notification|getdata|list)[\w./?=&-]*)["'`]/gi)].map((m) => m[1].slice(0, 140)))].filter((x) => x.length > 6).slice(0, 25)
  const text = plain(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')).slice(0, 500)
  if (!out.length) return { chars: html.length, anchors: 0, title: plain((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1] || '').slice(0, 100), links: out, scripts, calls, text }
  return { chars: html.length, anchors: (html.match(/<a\b/gi) || []).length, title: plain((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1] || '').slice(0, 100), links: out }
}

/** Article page → main text (paragraphs), og:image and its published time when present. */
export function extractArticle(html: string, base: string) {
  const meta = (prop: string) =>
    attr(html, new RegExp(`<meta[^>]+(?:property|name)=["']${esc(prop)}["'][^>]*content=["']([^"']+)["']`, 'i')) ||
    attr(html, new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${esc(prop)}["']`, 'i'))
  let image = meta('og:image') || meta('twitter:image')
  if (image) {
    try {
      image = new URL(image, base).toString()
    } catch {
      image = undefined
    }
  }
  const cleaned = html
    .replace(/<(script|style|noscript|nav|header|footer|aside|form|svg)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
  const paras: string[] = []
  for (const m of cleaned.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
    const t = plain(m[1])
    if (t.length >= 40 && !paras.includes(t)) paras.push(t)
  }
  let text = paras.join('\n\n')
  if (text.length < 200) {
    const body = cleaned.match(/<body[\s\S]*<\/body>/i)?.[0] || cleaned
    text = plain(body.replace(/<\/(div|br|li|td|h\d)>/gi, '\n')).slice(0, 5000)
  }
  return { text: text.slice(0, 9000), image, description: meta('og:description') || meta('description') }
}

/** sha-1 hex of a normalised link (same headline is stored once). */
export async function linkKey(link: string) {
  let norm = link.trim()
  try {
    const u = new URL(link)
    ;['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref', 'fbclid'].forEach((p) => u.searchParams.delete(p))
    u.hash = ''
    norm = u.toString().replace(/\/$/, '')
  } catch {
    /* keep */
  }
  const d = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(norm))
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
