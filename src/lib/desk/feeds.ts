/**
 * Reading sources politely: robots.txt is respected, every request has a timeout and a size cap,
 * and the desk identifies itself. Parsing is plain string work (no DOM in Workers).
 */
// Honest bot identity in the usual "compatible" form (some government firewalls block other shapes)
export const UA = 'Mozilla/5.0 (compatible; TukoorTukurNewsDesk/1.0; +https://tukoortukur.com/about)'
const MAX_BYTES = 2_500_000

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

export async function fetchText(url: string, init: { headers?: Record<string, string>; timeout?: number } = {}) {
  const go = (accept: string) =>
    fetch(url, {
      headers: { 'user-agent': UA, accept, 'accept-language': 'hi-IN,hi;q=0.9,en-IN;q=0.8,en;q=0.7', ...(init.headers || {}) },
      redirect: 'follow',
      signal: AbortSignal.timeout(init.timeout ?? 20_000),
    })
  let res = await go('application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.9, */*;q=0.5')
  if (res.status === 406) res = await go('*/*') // some servers reject a specific Accept list
  if (!res.ok) throw new Error(`HTTP ${res.status}${res.status === 403 ? ' (site ne mana kiya — firewall)' : ''}`)
  const len = Number(res.headers.get('content-length') || 0)
  if (len > MAX_BYTES) throw new Error('bahut badi file')
  const text = await res.text()
  return { text: text.length > MAX_BYTES ? text.slice(0, MAX_BYTES) : text, type: res.headers.get('content-type') || '', url: res.url || url }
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
      const res = await fetch(`${u.origin}/robots.txt`, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(6000) })
      rules = res.ok && /text\/plain/i.test(res.headers.get('content-type') || 'text/plain') ? parseRobots((await res.text()).slice(0, 200_000)) : null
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
    out.push({ title: title.slice(0, 300), link })
    if (out.length >= 40) break
  }
  return out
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
