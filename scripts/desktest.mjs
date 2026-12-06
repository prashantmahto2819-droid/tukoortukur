// AI News Desk integration test against the production worker (wrangler dev, NEWSDESK_MOCK=1).
// node desktest.mjs <base> <outdir>
import { chromium } from 'playwright'
import fs from 'node:fs'
const [base, out] = process.argv.slice(2)
fs.mkdirSync(out, { recursive: true })
const log = (...a) => { const l = a.join(' '); console.log(l); fs.appendFileSync(`${out}/desk.log`, l + '\n') }
const b = await chromium.launch()
const login = await (await fetch(base + '/api/users/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'a@b.co', password: 'Passw0rd!x' }) })).json()
const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, extraHTTPHeaders: { Authorization: `JWT ${login.token}` } })
const page = await ctx.newPage()
page.on('console', (m) => { if (m.type() === 'error') log('CONSOLE', m.text().slice(0, 300)) })
page.on('pageerror', (e) => log('PAGEERROR', String(e?.stack || e).slice(0, 800)))
page.on('response', (r) => { if (r.status() >= 500) log('HTTP', r.status(), r.url()) })
const api = async (method, path, data, quiet) => {
  const r = await ctx.request.fetch(base + path, { method, data, headers: data ? { 'Content-Type': 'application/json' } : {}, timeout: 120000 })
  let j = null; let t = ''
  try { t = await r.text(); j = JSON.parse(t) } catch {}
  if (!quiet) log('API', method, path, r.status(), t.slice(0, 220).replace(/\s+/g, ' '))
  return { status: r.status(), j }
}
await page.goto(base + '/admin/login', { waitUntil: 'load', timeout: 180000 })
await api('POST', '/api/categories/setup-defaults')

// 📣 channel / group auto-post (fake Telegram token: expect a logged failure, never a crash)
{
  await api('POST', '/api/globals/social-relay', { enabled: true, targets: [{ label: 'TG test', kind: 'telegram', enabled: true, chatId: '@tukoor_test_x', secretName: 'TG_TEST_TOKEN', withImage: true }, { label: 'Bad name', kind: 'whapi', enabled: true, chatId: '1@newsletter', secretName: 'NOT_SET_SECRET' }, { label: 'Vivid Relay', kind: 'vividrelay', enabled: true, relayUrl: 'https://relay.vividbrandify.com', relayKey: 'ci-fake-key', secretName: 'TG_TEST_TOKEN' }] })
  const g = (await api('GET', '/api/globals/social-relay?depth=0', null, true)).j
  log('RELAY_GLOBAL', JSON.stringify(g?.targets?.map((t) => [t.label, t.kind, t.secretName, t.relayUrl, t.relayKey])))
  const bad = await api('POST', '/api/globals/social-relay', { targets: [{ label: 'x', kind: 'telegram', secretName: '123456:abcdefTOKEN' }] }, true)
  log('RELAY_TOKEN_REJECTED (expect 400)', bad.status)
  const tid = g?.targets?.[0]?.id
  const tt = await api('POST', '/api/globals/social-relay/test', { targetId: tid }, true)
  log('RELAY_TEST', JSON.stringify(tt.j).slice(0, 300))
  const tv = await api('POST', '/api/globals/social-relay/test', { targetId: g?.targets?.[2]?.id }, true)
  log('RELAY_TEST_VIVID (expect unknown website key)', JSON.stringify(tv.j).slice(0, 300))
  await page.goto(base + '/admin/globals/social-relay', { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {})
  await page.waitForTimeout(3000)
  await page.screenshot({ path: `${out}/relay.png`, fullPage: true })
  log('LOGOUT_LINK', await page.locator('a.tt-logout-nav').count())
  log('RELAY_PAGE', (await page.locator('.td-relay').innerText().catch(() => 'NO TOOLS')).slice(0, 300).replace(/\s+/g, ' '))
}

// unauthenticated access
const anon = await fetch(base + '/api/news-stories/desk')
log('ANON_DESK (expect 401)', anon.status)
const anonRun = await fetch(base + '/api/news-stories/run', { method: 'POST' })
log('ANON_RUN (expect 403)', anonRun.status)

// sources
const seed = await api('POST', '/api/news-stories/sources/seed')
const srcs = (await api('GET', '/api/news-stories/sources', null, true)).j?.sources || []
log('SOURCES', srcs.length)
for (const s of srcs) {
  const r = await api('POST', `/api/news-stories/sources/${s.id}/test`, null, true)
  log('SRC_TEST', r.status === 200 ? 'OK ' : 'ERR', `[${s.kind}/${s.rights}]`, s.name, '|', s.url, '|', r.j?.error || `${r.j?.count} items ${r.j?.discovered ? 'feed=' + r.j.discovered : ''} | ${r.j?.sample?.[0]?.title || ''} | ${r.j?.sample?.[0]?.link || ''}`)
}

// run the desk until everything was read once
for (let i = 0; i < 10; i++) {
  const r = await api('POST', '/api/news-stories/run', null, true)
  log('RUN', i, JSON.stringify(r.j).slice(0, 400))
  if (!r.j?.remaining) break
}
const desk = (await api('GET', '/api/news-stories/desk?view=inbox&hours=168', null, true)).j
log('COUNTS', JSON.stringify(desk?.counts), 'total', desk?.total, 'sourcesInDb', desk?.sourceCount, 'folder', desk?.folder)
log('SETTINGS', JSON.stringify(desk?.settings))
for (const st of (desk?.stories || []).slice(0, 15)) log('CARD', st.id, `src=${st.sourceCount} off=${st.officialCount} sig=${st.signalCount}`, st.region, `cat=${desk.categories.find((c) => c.id === st.category)?.slug}`, st.isBreaking ? 'BREAKING' : '', st.sensitive ? 'SENSITIVE' : '', st.trendHits ? `TREND[${st.trendHits}]` : '', '|', st.title)
for (const v of ['cg', 'world', 'sports', 'trending', 'official']) {
  const r = (await api('GET', `/api/news-stories/desk?view=${v}&hours=168`, null, true)).j
  log('VIEW', v, r?.total, '|', (r?.stories || []).slice(0, 3).map((s) => s.title).join(' || '))
}
const multi = (await api('GET', '/api/news-stories/desk?view=inbox&hours=168&page=1', null, true)).j?.stories?.filter((s) => s.sourceCount > 1) || []
log('CLUSTERED_CARDS', multi.length, multi.slice(0, 3).map((s) => `${s.sourceCount}: ${s.items.map((i) => i.source + '=' + i.title).join(' / ')}`).join(' ### '))

// draft an official story (mock AI)
const all = (await api('GET', '/api/news-stories/desk?view=official&hours=168', null, true)).j?.stories || []
const st = all.find((s) => !s.sensitive) || all[0]
let articlePath = null
if (st) {
  await api('POST', `/api/news-stories/${st.id}/draft`, {})
  const d = (await api('GET', `/api/news-stories/desk?story=${st.id}`, null, true)).j?.stories?.[0]
  log('DRAFT', d?.status, '|', d?.headline, '| seo:', d?.seoTitle, '|', d?.metaDescription, '| kw:', d?.focusKeyword, '| slug:', d?.slugEn, '| tags:', d?.tags, '| unmatched:', d?.unmatched, '| prompts:', d?.imagePrompts?.length, '| model:', d?.model, '| official img:', d?.officialImageUrl)
  let mediaId = null
  if (d?.officialImageUrl) {
    const r = await api('POST', `/api/news-stories/${st.id}/official-image`)
    mediaId = r.j?.media?.id
  }
  if (!mediaId) {
    const b64 = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 1600; c.height = 900; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 1600, 900); gr.addColorStop(0, '#0a4ba0'); gr.addColorStop(1, '#e1262d'); g.fillStyle = gr; g.fillRect(0, 0, 1600, 900); return c.toDataURL('image/png').split(',')[1] })
    for (const withFolder of [true, false]) {
      const r = await ctx.request.post(base + '/api/media', { multipart: { file: { name: 'ai-art.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') }, _payload: JSON.stringify({ alt: 'AI चित्र', caption: 'प्रतीकात्मक चित्र — AI से बना', credit: 'AI चित्रण', aiGenerated: true, ...(withFolder && desk?.folder ? { folder: desk.folder } : {}) }) } })
      const j = await r.json().catch(() => ({}))
      log('UPLOAD', withFolder ? 'with-folder' : 'no-folder', r.status(), j.doc?.id, j.doc?.aiGenerated, j.doc?.folder, JSON.stringify(j.errors || '').slice(0, 200))
      if (j.doc?.id) { mediaId = j.doc.id; break }
    }
    await api('POST', `/api/news-stories/${st.id}/set-image`, { mediaId })
  }
  await api('POST', `/api/news-stories/${st.id}/save`, { tags: 'रायपुर, टेस्ट टैग, छत्तीसगढ़ सरकार' })
  const ap = await api('POST', `/api/news-stories/${st.id}/approve`, { mode: 'publish', imageId: mediaId, sendPush: false })
  const aid = ap.j?.article?.id
  if (aid) {
    await new Promise((r) => setTimeout(r, 3000))
    const a = (await api('GET', `/api/articles/${aid}?depth=1`, null, true)).j
    log('ARTICLE', a?._status, a?.slug, '| cat', a?.category?.slug, '| seo', JSON.stringify({ t: a?.seo?.metaTitle, d: a?.seo?.metaDescription, k: a?.seo?.focusKeyword, og: Boolean(a?.seo?.ogImage) }), '| tags', (a?.tags || []).map((t) => t.name).join(','), '| source', a?.sourceName, a?.sourceUrl, '| ai', a?.aiAssisted, '| heroAI', a?.heroImage?.aiGenerated, '| highlights', a?.highlights?.length)
    articlePath = `/${a?.category?.slug}/${a?.slug}`
    const html = await (await fetch(base + articlePath)).text()
    log('PUBLIC_PAGE', articlePath, 'aiNote', html.includes('AI की सहायता'), 'aiBadge', html.includes('ai-badge'), 'metaDesc', (html.match(/<meta name="description" content="([^"]*)/) || [])[1]?.slice(0, 80), 'keywords', (html.match(/<meta name="keywords" content="([^"]*)/) || [])[1], 'isBasedOn', html.includes('isBasedOn'))
  }
  const again = await api('POST', `/api/news-stories/${st.id}/approve`, { mode: 'publish' })
  log('APPROVE_TWICE (expect 400)', again.status)
}

// newspaper-only tip: draft refused, brief allowed
const tips = ((await api('GET', '/api/news-stories/desk?view=inbox&hours=168', null, true)).j?.stories || []).filter((s) => s.officialCount === 0)
if (tips[0]) {
  const r = await api('POST', `/api/news-stories/${tips[0].id}/draft`, {})
  log('SIGNAL_DRAFT (expect 400)', r.status)
  await api('POST', `/api/news-stories/${tips[0].id}/brief`)
  const d = (await api('GET', `/api/news-stories/desk?story=${tips[0].id}`, null, true)).j?.stories?.[0]
  log('BRIEF', JSON.stringify(d?.brief))
  log('SIGNAL_ITEM_HAS_SUMMARY?', d?.items?.some((i) => i.summary) ? 'YES (bad)' : 'no (good)')
}
if (tips[1]) {
  await api('POST', `/api/news-stories/${tips[1].id}/reject`, { reason: 'minor' })
  await api('POST', `/api/news-stories/${tips[1].id}/restore`)
}
const tipsRes = (await api('GET', '/api/news-stories/tips', null, true)).j
log('TIPS', tipsRes?.total, (tipsRes?.tips || []).slice(0, 6).map((t) => `${t.source}|${t.place || '-'}|${t.category}|${t.title}`).join(' ## '))
if (tipsRes?.tips?.[0]) {
  const pr = await api('POST', `/api/news-stories/tips/${tipsRes.tips[0].id}/promote`)
  log('PROMOTE', pr.status, JSON.stringify(pr.j))
  const sid = pr.j?.story
  if (sid) {
    const sm = await api('GET', `/api/news-stories/${sid}/similar`, null, true)
    log('SIMILAR', sm.status, JSON.stringify(sm.j).slice(0, 500))
    const ao = await api('POST', `/api/news-stories/${sid}/add-outlet`, { url: 'https://www.example-khabar.in/news/test-123', title: tipsRes.tips[0].title + ' — doosre akhbaar mein' }, true)
    log('ADD_OUTLET', ao.status, JSON.stringify(ao.j).slice(0, 300))
    const same = await api('POST', `/api/news-stories/${sid}/add-outlet`, { url: 'https://www.example-khabar.in/news/test-456', title: 'Same paper second link test headline' }, true)
    log('ADD_SAME_OUTLET (expect error)', same.status, JSON.stringify(same.j).slice(0, 200))
    const hd = await api('POST', `/api/news-stories/${sid}/draft`, { fromHeadlines: true }, true)
    log('HEADLINE_DRAFT_AFTER_OUTLET', hd.status, JSON.stringify(hd.j).slice(0, 300))
  }
}
const placesRes = (await api('GET', '/api/news-stories/desk?view=inbox&hours=168', null, true)).j
log('PLACES', JSON.stringify(placesRes?.places), 'tipsCount', placesRes?.counts?.tips)
if (placesRes?.places?.[0]) {
  const pf = (await api('GET', `/api/news-stories/desk?view=inbox&hours=168&place=${encodeURIComponent(placesRes.places[0][0])}`, null, true)).j
  log('PLACE_FILTER', placesRes.places[0][0], pf?.total, (pf?.stories || []).slice(0, 3).map((x) => x.title).join(' || '))
}
for (const st of (placesRes?.stories || []).slice(0, 20)) log('CARD2', st.place || '-', `cat=${placesRes.categories.find((c) => c.id === st.category)?.slug}`, st.region, '|', st.title.slice(0, 90))
const usage = (await api('GET', '/api/news-stories/usage', null, true)).j
log('USAGE', JSON.stringify({ month: usage?.monthUsd, today: usage?.todayDrafts, keys: usage?.keys, byModel: usage?.byModel }))

// UI
const shots = async (p, name, full = true) => p.screenshot({ path: `${out}/${name}.png`, fullPage: full }).catch((e) => log('SHOT_ERR', e.message))
await page.goto(base + '/admin/news-desk', { waitUntil: 'load', timeout: 120000 })
await page.waitForTimeout(4000)
log('DESK_UI cards', await page.locator('.td-card').count(), 'navlink', await page.locator('.tt-desk-nav').count())
await shots(page, '01-desk')
await page.locator('.td-card .td-title').first().click().catch(() => {})
await page.waitForTimeout(1500)
await shots(page, '02-card-open')
if (st) {
  await page.goto(base + `/admin/news-desk?story=${st.id}`, { waitUntil: 'load' })
  await page.waitForTimeout(3500)
  await shots(page, '03-approved-card')
}
const off = all.find((s) => s.id !== st?.id && !s.sensitive)
if (off) {
  await api('POST', `/api/news-stories/${off.id}/draft`, {})
  await page.goto(base + `/admin/news-desk?story=${off.id}`, { waitUntil: 'load' })
  await page.waitForTimeout(3500)
  log('WORK_PANEL', await page.locator('.td-work').count(), 'prompts', await page.locator('.td-prompt').count(), 'serp', await page.locator('.td-serp').count())
  await shots(page, '04-drafted-card')
}
await page.goto(base + '/admin/news-desk?tab=sources', { waitUntil: 'load' })
await page.waitForTimeout(3500)
await shots(page, '05-sources')
await page.goto(base + '/admin/news-desk?tab=cost', { waitUntil: 'load' })
await page.waitForTimeout(3000)
await shots(page, '06-cost')
await page.goto(base + '/admin', { waitUntil: 'load' })
await page.waitForTimeout(3000)
await shots(page, '07-dashboard', false)
const mctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, extraHTTPHeaders: { Authorization: `JWT ${login.token}` } })
const m = await mctx.newPage()
await m.goto(base + '/admin/news-desk', { waitUntil: 'load' })
await m.waitForTimeout(3500)
log('MOBILE_OVERFLOW', await m.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2))
await shots(m, '08-mobile-desk')
if (articlePath) {
  await m.goto(base + articlePath, { waitUntil: 'load' })
  await m.waitForTimeout(2000)
  await shots(m, '09-mobile-article')
}
await b.close()
// 📣 relay: publish one article, check it was sent once (fake token → "failed" row), edits don't re-send
{
  const H = { Authorization: `JWT ${login.token}`, 'Content-Type': 'application/json' }
  const f = async (m, path, data) => { const r = await fetch(base + path, { method: m, headers: H, body: data ? JSON.stringify(data) : undefined }); const t = await r.text(); let j = null; try { j = JSON.parse(t) } catch {} ; return { status: r.status, j, t } }
  const media = (await f('GET', '/api/media?limit=1&depth=0')).j?.docs?.[0]
  const cat = (await f('GET', '/api/categories?limit=1&depth=0')).j?.docs?.[0]
  const a = await f('POST', '/api/articles', { title: 'Relay test khabar', slug: 'relay-test-khabar', excerpt: 'Auto-post test', category: cat?.id, heroImage: media?.id, _status: 'published', content: { root: { type: 'root', version: 1, direction: null, format: '', indent: 0, children: [{ type: 'paragraph', version: 1, direction: null, format: '', indent: 0, textFormat: 0, children: [{ type: 'text', version: 1, text: 'Test', format: 0, detail: 0, mode: 'normal', style: '' }] }] } } })
  log('RELAY_ARTICLE', a.status, a.t.slice(0, 200))
  await new Promise((r) => setTimeout(r, 8000))
  const lg = (await f('GET', '/api/globals/social-relay/log')).j
  log('RELAY_LOG', JSON.stringify(lg).slice(0, 700))
  const aid = a.j?.doc?.id
  if (aid) {
    await f('PATCH', `/api/articles/${aid}`, { excerpt: 'Edited later' })
    await new Promise((r) => setTimeout(r, 4000))
    const lg2 = (await f('GET', '/api/globals/social-relay/log')).j
    log('RELAY_AFTER_EDIT (expect same)', lg2?.rows?.length, 'vs', lg?.rows?.length, lg2?.rows?.[0]?.at === lg?.rows?.[0]?.at)
    const rs = await f('POST', `/api/globals/social-relay/resend/${aid}`)
    log('RELAY_RESEND', JSON.stringify(rs.j).slice(0, 300))
  }
}
// 🔑 emergency reset + logout link
{
  const fd = (o) => new URLSearchParams(o)
  const g = await fetch(base + '/reset-admin'); log('RESET_GET', g.status)
  const bad = await fetch(base + '/reset-admin', { method: 'POST', body: fd({ token: 'wrong-token-wrong-token-xx', email: 'a@b.co', password: 'NewPassw0rd!1' }) }); log('RESET_BADTOKEN (401)', bad.status)
  const ok = await fetch(base + '/reset-admin', { method: 'POST', body: fd({ token: 'ci-reset-token-1234567890-abcdef', email: 'A@B.co ', password: 'NewPassw0rd!1' }) }); log('RESET_OK', ok.status, (await ok.text()).match(/✅[^<]*/)?.[0])
  const l2 = await fetch(base + '/api/users/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'a@b.co', password: 'NewPassw0rd!1' }) }); log('LOGIN_NEW_PASSWORD', l2.status)
  const l3 = await fetch(base + '/api/users/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'a@b.co', password: 'Passw0rd!x' }) }); log('LOGIN_OLD_PASSWORD (401)', l3.status)
}
// ⚡ edge cache: MISS → HIT → (after 65s) STALE + background refresh → HIT ; robots meta ; media cache header
{
  const hit = async (path) => { const r = await fetch(base + path, { redirect: 'manual' }); const t = await r.text(); return [r.status, r.headers.get('x-tt-cache'), r.headers.get('cache-control'), t] }
  const u = '/?cachetest=' + Date.now()
  const a = await hit(u), b = await hit(u)
  log('CACHE_1', a[0], a[1], '| CACHE_2', b[0], b[1], b[2])
  await new Promise((r) => setTimeout(r, 65000))
  const c = await hit(u)
  await new Promise((r) => setTimeout(r, 8000))
  const d = await hit(u)
  log('CACHE_AFTER_65s', c[0], c[1], '| THEN', d[0], d[1])
  const art = (a[3].match(/href="(\/[a-z-]+\/[a-z0-9-]{8,})"/) || [])[1]
  if (art) { const x = await hit(art); log('ARTICLE_ROBOTS', art, JSON.stringify(x[3].match(/<meta name="robots"[^>]*>/))) }
  const m = (a[3].match(/\/api\/media\/file\/[^"\s]+/) || [])[0]
  if (m) { const r = await fetch(base + m.replace(/&amp;/g, '&')); log('MEDIA_CACHE', r.status, r.headers.get('cache-control')) }
}
// 📍 my city + 🔊 listen (anonymous reader, phone size)
{
  const H = { Authorization: `JWT ${login.token}`, 'Content-Type': 'application/json' }
  const media = (await (await fetch(base + '/api/media?limit=1&depth=0', { headers: H })).json())?.docs?.[0]
  const cat = (await (await fetch(base + '/api/categories?limit=1&depth=0', { headers: H })).json())?.docs?.[0]
  const mk = await fetch(base + '/api/articles', { method: 'POST', headers: H, body: JSON.stringify({ title: 'रायपुर में नई सड़क का उद्घाटन, लोगों को मिलेगी राहत', slug: 'raipur-road-test', excerpt: 'रायपुर शहर में नई सड़क शुरू हुई।', location: 'रायपुर', category: cat?.id, heroImage: media?.id, _status: 'published', content: { root: { type: 'root', version: 1, direction: null, format: '', indent: 0, children: [{ type: 'paragraph', version: 1, direction: null, format: '', indent: 0, textFormat: 0, children: [{ type: 'text', version: 1, text: 'रायपुर में आज नई सड़क का उद्घाटन हुआ। इससे हजारों लोगों को फायदा होगा। अधिकारियों ने बताया कि काम समय पर पूरा हुआ।', format: 0, detail: 0, mode: 'normal', style: '' }] }] } } }) })
  log('CITY_ARTICLE', mk.status)
  const api1 = await fetch(base + '/api/articles/city?place=' + encodeURIComponent('रायपुर') + '&lang=hi'); log('CITY_API', api1.status, api1.headers.get('cache-control'), (await api1.text()).slice(0, 300))
  const api2 = await fetch(base + '/api/articles/city?place=xyz'); log('CITY_API_BAD (400)', api2.status)
  const b2 = await chromium.launch()
  const c2 = await b2.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })
  const p2 = await c2.newPage()
  const errs = []
  p2.on('pageerror', (e) => errs.push(String(e).slice(0, 200)))
  await p2.goto(base + '/?t=' + Date.now(), { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {})
  log('CITY_SECTION', await p2.locator('.my-city').count(), '| options', await p2.locator('.city-select option').count())
  await p2.selectOption('.city-select', 'रायपुर').catch((e) => log('SELECT_ERR', String(e).slice(0, 150)))
  await p2.waitForTimeout(3500)
  log('CITY_ITEMS', await p2.locator('.my-city .row-card').count(), '|', (await p2.locator('.my-city').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 250))
  await p2.locator('.my-city').scrollIntoViewIfNeeded().catch(() => {})
  await p2.screenshot({ path: `${out}/city.png` })
  await p2.reload({ waitUntil: 'networkidle' }).catch(() => {})
  await p2.waitForTimeout(2500)
  log('CITY_REMEMBERED', await p2.locator('.my-city .row-card').count(), (await p2.locator('.my-city h2').innerText().catch(() => '')).trim())
  await p2.goto(base + '/' + (cat?.slug || 'india') + '/raipur-road-test', { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {})
  log('LISTEN_BTN', await p2.locator('.listen-main').count(), (await p2.locator('.listen').innerText().catch(() => 'NONE')).replace(/\s+/g, ' '))
  await p2.locator('.listen-main').click().catch((e) => log('LISTEN_CLICK_ERR', String(e).slice(0, 150)))
  await p2.waitForTimeout(1500)
  log('LISTEN_AFTER_CLICK', (await p2.locator('.listen').innerText().catch(() => 'NONE')).replace(/\s+/g, ' '), '| highlighted', await p2.locator('.tt-reading').count(), '| queue', await p2.evaluate(() => document.querySelectorAll('article.article h1, article.article .prose p').length))
  await p2.screenshot({ path: `${out}/listen.png` })
  log('READER_PAGE_ERRORS', JSON.stringify(errs))
  await b2.close()
}
// 💬 comments + 📊 poll
{
  const H = { Authorization: `JWT ${login.token}`, 'Content-Type': 'application/json' }
  const J = { 'Content-Type': 'application/json' }
  const f = async (m, path, data, h = J) => { const r = await fetch(base + path, { method: m, headers: h, body: data ? JSON.stringify(data) : undefined }); const t = await r.text(); let j = null; try { j = JSON.parse(t) } catch {}; return { s: r.status, j, t } }
  const art = (await f('GET', '/api/articles?where[slug][equals]=raipur-road-test&depth=1&limit=1', null, H)).j?.docs?.[0]
  log('C_ARTICLE', art?.id, art?.category?.slug)
  const c1 = await f('POST', '/api/comments/post', { articleId: art.id, name: 'रमेश', text: 'बहुत अच्छी खबर है, धन्यवाद।' }); log('C_POST', c1.s, JSON.stringify(c1.j))
  const c2 = await f('POST', '/api/comments/post', { articleId: art.id, name: 'Spam', text: 'Visit www.spam-site.com for offers' }); log('C_LINK (400 link)', c2.s, JSON.stringify(c2.j))
  const c3 = await f('POST', '/api/comments/post', { articleId: art.id, name: 'Bot', text: 'hello there friend', website: 'http://x' }); log('C_HONEYPOT (ok, not saved)', c3.s)
  const c4 = await f('POST', '/api/comments/post', { articleId: art.id, name: 'x', text: 'hi' }); log('C_SHORT (400)', c4.s)
  const l0 = await f('GET', `/api/comments/for/${art.id}`); log('C_LIST_BEFORE_APPROVAL (0)', l0.j?.comments?.length)
  const anon = await f('GET', '/api/comments'); log('C_PUBLIC_REST (403)', anon.s)
  const adminList = await f('GET', '/api/comments?depth=0', null, H); log('C_ADMIN_LIST', adminList.s, adminList.j?.totalDocs, adminList.j?.docs?.map((d) => d.status + ':' + d.name).join(','))
  const cid = adminList.j?.docs?.[0]?.id
  const ap = await f('PATCH', `/api/comments/${cid}`, { status: 'approved', reply: 'धन्यवाद रमेश जी।' }, H); log('C_APPROVE', ap.s)
  const l1 = await f('GET', `/api/comments/for/${art.id}`); log('C_LIST_AFTER', JSON.stringify(l1.j).slice(0, 300))
  await f('POST', '/api/comments/post', { articleId: art.id, name: 'रमेश', text: 'दूसरी टिप्पणी यहाँ है।' }); await f('POST', '/api/comments/post', { articleId: art.id, name: 'रमेश', text: 'तीसरी टिप्पणी यहाँ है।' })
  const c5 = await f('POST', '/api/comments/post', { articleId: art.id, name: 'रमेश', text: 'चौथी टिप्पणी यहाँ है।' }); log('C_RATE_LIMIT (429)', c5.s, JSON.stringify(c5.j))
  const pc = await f('POST', '/api/polls', { question: 'क्या आपके शहर की सड़कें ठीक हैं?', active: true, options: [{ label: 'हाँ' }, { label: 'नहीं' }, { label: 'कह नहीं सकते' }] }, H); log('POLL_CREATE', pc.s, pc.t.slice(0, 120))
  const pa = await f('GET', '/api/polls/active'); log('POLL_ACTIVE', JSON.stringify(pa.j).slice(0, 300))
  const po = pa.j?.poll
  if (po) {
    const v1 = await f('POST', `/api/polls/${po.id}/vote`, { optionId: po.options[1].id }); log('POLL_VOTE', v1.s, JSON.stringify(v1.j).slice(0, 260))
    const v2 = await f('POST', `/api/polls/${po.id}/vote`, { optionId: po.options[0].id }); log('POLL_VOTE_AGAIN (already, total 1)', v2.s, v2.j?.already, v2.j?.poll?.total)
    const v3 = await f('POST', `/api/polls/${po.id}/vote`, { optionId: 'nope' }); log('POLL_BAD_OPTION (400)', v3.s)
  }
  const b3 = await chromium.launch()
  const p3 = await (await b3.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })).newPage()
  const errs = []
  p3.on('pageerror', (e) => errs.push(String(e).slice(0, 200)))
  await p3.goto(base + '/' + (art?.category?.slug || 'india') + '/raipur-road-test?c=' + Date.now(), { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {})
  await p3.locator('.comments').scrollIntoViewIfNeeded().catch(() => {})
  await p3.waitForTimeout(2500)
  log('C_UI', (await p3.locator('.comments').innerText().catch(() => 'NONE')).replace(/\s+/g, ' ').slice(0, 300))
  await p3.screenshot({ path: `${out}/comments.png` })
  await p3.goto(base + '/?p=' + Date.now(), { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {})
  await p3.waitForTimeout(1500)
  await p3.locator('.poll').scrollIntoViewIfNeeded().catch(() => {})
  log('POLL_UI', (await p3.locator('.poll').innerText().catch(() => 'NONE')).replace(/\s+/g, ' ').slice(0, 200))
  await p3.locator('.poll-opts label').first().click().catch(() => {})
  await p3.locator('.poll .btn').click().catch(() => {})
  await p3.waitForTimeout(2500)
  log('POLL_UI_AFTER', (await p3.locator('.poll').innerText().catch(() => 'NONE')).replace(/\s+/g, ' ').slice(0, 200))
  await p3.screenshot({ path: `${out}/poll.png` })
  log('READER2_PAGE_ERRORS', JSON.stringify(errs))
  await b3.close()
}
// 🗞️ daily bulletin
{
  const H = { Authorization: `JWT ${login.token}`, 'Content-Type': 'application/json' }
  const f = async (m, path, data) => { const r = await fetch(base + path, { method: m, headers: H, body: data ? JSON.stringify(data) : undefined }); const t = await r.text(); let j = null; try { j = JSON.parse(t) } catch {}; return { s: r.status, j, t } }
  const g0 = (await f('GET', '/api/globals/social-relay?depth=0')).j
  log('BULL_DEFAULTS', g0?.bulletinEnabled, g0?.bulletinTimes, g0?.bulletinCount, g0?.bulletinTitle, '| target.bulletin', g0?.targets?.map((t) => t.bulletin).join(','))
  const bad = await f('POST', '/api/globals/social-relay', { bulletinTimes: '25:99' }); log('BULL_BAD_TIME (400)', bad.s)
  const pv = await f('GET', '/api/globals/social-relay/bulletin'); log('BULL_PREVIEW', pv.s, JSON.stringify(pv.j).slice(0, 700))
  const anon = await fetch(base + '/api/globals/social-relay/bulletin'); log('BULL_ANON (403)', anon.status)
  const send = await f('POST', '/api/globals/social-relay/bulletin'); log('BULL_SEND_NOW', send.s, JSON.stringify(send.j?.sent).slice(0, 400), 'count', send.j?.count)
  // scheduler: set a time 3 minutes ago (IST) and call the cron endpoint path through the desk run with the internal token
  const d = new Date(Date.now() + 5.5 * 3600000 - 3 * 60000)
  const hhmm = String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0')
  const up = await f('POST', '/api/globals/social-relay', { bulletinEnabled: true, bulletinTimes: `${hhmm}, 03:15`, bulletinCount: 3 }); log('BULL_ENABLE', up.s, hhmm)
  const r1 = await f('POST', '/api/globals/social-relay/bulletin-tick'); log('BULL_TICK_1', r1.s, JSON.stringify(r1.j).slice(0, 300))
  const r2 = await f('POST', '/api/globals/social-relay/bulletin-tick'); log('BULL_TICK_2 (null = already sent)', r2.s, JSON.stringify(r2.j).slice(0, 100))
  const lg = (await f('GET', '/api/globals/social-relay/log')).j
  log('BULL_LOG', JSON.stringify(lg?.rows?.filter((r) => r.article_id < 0)).slice(0, 500))
}
// 📨 reader tips
{
  const H = { Authorization: `JWT ${login.token}`, 'Content-Type': 'application/json' }
  const J = { 'Content-Type': 'application/json' }
  const f = async (m, path, data, h = J) => { const r = await fetch(base + path, { method: m, headers: h, body: data ? JSON.stringify(data) : undefined }); const t = await r.text(); let j = null; try { j = JSON.parse(t) } catch {}; return { s: r.status, j, t } }
  log('TIP_SHORT (400)', (await f('POST', '/api/reader-tips/send', { name: 'A', message: 'hi' })).s)
  log('TIP_BAD_PHONE (400)', (await f('POST', '/api/reader-tips/send', { name: 'सुरेश', phone: '12345', message: 'हमारे गाँव में तीन दिन से बिजली नहीं है, कोई सुनवाई नहीं।' })).s)
  log('TIP_HONEYPOT', (await f('POST', '/api/reader-tips/send', { name: 'bot', message: 'x'.repeat(40), website: 'x' })).s)
  log('TIP_PUBLIC_REST (403)', (await f('GET', '/api/reader-tips')).s)
  const b4 = await chromium.launch()
  const p4 = await (await b4.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })).newPage()
  const errs = []
  p4.on('pageerror', (e) => errs.push(String(e).slice(0, 200)))
  const resp = await p4.goto(base + '/send-news', { waitUntil: 'networkidle', timeout: 120000 }).catch(() => null)
  log('TIP_PAGE', resp?.status(), (await p4.locator('h1').innerText().catch(() => 'NONE')))
  await p4.locator('.g-form input').nth(0).fill('सुरेश साहू')
  await p4.locator('.g-form input[type=tel]').fill('9876543210')
  await p4.selectOption('.g-form select', 'रायपुर').catch((e) => log('TIP_SELECT_ERR', String(e).slice(0, 120)))
  await p4.locator('.g-form textarea').fill('हमारे वार्ड में तीन दिन से पानी की सप्लाई बंद है। नगर निगम में शिकायत की पर कोई नहीं आया।')
  await p4.screenshot({ path: `${out}/tip.png`, fullPage: true })
  await p4.locator('.g-form button[type=submit]').click()
  await p4.waitForTimeout(3000)
  log('TIP_AFTER_SUBMIT', (await p4.locator('.wrap.article').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(-160))
  const en = await p4.goto(base + '/en/send-news', { waitUntil: 'domcontentloaded' }).catch(() => null)
  log('TIP_PAGE_EN', en?.status(), (await p4.locator('h1').innerText().catch(() => 'NONE')))
  await p4.goto(base + '/?t=' + Date.now(), { waitUntil: 'networkidle' }).catch(() => {})
  log('TIP_LINKS home', await p4.locator('a.city-send').count(), 'footer', await p4.locator('footer a[href$="/send-news"]').count())
  log('TIP_PAGE_ERRORS', JSON.stringify(errs))
  await b4.close()
  const list = await f('GET', '/api/reader-tips?depth=0', null, H)
  log('TIP_ADMIN_LIST', list.s, list.j?.totalDocs, JSON.stringify(list.j?.docs?.map((d) => [d.status, d.name, d.phone, d.place, String(d.message).slice(0, 30)])))
  const upd = await f('PATCH', `/api/reader-tips/${list.j?.docs?.[0]?.id}`, { status: 'checking', note: 'Phone par pushti ki' }, H); log('TIP_UPDATE', upd.s)
}
// 📊 live scorecards
{
  const H = { Authorization: `JWT ${login.token}`, 'Content-Type': 'application/json' }
  const f = async (m, path, data, h = H) => { const r = await fetch(base + path, { method: m, headers: h, body: data ? JSON.stringify(data) : undefined }); const t = await r.text(); let j = null; try { j = JSON.parse(t) } catch {}; return { s: r.status, j, t } }
  const mk = await f('POST', '/api/scoreboards', { title: 'पश्चिम बंगाल चुनाव नतीजे 2026', kind: 'election', active: true, totalSeats: 294, note: 'शाम 4 बजे तक', sourceUrl: 'https://results.eci.gov.in/ResultAcGenMay2026/partywiseresult-S25.htm', auto: false })
  log('SB_CREATE', mk.s, mk.t.slice(0, 120))
  const id = mk.j?.doc?.id
  log('SB_BAD_URL (400)', (await f('POST', '/api/scoreboards', { title: 'x', sourceUrl: 'https://evil.example.com/a' })).s)
  const ps = await f('POST', `/api/scoreboards/${id}/paste`, { text: 'Party\tWon\tLeading\tTotal\nBharatiya Janata Party - BJP\t150\t57\t207\nAll India Trinamool Congress - AITC\t60\t20\t80\nIndian National Congress - INC\t2\t0\t2\nIndependent - IND\t1\t1\t2\nTotal\t213\t78\t291' })
  log('SB_PASTE', ps.s, JSON.stringify(ps.j))
  log('SB_PASTE_JUNK', JSON.stringify((await f('POST', `/api/scoreboards/${id}/paste`, { text: 'kuch bhi nahi' })).j))
  log('SB_PASTE_ANON (403)', (await f('POST', `/api/scoreboards/${id}/paste`, { text: 'A 1 0 1' }, { 'Content-Type': 'application/json' })).s)
  const rf = await f('POST', `/api/scoreboards/${id}/refresh`); log('SB_ECI_REFRESH (ok or a clear reason)', rf.s, JSON.stringify(rf.j))
  const sp1 = await f('POST', `/api/scoreboards/${id}/paste-seats`, { text: 'Constituency\tConst. No.\tLeading Candidate\tLeading Party\tTrailing Candidate\tTrailing Party\tMargin\tRound\tStatus\nALIPURDUARS\t12\tPARITOSH DAS\tBharatiya Janata Party\ti\tSUMAN KANJILAL\tAll India Trinamool Congress\ti\t70420\t24/24\tResult Declared\nAMDANGA\t102\tMOHAMMAD KASEM SIDDIQUE\tAll India Trinamool Congress\tARINDAM DEY\tBharatiya Janata Party\t2995\t18/20\tResult in Progress' })
  log('SEATS_PASTE_1', JSON.stringify(sp1.j))
  const sp2 = await f('POST', `/api/scoreboards/${id}/paste-seats`, { text: 'AMTA\t181\tAMIT SAMANTA\tBharatiya Janata Party\tSUKANTA KUMAR PAUL\tAll India Trinamool Congress\t4454\t20/20\tResult Declared\nAMDANGA\t102\tMOHAMMAD KASEM SIDDIQUE\tAll India Trinamool Congress\tARINDAM DEY\tBharatiya Janata Party\t3100\t20/20\tResult Declared' })
  log('SEATS_PASTE_2 (added 2, total 3)', JSON.stringify(sp2.j))
  log('SEATS_PASTE_JUNK', JSON.stringify((await f('POST', `/api/scoreboards/${id}/paste-seats`, { text: 'kuch nahi' })).j))
  log('SEATS_ANON_WRITE (403)', (await f('POST', `/api/scoreboards/${id}/paste-seats`, { clear: true }, { 'Content-Type': 'application/json' })).s)
  const rs = await f('POST', `/api/scoreboards/${id}/refresh-seats`); log('SEATS_ECI (ok or clear reason)', JSON.stringify(rs.j))
  const sg = await fetch(base + `/api/scoreboards/${id}/seats`); log('SEATS_PUBLIC', sg.status, (await sg.text()).slice(0, 420))
  const c1 = await f('POST', '/api/scoreboards/cricket-refresh'); log('CRICKET_1', JSON.stringify(c1.j).slice(0, 200))
  const c2 = await f('POST', '/api/scoreboards/cricket-refresh'); log('CRICKET_2', JSON.stringify(c2.j).slice(0, 200))
  const live = await fetch(base + '/api/scoreboards/live'); const lj = await live.json()
  log('SB_LIVE', live.status, live.headers.get('cache-control'), JSON.stringify(lj.boards?.[0]).slice(0, 500))
  log('SB_LIVE_MATCH', JSON.stringify(lj.matches?.[0]).slice(0, 600))
  const b5 = await chromium.launch()
  const p5 = await (await b5.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })).newPage()
  const errs = []
  p5.on('pageerror', (e) => errs.push(String(e).slice(0, 200)))
  await p5.goto(base + '/?s=' + Date.now(), { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {})
  await p5.waitForTimeout(1500)
  log('SB_HOME', (await p5.locator('.scores').innerText().catch(() => 'NONE')).replace(/\s+/g, ' ').slice(0, 400))
  await p5.locator('.scores').scrollIntoViewIfNeeded().catch(() => {})
  await p5.screenshot({ path: `${out}/scores-home.png` })
  const sp = await p5.goto(base + '/scores', { waitUntil: 'networkidle', timeout: 120000 }).catch(() => null)
  await p5.waitForTimeout(1500)
  log('SB_PAGE', sp?.status(), (await p5.locator('.scores').innerText().catch(() => 'NONE')).replace(/\s+/g, ' ').slice(0, 500))
  log('SEATS_UI', (await p5.locator('.seats').innerText().catch(() => 'NONE')).replace(/\\s+/g, ' ').slice(0, 300))
  await p5.locator('.seat-q').fill('amta').catch(() => {})
  await p5.waitForTimeout(400)
  log('SEATS_SEARCH amta', await p5.locator('.seat-list li').count(), (await p5.locator('.seat-list').innerText().catch(() => '')).replace(/\\s+/g, ' ').slice(0, 160))
  await p5.screenshot({ path: `${out}/scores-page.png`, fullPage: true })
  log('SB_PAGE_EN', (await p5.goto(base + '/en/scores', { waitUntil: 'networkidle' }).catch(() => null))?.status(), (await p5.locator('.scores').innerText().catch(() => 'NONE')).replace(/\s+/g, ' ').slice(0, 160))
  log('SB_PAGE_ERRORS', JSON.stringify(errs))
  await b5.close()
  const b6 = await chromium.launch()
  const c6 = await b6.newContext({ viewport: { width: 1366, height: 900 }, extraHTTPHeaders: { Authorization: `JWT ${login.token}` } })
  const p6 = await c6.newPage()
  await p6.goto(base + `/admin/collections/scoreboards/${id}`, { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {})
  await p6.waitForTimeout(3000)
  log('SB_ADMIN_TOOLS', (await p6.locator('.td-relay').innerText().catch(() => 'NO TOOLS')).replace(/\s+/g, ' ').slice(0, 260), '| rows', await p6.locator('[id^="rows-row-"]').count())
  await p6.screenshot({ path: `${out}/scores-admin.png`, fullPage: true })
  await b6.close()
}
// 🌙 dark mode, 🔖 read later, staff alerts, forgot password
{
  const H = { Authorization: `JWT ${login.token}`, 'Content-Type': 'application/json' }
  const jobs = await (await fetch(base + '/api/push-jobs?limit=5&depth=0&sort=-createdAt', { headers: H })).json()
  log('STAFF_ALERT_JOBS', jobs.totalDocs, JSON.stringify((jobs.docs || []).map((j) => [j.audience, j.title, j.status]).slice(0, 4)))
  const fp = await fetch(base + '/api/users/forgot-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'a@b.co' }) })
  log('FORGOT_PASSWORD (email off in CI)', fp.status, (await fp.text()).slice(0, 160))
  const b7 = await chromium.launch()
  const p7 = await (await b7.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })).newPage()
  const errs = []
  p7.on('pageerror', (e) => errs.push(String(e).slice(0, 200)))
  await p7.goto(base + '/?d=' + Date.now(), { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {})
  log('THEME_BTN', await p7.locator('.theme-btn').count(), 'theme', await p7.evaluate(() => document.documentElement.dataset.theme || 'light'))
  await p7.locator('.theme-btn').click()
  await p7.waitForTimeout(400)
  log('THEME_AFTER', await p7.evaluate(() => [document.documentElement.dataset.theme, getComputedStyle(document.body).backgroundColor, getComputedStyle(document.body).color, localStorage.getItem('tt-theme')].join(' | ')))
  await p7.screenshot({ path: `${out}/dark-home-1.png` })
  await p7.evaluate(() => window.scrollTo(0, 900)); await p7.waitForTimeout(500)
  await p7.screenshot({ path: `${out}/dark-home-2.png` })
  await p7.goto(base + '/india/raipur-road-test', { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {})
  log('THEME_KEPT_ON_NEXT_PAGE', await p7.evaluate(() => document.documentElement.dataset.theme))
  log('SAVE_BTN', (await p7.locator('.save-wrap').innerText().catch(() => 'NONE')).replace(/\s+/g, ' '))
  await p7.locator('.save-btn').click()
  await p7.waitForTimeout(300)
  log('SAVE_AFTER', (await p7.locator('.save-wrap').innerText().catch(() => 'NONE')).replace(/\s+/g, ' '))
  await p7.screenshot({ path: `${out}/dark-article-1.png` })
  await p7.locator('.comments').scrollIntoViewIfNeeded().catch(() => {}); await p7.waitForTimeout(1500)
  await p7.screenshot({ path: `${out}/dark-article-2.png` })
  await p7.goto(base + '/saved', { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {})
  await p7.waitForTimeout(800)
  log('SAVED_PAGE', (await p7.locator('.wrap').first().innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 220))
  await p7.screenshot({ path: `${out}/dark-saved.png` })
  await p7.goto(base + '/scores', { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {}); await p7.waitForTimeout(1200)
  await p7.screenshot({ path: `${out}/dark-scores.png` })
  await p7.locator('.theme-btn').click(); await p7.waitForTimeout(300)
  log('THEME_BACK_TO_LIGHT', await p7.evaluate(() => [document.documentElement.dataset.theme || 'light', getComputedStyle(document.body).backgroundColor].join(' | ')))
  log('THEME_PAGE_ERRORS', JSON.stringify(errs))
  await b7.close()
}
// privacy addendum
{
  const H = { Authorization: `JWT ${login.token}`, 'Content-Type': 'application/json' }
  const para = (text) => ({ root: { type: 'root', version: 1, direction: null, format: '', indent: 0, children: [{ type: 'paragraph', version: 1, direction: null, format: '', indent: 0, textFormat: 0, children: [{ type: 'text', version: 1, text, format: 0, detail: 0, mode: 'normal', style: '' }] }] } })
  const mk = await fetch(base + '/api/pages', { method: 'POST', headers: H, body: JSON.stringify({ title: 'Privacy Policy', slug: 'privacy-policy', content: para('Editor ka likha privacy text.') }) })
  log('PRIV_PAGE_CREATE', mk.status)
  for (const u of ['/privacy-policy', '/en/privacy-policy', '/about-us']) { const r = await fetch(base + u); const t = await r.text(); log('PRIV', u, r.status, 'addendum', t.includes('privacy-add'), (t.match(/<h2>([^<]*)<\/h2>/) || [])[1]) }
}
// 📍 city pages, 🎓 jobs, 📸 gallery
{
  const H = { Authorization: `JWT ${login.token}`, 'Content-Type': 'application/json' }
  const f = async (m, path, data, h = H) => { const r = await fetch(base + path, { method: m, headers: h, body: data ? JSON.stringify(data) : undefined }); const t = await r.text(); let j = null; try { j = JSON.parse(t) } catch {}; return { s: r.status, j, t } }
  for (const u of ['/city', '/city/raipur', '/en/city/raipur', '/city/durg-bhilai', '/city/bastar-jagdalpur', '/city/not-a-city']) {
    const r = await fetch(base + u); const t = await r.text()
    log('CITY_PAGE', u, r.status, '| h1:', (t.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1]?.replace(/<[^>]+>/g, '').trim(), '| stories', (t.match(/class="row-card"|class="lead/g) || []).length, '| robots', (t.match(/<meta name="robots" content="([^"]*)"/) || [])[1], '| title', (t.match(/<title>([^<]*)/) || [])[1]?.slice(0, 70))
  }
  const soon = new Date(Date.now() + 5 * 86400000).toISOString(), gone = new Date(Date.now() - 5 * 86400000).toISOString()
  log('JOB_CREATE', (await f('POST', '/api/notices', { title: 'CGPSC राज्य सेवा परीक्षा 2026 — 246 पद', kind: 'job', org: 'CGPSC', scope: 'cg', posts: 246, qualification: 'स्नातक', lastDate: soon, link: 'https://psc.cg.gov.in/', details: 'आयु सीमा 21-40 वर्ष। ऑनलाइन आवेदन।' })).s,
    (await f('POST', '/api/notices', { title: 'CG Vyapam शिक्षक भर्ती परीक्षा रिज़ल्ट', kind: 'result', org: 'CG Vyapam', link: 'https://vyapamcg.cgstate.gov.in/' })).s,
    (await f('POST', '/api/notices', { title: 'पुरानी भर्ती', kind: 'job', org: 'SSC', scope: 'national', lastDate: gone, link: 'https://ssc.gov.in/' })).s,
    'bad link (400):', (await f('POST', '/api/notices', { title: 'x', kind: 'job', org: 'x', link: 'http://middleman.example' })).s,
    'anon create (403):', (await f('POST', '/api/notices', { title: 'x', kind: 'job', org: 'x', link: 'https://a.b' }, { 'Content-Type': 'application/json' })).s)
  await new Promise((r) => setTimeout(r, 1000))
  for (const u of ['/jobs?c=1', '/jobs?type=result&c=1', '/en/jobs?c=1']) { const r = await fetch(base + u); const t = await r.text(); log('JOBS_PAGE', u, r.status, 'items', (t.match(/class="nt(?: old)?"/g) || []).length, 'old', (t.match(/class="nt old"/g) || []).length, 'JobPosting', t.includes('JobPosting'), (t.match(/(\d+) दिन बाकी|(\d+) days left/) || [])[0]) }
  const medias = (await f('GET', '/api/media?limit=2&depth=0')).j?.docs || []
  const art = (await f('GET', '/api/articles?where[slug][equals]=raipur-road-test&depth=0&limit=1')).j?.docs?.[0]
  const up = await f('PATCH', `/api/articles/${art.id}`, { gallery: [{ image: medias[0]?.id, caption: 'पहली तस्वीर: उद्घाटन' }, { image: medias[medias.length - 1]?.id, caption: 'दूसरी तस्वीर' }], _status: 'published' })
  log('GALLERY_SAVE', up.s, up.t.slice(0, 160))
  await new Promise((r) => setTimeout(r, 31000))
  const ap = await fetch(base + '/india/raipur-road-test?g=' + Date.now()); const at = await ap.text()
  log('GALLERY_ON_ARTICLE', ap.status, 'section', at.includes('class="gallery"'), 'figures', (at.match(/<figure/g) || []).length, 'caption', at.includes('पहली तस्वीर'))
  const ph = await fetch(base + '/photos?g=' + Date.now()); const pt = await ph.text(); log('PHOTOS_PAGE', ph.status, 'cards', (pt.match(/class="card"/g) || []).length || (pt.match(/raipur-road-test/g) || []).length)
  const b8 = await chromium.launch()
  const p8 = await (await b8.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })).newPage()
  const errs = []; p8.on('pageerror', (e) => errs.push(String(e).slice(0, 200)))
  await p8.goto(base + '/india/raipur-road-test?g2=' + Date.now(), { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {})
  await p8.locator('.gallery').scrollIntoViewIfNeeded().catch(() => {}); await p8.waitForTimeout(800)
  await p8.locator('.gal-btn.next').click().catch(() => {}); await p8.waitForTimeout(900)
  log('GALLERY_UI', (await p8.locator('.gal-head').innerText().catch(() => 'NONE')).replace(/\s+/g, ' '))
  await p8.screenshot({ path: `${out}/gallery.png` })
  await p8.goto(base + '/jobs?c=2', { waitUntil: 'networkidle' }).catch(() => {}); await p8.screenshot({ path: `${out}/jobs.png`, fullPage: true })
  await p8.goto(base + '/city/raipur?c=2', { waitUntil: 'networkidle' }).catch(() => {}); await p8.screenshot({ path: `${out}/city-page.png`, fullPage: true })
  log('NEWPAGES_ERRORS', JSON.stringify(errs))
  await b8.close()
}
// 🗓️ today page, 📰 e-paper, 🎓 automatic official notices
{
  const H = { Authorization: `JWT ${login.token}`, 'Content-Type': 'application/json' }
  const f = async (m, path, data, h = H) => { const r = await fetch(base + path, { method: m, headers: h, body: data ? JSON.stringify(data) : undefined }); const t = await r.text(); let j = null; try { j = JSON.parse(t) } catch {}; return { s: r.status, j, t } }
  const strip = (t) => t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, ' ').replace(/\s+/g, ' ')
  log('RATES_SAVE', (await f('POST', '/api/globals/daily-rates', { rateDate: new Date().toISOString(), city: 'रायपुर', sourceNote: 'IBJA / IOCL', gold24: 128450, gold22: 117750, silver: 158000, petrol: 100.45, diesel: 93.39 })).s, 'anon (403):', (await f('POST', '/api/globals/daily-rates', { gold24: 1 }, { 'Content-Type': 'application/json' })).s)
  log('WEATHER_REFRESH', JSON.stringify((await f('POST', '/api/scoreboards/weather-refresh')).j))
  log('KUNDALI_REFRESH', JSON.stringify((await f('POST', '/api/scoreboards/kundali-refresh')).j), 'anon (403):', (await f('POST', '/api/scoreboards/kundali-refresh', null, {})).s)
  await new Promise((r) => setTimeout(r, 125000))
  const a = await fetch(base + '/aaj?t=' + Date.now()); const at = strip(await a.text())
  const i = at.indexOf('आज का पंचांग')
  log('AAJ', a.status, at.slice(i, i + 1500))
  { const fi = at.indexOf('आने वाले व्रत'); log('AAJ_FEST', fi, at.slice(fi, fi + 400)) }
  { const r1 = await fetch(base + '/rashifal?t=' + Date.now()); const rt = strip(await r1.text()); const ri = rt.indexOf('आज का राशिफल', rt.indexOf('साप्ताहिक')); log('RASHIFAL', r1.status, rt.slice(ri, ri + 700)); const wi = rt.indexOf('साप्ताहिक राशिफल'); log('RASHIFAL_WEEK', rt.slice(wi, wi + 200)); const ni = rt.indexOf('राशिफल चंद्र राशि'); log('RASHIFAL_NOTE', rt.slice(ni, ni + 330)); log('RASHIFAL_EN', (await fetch(base + '/en/rashifal')).status) }
  const w = at.indexOf('छत्तीसगढ़ का मौसम'); log('AAJ_WEATHER', at.slice(w, w + 300))
  const rr = at.indexOf('आज के भाव'); log('AAJ_RATES', at.slice(rr, rr + 260))
  const hm = strip(await (await fetch(base + '/?ts=' + Date.now())).text()); const hi2 = hm.indexOf('🕉️'); log('HOME_TODAY_STRIP', hm.slice(hi2, hi2 + 160))
  log('AAJ_EN', (await fetch(base + '/en/aaj')).status)
  {
    const midnightIST = Date.parse(new Date(Date.now() + 19800000).toISOString().slice(0, 10) + 'T00:00:00Z') - 19800000
    const arts = (await f('GET', '/api/articles?depth=0&limit=4&sort=-createdAt')).j?.docs || []
    let n = 0
    for (const a of arts) log('EPAPER_BACKDATE', a.slug, (await f('PATCH', `/api/articles/${a.id}`, { publishedAt: new Date(midnightIST - (2 + n++) * 3600000).toISOString(), _status: 'published' })).s)
  }
  const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10), yest = new Date(Date.now() + 19800000 - 86400000).toISOString().slice(0, 10)
  for (const u of ['/epaper', `/epaper/${today}`, `/epaper/${yest}`, '/epaper/2999-01-01', '/epaper/abc', '/en/epaper']) { const r = await fetch(base + u + '?e=' + Date.now()); const t = await r.text(); log('EPAPER', u, r.status, 'items', (t.match(/class="ep-item"/g) || []).length, 'lead', t.includes('class="ep-lead"'), 'sections', (t.match(/class="ep-sec"/g) || []).length, strip(t).match(/(इस दिन का अंक[^।]*।|इस अंक में \d+ खबरें|No stories[^.]*\.)/)?.[0] || '') }
  // official job source + items → notices
  const jc = (await f('GET', '/api/categories?where[slug][equals]=jobs-education&depth=0&limit=1')).j?.docs?.[0]
  const src = await f('POST', '/api/news-sources', { name: 'CGPSC — टेस्ट', kind: 'govt', region: 'cg', rights: 'open', url: 'https://psc.cg.gov.in/', feedType: 'page', lang: 'hi', active: true, defaultCategory: jc?.id })
  log('NOTICE_SRC', src.s, jc?.id)
  const sid = src.j?.doc?.id
  {
    const { execSync } = await import('node:child_process')
    const rows = [['राज्य सेवा परीक्षा 2026 हेतु विज्ञापन क्रमांक 05/2026', 'https://psc.cg.gov.in/pdf/adv05.pdf'], ['State Service Exam 2025 – Final Result', 'https://psc.cg.gov.in/pdf/result.pdf'], ['Tender notice for supply of computers', 'https://psc.cg.gov.in/pdf/tender.pdf'], ['प्रवेश पत्र: वन सेवा परीक्षा 2026', 'https://psc.cg.gov.in/pdf/admit.pdf']]
    const now = new Date().toISOString()
    const sql = rows.map(([t, l], n) => `INSERT INTO news_items (key, source_id, title, link, rights, published_at, lang, updated_at, created_at) VALUES ('ci-notice-${n}', ${sid}, '${t}', '${l}', 'open', '${now}', 'hi', '${now}', '${now}');`).join(' ')
    try { execSync(`npx wrangler d1 execute tukoor-tukur-db --local --env ci --command "${sql}"`, { cwd: process.env.GITHUB_WORKSPACE, stdio: 'pipe', timeout: 120000 }); log('NOTICE_ITEMS_INSERTED') } catch (e) { log('NOTICE_ITEMS_ERR', String(e.stderr || e.message).slice(0, 300)) }
  }
  const sy = await f('POST', '/api/notices/sync'); log('NOTICE_SYNC', sy.s, JSON.stringify(sy.j))
  const sy2 = await f('POST', '/api/notices/sync'); log('NOTICE_SYNC_AGAIN (added 0)', JSON.stringify(sy2.j))
  log('NOTICE_SYNC_ANON (403)', (await f('POST', '/api/notices/sync', null, { 'Content-Type': 'application/json' })).s)
  const nl = (await f('GET', '/api/notices?where[auto][equals]=true&depth=0&limit=10')).j
  log('NOTICE_AUTO', nl?.totalDocs, JSON.stringify(nl?.docs?.map((n) => [n.kind, n.org, n.scope, n.title.slice(0, 34)])))
  const b9 = await chromium.launch()
  const p9 = await (await b9.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })).newPage()
  const errs = []; p9.on('pageerror', (e) => errs.push(String(e).slice(0, 200)))
  await p9.goto(base + '/aaj?s=' + Date.now(), { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {}); await p9.screenshot({ path: `${out}/aaj.png`, fullPage: true })
  await p9.goto(base + '/rashifal?s=' + Date.now(), { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {}); await p9.screenshot({ path: `${out}/rashifal.png`, fullPage: true })
  await p9.setViewportSize({ width: 1100, height: 900 })
  await p9.goto(base + '/epaper?s=' + Date.now(), { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {}); await p9.screenshot({ path: `${out}/epaper.png`, fullPage: true })
  await p9.emulateMedia({ media: 'print' }); await p9.screenshot({ path: `${out}/epaper-print.png`, fullPage: true })
  log('TODAY_ERRORS', JSON.stringify(errs))
  await b9.close()
}
// AI Desk: sections + priority
{
  const H = { Authorization: `JWT ${login.token}` }
  const gr = await fetch(base + '/api/news-stories/desk?view=inbox&hours=168&group=1', { headers: H }); const gt = await gr.text(); let g = {}; try { g = JSON.parse(gt) } catch {}
  if (!g.stories) log('DESK_GROUPED_RAW', gr.status, gt.slice(0, 300))
  log('DESK_GROUPED', g.grouped, 'stories', g.stories?.length, 'sections', Object.keys(g.sectionCount || {}).length, 'prio', JSON.stringify(g.stories?.reduce((a, s) => ((a[s.prio] = (a[s.prio] || 0) + 1), a), {})), 'why', JSON.stringify(g.stories?.[0]?.why))
  const l = await (await fetch(base + '/api/news-stories/desk?view=inbox&hours=168&sort=new', { headers: H })).json()
  log('DESK_LIST', l.grouped, l.stories?.length, 'sort', l.sort, 'first two lastSeen desc', l.stories?.[0]?.lastSeenAt >= l.stories?.[1]?.lastSeenAt)
  const bd = await chromium.launch()
  const cd = await bd.newContext({ viewport: { width: 1366, height: 900 } })
  const pd = await cd.newPage()
  const errs = []; pd.on('pageerror', (e) => errs.push(String(e).slice(0, 200)))
  await cd.addCookies([{ name: 'payload-token', value: login.token, url: base }])
  await pd.goto(base + '/admin/news-desk', { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {}); await pd.waitForTimeout(3000)
  await pd.selectOption('.td-filters select >> nth=0', '168').catch(() => {}); await pd.waitForTimeout(3000)
  log('DESK_UI', 'sections', await pd.locator('.td-sec').count(), 'cards', await pd.locator('.td-card').count(), 'chips', await pd.locator('.td-chips button').count(), 'high', await pd.locator('.td-card.p-high').count(), '|', (await pd.locator('.td-sec h2').allInnerTexts().catch(() => [])).join(' / ').replace(/\s+/g, ' ').slice(0, 200))
  await pd.screenshot({ path: `${out}/desk-sections.png`, fullPage: false })
  await pd.locator('.td-chips button').first().click().catch(() => {}); await pd.waitForTimeout(2500)
  log('DESK_UI_CHIP', 'sections', await pd.locator('.td-sec').count(), 'cards', await pd.locator('.td-card').count())
  await pd.locator('.td-mode button').nth(1).click().catch(() => {}); await pd.waitForTimeout(2500)
  log('DESK_UI_LIST', 'sections', await pd.locator('.td-sec').count(), 'cards', await pd.locator('.td-card').count())
  await pd.locator('.td-card .td-title').first().click().catch(() => {}); await pd.waitForTimeout(1500)
  log('DESK_UI_OPEN', await pd.locator('.td-card.open').count(), 'errors', JSON.stringify(errs))
  await bd.close()
}
// ✅ fact check, 📈 team report, AI-line switch, install bar
{
  const H = { Authorization: `JWT ${login.token}`, 'Content-Type': 'application/json' }
  const f = async (m, path, data, h = H) => { const r = await fetch(base + path, { method: m, headers: h, body: data ? JSON.stringify(data) : undefined }); const t = await r.text(); let j = null; try { j = JSON.parse(t) } catch {}; return { s: r.status, j, t } }
  const strip = (t) => t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, ' ').replace(/\s+/g, ' ')
  const cats = await f('GET', '/api/categories?limit=1'); const med = await f('GET', '/api/media?limit=1')
  const para = (x) => ({ root: { type: 'root', version: 1, direction: null, format: '', indent: 0, children: [{ type: 'paragraph', version: 1, direction: null, format: '', indent: 0, textFormat: 0, children: [{ type: 'text', version: 1, text: x, format: 0, detail: 0, mode: 'normal', style: '' }] }] } })
  const mk = await f('POST', '/api/articles', { title: 'क्या रायपुर में 10 दिन स्कूल बंद रहेंगे? जानिए सच', slug: 'fact-school-test', excerpt: 'वायरल मैसेज की पड़ताल।', category: cats.j?.docs?.[0]?.id, heroImage: med.j?.docs?.[0]?.id, _status: 'published', aiAssisted: true, factClaim: 'रायपुर में कल से सभी स्कूल 10 दिन बंद रहेंगे', factVerdict: 'false', content: para('शिक्षा विभाग ने ऐसा कोई आदेश जारी नहीं किया है।') })
  log('FACT_CREATE', mk.s, mk.j?.doc?.factVerdict, mk.j?.errors ? JSON.stringify(mk.j.errors).slice(0, 300) : '')
  await new Promise((r) => setTimeout(r, 65000))
  const fc = await fetch(base + '/fact-check?t=' + Date.now()); const fraw = await fc.text(); const ft = strip(fraw); const apath = (fraw.match(/href="([^"]*fact-school-test[^"]*)"/) || [])[1] || '/fact-school-test'; log('FACT_PATH', apath); const fi = ft.indexOf('✅ फ़ैक्ट चेक'); log('FACT_PAGE', fc.status, ft.slice(fi, fi + 420))
  const ar = await fetch(base + apath + '?t=' + Date.now()); const raw = await ar.text(); const at = strip(raw)
  const ai = at.indexOf('दावा'); log('FACT_ARTICLE', ar.status, at.slice(ai, ai + 160), '| ClaimReview:', raw.includes('ClaimReview'), '| AI line:', at.includes('AI की सहायता'))
  log('AI_SWITCH_SAVE', (await f('POST', '/api/globals/site-settings', { hideAiNote: true })).s)
  await new Promise((r) => setTimeout(r, 65000))
  log('AI_LINE_AFTER_SWITCH', strip(await (await fetch(base + apath + '?u=' + Date.now())).text()).includes('AI की सहायता'))
  await f('POST', '/api/globals/site-settings', { hideAiNote: false })
  const bz = await chromium.launch(); const cz = await bz.newContext({ viewport: { width: 1280, height: 900 } })
  await cz.addCookies([{ name: 'payload-token', value: login.token, url: base }])
  const pz = await cz.newPage(); await pz.goto(base + '/admin', { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {})
  log('TEAM_REPORT', (await pz.locator('#report').innerText().catch((e) => 'ERR ' + e)).replace(/\s+/g, ' ').slice(0, 400))
  await pz.locator('#report').screenshot({ path: `${out}/report.png` }).catch(() => {})
  const cm = await bz.newContext({ viewport: { width: 390, height: 800 } }); const pm = await cm.newPage()
  await pm.goto(base + apath, { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {}); await pm.screenshot({ path: `${out}/fact-article.png` })
  await pm.goto(base + '/fact-check', { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {}); await pm.screenshot({ path: `${out}/fact-page.png` })
  await bz.close()
}
// 🔤 Hindi seat names, 📩 newsletter, Groq / OpenRouter settings
{
  const H = { Authorization: `JWT ${login.token}`, 'Content-Type': 'application/json' }
  const f = async (m, path, data, h = H) => { const r = await fetch(base + path, { method: m, headers: h, body: data ? JSON.stringify(data) : undefined }); const t = await r.text(); let j = null; try { j = JSON.parse(t) } catch {}; return { s: r.status, j, t } }
  const sb = await f('GET', '/api/scoreboards?limit=5&where[kind][equals]=election'); const bid = sb.j?.docs?.[0]?.id
  log('HINDI_NAMES', bid, JSON.stringify((await f('POST', `/api/scoreboards/${bid}/hindi-names`)).j), 'anon:', (await f('POST', `/api/scoreboards/${bid}/hindi-names`, null, {})).s)
  const st = await f('GET', `/api/scoreboards/${bid}/seats`); log('HINDI_SEATS', JSON.stringify((st.j?.seats || []).slice(0, 2).map((x) => [x.name, x.nameHi, x.lead, x.leadHi, x.trailHi])))
  log('HINDI_CLEAR', JSON.stringify((await f('POST', `/api/scoreboards/${bid}/hindi-clear`)).j), JSON.stringify(((await f('GET', `/api/scoreboards/${bid}/seats`)).j?.seats || []).slice(0, 1).map((x) => [x.name, x.nameHi])))
  const pv = await f('GET', '/api/subscribers/newsletter-preview'); log('NL_PREVIEW', pv.s, pv.t.replace(/<style[\s\S]*?<\/style>|<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 420), '| unsub link:', pv.t.includes('/unsubscribe?t='))
  log('NL_PREVIEW_ANON', (await f('GET', '/api/subscribers/newsletter-preview', null, {})).s)
  log('NL_TEST', JSON.stringify((await f('POST', '/api/subscribers/newsletter-test')).j))
  log('NL_STATUS', JSON.stringify((await f('GET', '/api/subscribers/newsletter-status')).j))
  log('NL_SETTINGS', (await f('POST', '/api/globals/site-settings', { newsletterEnabled: true, newsletterDay: 'daily', newsletterTime: '00:05' })).s, 'bad time:', (await f('POST', '/api/globals/site-settings', { newsletterTime: '8 baje' })).s)
  const ad = await f('POST', '/api/globals/ai-desk', { provider: 'groq', groqModel: 'llama-3.3-70b-versatile', openrouterModel: 'some/model:free' })
  log('AI_PROVIDER_SAVE', ad.s, ad.j?.result?.provider, ad.j?.result?.groqModel, ad.j?.result?.openrouterModel)
  const us = await f('GET', '/api/news-stories/usage'); log('AI_USAGE_KEYS', us.s, JSON.stringify(us.j?.keys), us.j?.provider, us.j?.model)
  await f('POST', '/api/globals/ai-desk', { provider: 'gemini' }); await f('POST', '/api/globals/site-settings', { newsletterEnabled: false })
}
// 🇮🇳 India reader
{
  const H = { Authorization: `JWT ${login.token}`, 'Content-Type': 'application/json' }
  const f = async (m, path, data, h = H) => { const r = await fetch(base + path, { method: m, headers: h, body: data ? JSON.stringify(data) : undefined }); const t = await r.text(); let j = null; try { j = JSON.parse(t) } catch {}; return { s: r.status, j, t } }
  log('READER_PING', JSON.stringify((await f('GET', '/api/news-stories/reader-ping')).j), 'anon:', (await f('GET', '/api/news-stories/reader-ping', null, {})).s)
  const mk = await f('POST', '/api/news-sources', { name: 'CEO UK via reader', kind: 'govt', region: 'national', rights: 'open', url: 'https://ceo.uk.gov.in/', feedType: 'page', linkPattern: 'pdf|press|notice', lang: 'en', active: true })
  log('READER_SOURCE', mk.s, mk.j?.errors ? JSON.stringify(mk.j.errors).slice(0, 200) : '', JSON.stringify((await f('POST', `/api/news-stories/sources/${mk.j?.doc?.id}/test`)).j).slice(0, 400))
  const fs = await import('node:fs'); log('READER_LOG', fs.existsSync('reader.log') ? fs.readFileSync('reader.log', 'utf8').slice(0, 600).replace(/\n/g, ' | ') : 'no reader.log')
}
// 📄 PDF releases
{
  const H = { Authorization: `JWT ${login.token}`, 'Content-Type': 'application/json' }
  const f = async (m, path, data, h = H) => { const r = await fetch(base + path, { method: m, headers: h, body: data ? JSON.stringify(data) : undefined }); const t = await r.text(); let j = null; try { j = JSON.parse(t) } catch {}; return { s: r.status, j, t } }
  const st = (await f('GET', '/api/news-stories/desk?view=all&hours=720')).j?.stories || []
  const sid = st[0]?.id
  const a = await f('POST', `/api/news-stories/${sid}/add-link`, { url: 'https://www.sebi.gov.in/sebi_data/attachdocs/nov-2026/1794719436066.pdf' })
  log('PDF_DIRECT', sid, a.s, JSON.stringify(a.j).slice(0, 300))
  const b = await f('POST', `/api/news-stories/${sid}/add-link`, { url: 'https://www.sebi.gov.in/media-and-notifications/press-releases/nov-2026/inauguration-of-sebi-s-pavilion-at-the-iitf-2026-by-chairman-sebi_105775.html' })
  log('PDF_IN_PAGE', b.s, JSON.stringify(b.j).slice(0, 300))
  const it = (await f('GET', '/api/news-items?limit=2&sort=-id&depth=0')).j?.docs || []
  for (const x of it) log('PDF_ITEM', x.title?.slice(0, 80), '|', String(x.body || '').slice(0, 120))
}
// 📱 admin on a phone
{
  const bz = await chromium.launch(); const cz = await bz.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })
  await cz.addCookies([{ name: 'payload-token', value: login.token, url: base }])
  const pz = await cz.newPage()
  for (const [n, u] of [['desk', '/admin/news-desk'], ['dash', '/admin']]) {
    await pz.goto(base + u, { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {})
    await pz.waitForTimeout(2500)
    const w = await pz.evaluate(() => { const wide = [...document.querySelectorAll('.td *, .tt-dash *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 2 && !e.closest('.td-tabs,.td-views,.td-chips,.td-srctable,.tt-table')).slice(0, 5).map((e) => e.className + ':' + Math.round(e.getBoundingClientRect().right)); return { sw: document.documentElement.scrollWidth, iw: innerWidth, td: Math.round(document.querySelector('.td, .tt-dash')?.getBoundingClientRect().width || 0), wide } })
    log('MOBILE_' + n.toUpperCase(), JSON.stringify(w))
    await pz.screenshot({ path: `${out}/m-${n}.png` })
    if (n === 'desk') { await pz.locator('.td-title').first().click().catch(() => {}); await pz.waitForTimeout(1500); await pz.screenshot({ path: `${out}/m-desk-open.png`, fullPage: true }); await pz.locator('.td-tabs button').nth(1).click().catch(() => {}); await pz.waitForTimeout(2500); await pz.screenshot({ path: `${out}/m-desk-src.png` }) }
  }
  await bz.close()
}
// 🧭 admin menu
{
  const bz = await chromium.launch(); const cz = await bz.newContext({ viewport: { width: 1366, height: 1500 } })
  await cz.addCookies([{ name: 'payload-token', value: login.token, url: base }])
  const pz = await cz.newPage(); const errs = []; pz.on('pageerror', (e) => errs.push(String(e).slice(0, 120)))
  await pz.goto(base + '/admin', { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {}); await pz.waitForTimeout(2000)
  log('NAV', (await pz.locator('nav').first().innerText().catch((e) => 'ERR ' + e)).replace(/\n+/g, ' | ').slice(0, 1400))
  await pz.screenshot({ path: `${out}/nav.png` })
  for (const u of ['/admin/collections/articles', '/admin/collections/notices', '/admin/collections/scoreboards', '/admin/globals/daily-rates', '/admin/globals/social-relay', '/admin/globals/site-settings', '/admin/globals/ai-desk', '/admin/collections/comments', '/admin/collections/subscribers', '/admin/collections/news-sources', '/admin/collections/users', '/admin/collections/pages', '/admin/collections/ads', '/admin/collections/media', '/admin/collections/polls', '/admin/collections/reader-tips', '/admin/collections/grievances', '/admin/collections/sliders', '/admin/globals/push-settings', '/admin/collections/news-stories']) {
    const r = await pz.goto(base + u, { waitUntil: 'domcontentloaded', timeout: 120000 }).catch((e) => null); await pz.waitForTimeout(1200)
    const t = (await pz.locator('h1').first().innerText().catch(() => '')).slice(0, 50); const bad = await pz.locator('text=/Not Found|Something went wrong|Application error|Unauthorized/i').count()
    log('ADMIN_PAGE', u, r?.status(), '|', t, bad ? '| ⚠ ERROR TEXT' : '')
  }
  log('ADMIN_JS_ERRORS', errs.length, errs.slice(0, 4).join(' || '))
  await bz.close()
}
// ⚡ page cache (edge + R2) and 🎞️ reels on a phone
{
  const g = async (p, h = {}) => { const t0 = Date.now(); const r = await fetch(base + p, { headers: h }); const t = await r.text(); return `${r.status} ${Date.now() - t0}ms cache=${r.headers.get('x-tt-cache')} len=${t.length} title=${(t.match(/<title>([^<]*)/) || [])[1]?.slice(0, 40)}` }
  log('PC_1', await g('/latest')); await new Promise((r) => setTimeout(r, 2500))
  log('PC_2', await g('/latest'))
  log('PC_R2', await g('/latest', { 'x-tt-skip-edge': '1' }))
  log('PC_QUERY', await g('/latest?page=2', { 'x-tt-skip-edge': '1' }))
  log('PC_WARM_BAD', (await fetch(base + '/', { headers: { 'x-tt-warm': 'wrong' } })).status)
  log('PC_ADMIN', await g('/admin/login'))
  { const H = { Authorization: `JWT ${login.token}`, 'Content-Type': 'application/json' }; const med = await (await fetch(base + '/api/media?limit=1', { headers: H })).json()
    for (const n of [1, 2]) { const r = await fetch(base + '/api/reels', { method: 'POST', headers: H, body: JSON.stringify({ title: 'मां को अंतिम विदाई देते छलक पड़े योगी आदित्यनाथ के आंसू — परीक्षण रील ' + n, caption: 'उत्तर प्रदेश के मुख्यमंत्री योगी आदित्यनाथ अपनी मां सावित्री देवी को अंतिम विदाई देते समय भावुक हो गए। हरिद्वार के चंडी घाट पर अंतिम संस्कार के दौरान उनकी आंखें नम हो गईं। मां की अर्थी को कंधा देते हुए वे कई बार रुके।', source: 'youtube', youtubeUrl: 'https://www.youtube.com/shorts/aqz-KE-bpKQ', poster: med.docs?.[0]?.id, _status: 'published' }) }); if (n === 1) log('REEL_CREATE', r.status, (await r.text()).slice(0, 200)) }
    await new Promise((r) => setTimeout(r, 62000)) }
  const bz = await chromium.launch(); const cz = await bz.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const pz = await cz.newPage(); await pz.goto(base + '/reels', { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {}); await pz.waitForTimeout(2500)
  log('REELS_FIT', JSON.stringify(await pz.evaluate(() => { const f = document.querySelector('.reels-feed'); const b = document.querySelector('.bottom-nav'); const i = document.querySelector('.reel-info'); const fr = f?.getBoundingClientRect(); const br = b?.getBoundingClientRect(); const ir = i?.getBoundingClientRect(); return { reels: document.querySelectorAll('.reel').length, feedTop: Math.round(fr?.top || 0), feedBottom: Math.round(fr?.bottom || 0), barTop: Math.round(br?.top || 0), infoBottom: Math.round(ir?.bottom || 0), vh: innerHeight, ticker: getComputedStyle(document.querySelector('.ticker') || document.body).display, onReels: document.body.classList.contains('on-reels') } })))
  await pz.screenshot({ path: `${out}/m-reels.png` })
  await pz.locator('.reel-info h2').first().click().catch(() => {}); await pz.waitForTimeout(600); await pz.screenshot({ path: `${out}/m-reels-open.png` })
  await bz.close()
}
// 👥 reporter WhatsApp on assign
{
  const H = { Authorization: `JWT ${login.token}`, 'Content-Type': 'application/json' }
  const f = async (m, path, data, h = H) => { const r = await fetch(base + path, { method: m, headers: h, body: data ? JSON.stringify(data) : undefined }); const t = await r.text(); let j = null; try { j = JSON.parse(t) } catch {}; return { s: r.status, j, t } }
  const st = (await f('GET', '/api/news-stories/desk?view=all&hours=720')).j?.stories || []; const sid = st.find((x) => !x.assignedTo)?.id || st[0]?.id
  const me = (await f('GET', '/api/users/me')).j?.user
  log('WA_OFF', JSON.stringify((await f('POST', `/api/news-stories/${sid}/assign`, { userId: me.id })).j))
  await f('POST', `/api/news-stories/${sid}/assign`, { userId: null })
  const sv = await f('POST', '/api/globals/social-relay', { staffNotify: true, staffRelayUrl: 'https://mock.invalid', staffSession: '930000', staffSecretName: 'TG_TEST_TOKEN' }); log('WA_SETTINGS', sv.s, sv.j?.result?.staffSession, 'bad secret name:', (await f('POST', '/api/globals/social-relay', { staffSecretName: 'abc 123' })).s)
  log('WA_NO_PHONE', JSON.stringify((await f('POST', `/api/news-stories/${sid}/assign`, { userId: me.id })).j))
  await f('POST', `/api/news-stories/${sid}/assign`, { userId: null })
  log('WA_PHONE_SAVE', (await f('PATCH', `/api/users/${me.id}`, { phone: '98261 23456' })).s)
  log('WA_SENT', JSON.stringify((await f('POST', `/api/news-stories/${sid}/assign`, { userId: me.id })).j))
  log('WA_SAME_AGAIN (no second message)', JSON.stringify((await f('POST', `/api/news-stories/${sid}/assign`, { userId: me.id })).j))
  log('WA_TEST', JSON.stringify((await f('POST', '/api/globals/social-relay/staff-test')).j), 'anon:', (await f('POST', '/api/globals/social-relay/staff-test', null, {})).s)
  await f('POST', '/api/globals/social-relay', { staffNotify: false }); await f('POST', `/api/news-stories/${sid}/assign`, { userId: null })
}
log('DONE')
