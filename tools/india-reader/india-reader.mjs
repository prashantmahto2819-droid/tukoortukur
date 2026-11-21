#!/usr/bin/env node
/**
 * India reader for Tukoor Tukur.
 *
 * Many Indian government sites accept connections only from inside India. The site's server is
 * often abroad, so those sources fail. This small program runs on a computer in India and reads
 * such a page when the site asks for it.
 *
 *  - only https pages of *.gov.in and *.nic.in (nothing else, no private / local addresses)
 *  - only with the secret key (READER_KEY), only GET, 2.5 MB at most, 25 seconds at most
 *  - at most 90 pages a minute; nothing is stored
 *
 * Run:  READER_KEY=<long secret>  node india-reader.mjs        (Node 18 or newer, no packages)
 * Make a key:  node india-reader.mjs --new-key
 */
import { createServer } from 'node:http'
import { lookup } from 'node:dns/promises'
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto'

if (process.argv.includes('--new-key')) {
  console.log(randomBytes(32).toString('base64url'))
  process.exit(0)
}

const KEY = process.env.READER_KEY || ''
const PORT = Number(process.env.PORT) || 8790
const HOST = process.env.HOST || '127.0.0.1'
const UA = 'Mozilla/5.0 (compatible; TukoorTukurNewsDesk/1.0; +https://tukoortukur.com/about)'
const MAX = 2_500_000
if (KEY.length < 24) {
  console.error('READER_KEY chahiye (kam se kam 24 akshar). Banane ke liye: node india-reader.mjs --new-key')
  process.exit(1)
}

export const hostOk = (h) => /^[a-z0-9.-]+\.(gov|nic)\.in$/i.test(h) && !h.includes('..')
const privateIp = (ip) =>
  /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(ip) || /^(::1$|::$|f[cd]|fe80|::ffff:)/i.test(ip)

const sameKey = (given) => {
  const a = createHash('sha256').update(String(given || '')).digest()
  const b = createHash('sha256').update(KEY).digest()
  return timingSafeEqual(a, b)
}

async function check(url) {
  let u
  try {
    u = new URL(url)
  } catch {
    throw Object.assign(new Error('pata galat hai'), { code: 400 })
  }
  if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443')) throw Object.assign(new Error('sirf https'), { code: 400 })
  if (!hostOk(u.hostname)) throw Object.assign(new Error('sirf .gov.in / .nic.in'), { code: 403 })
  const ips = await lookup(u.hostname, { all: true }).catch(() => [])
  if (!ips.length) throw Object.assign(new Error('site ka pata nahi mila (DNS)'), { code: 502 })
  if (ips.some((x) => privateIp(x.address))) throw Object.assign(new Error('andar ka pata — mana hai'), { code: 403 })
  return u
}

async function read(url, accept) {
  let u = await check(url)
  for (let hop = 0; hop < 4; hop++) {
    const res = await fetch(u, {
      headers: { 'user-agent': UA, accept: accept || 'application/rss+xml, application/xml, text/xml, text/html;q=0.9, */*;q=0.5', 'accept-language': 'hi-IN,hi;q=0.9,en-IN;q=0.8,en;q=0.7' },
      redirect: 'manual',
      signal: AbortSignal.timeout(25_000),
    })
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      // every redirect is checked again: it must stay on an allowed site
      u = await check(new URL(res.headers.get('location'), u).toString())
      continue
    }
    if (Number(res.headers.get('content-length') || 0) > MAX) throw Object.assign(new Error('bahut badi file'), { code: 413 })
    const buf = Buffer.from(await res.arrayBuffer())
    return { status: res.status, type: res.headers.get('content-type') || 'text/html', body: buf.subarray(0, MAX), url: u.toString() }
  }
  throw Object.assign(new Error('bahut zyada redirect'), { code: 502 })
}

let windowStart = 0
let count = 0
const send = (res, code, obj) => {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(JSON.stringify(obj))
}

export const server = createServer(async (req, res) => {
  try {
    const q = new URL(req.url || '/', 'http://x')
    if (req.method !== 'GET') return send(res, 405, { error: 'sirf GET' })
    if (!sameKey(req.headers['x-reader-key'])) return send(res, 401, { error: 'key galat hai' })
    if (q.pathname === '/ping') return send(res, 200, { ok: true, name: 'india-reader', version: 1 })
    if (q.pathname !== '/read') return send(res, 404, { error: 'nahi mila' })
    const now = Date.now()
    if (now - windowStart > 60_000) {
      windowStart = now
      count = 0
    }
    if (++count > 90) return send(res, 429, { error: 'ek minute mein bahut zyada' })
    const r = await read(q.searchParams.get('u') || '', q.searchParams.get('accept') || '')
    res.writeHead(200, { 'content-type': r.type, 'x-upstream-status': String(r.status), 'x-upstream-url': r.url, 'cache-control': 'no-store' })
    res.end(r.body)
    console.log(new Date().toISOString(), r.status, r.url, r.body.length)
  } catch (err) {
    const code = err?.code && Number.isInteger(err.code) ? err.code : err?.name === 'TimeoutError' ? 504 : 502
    send(res, code, { error: String(err?.message || err).slice(0, 160) })
  }
})

server.listen(PORT, HOST, () => console.log(`india-reader chalu: http://${HOST}:${PORT}  (sirf .gov.in / .nic.in)`))
