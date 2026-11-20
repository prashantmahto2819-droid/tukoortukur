import type { ServerProps } from 'payload'
import { PLACEMENTS, sizeList, type Placement, type PlacementKey } from '@/lib/adSizes'

/**
 * Admin home: live numbers, quick buttons, review queue, own drafts, trending, ads and a setup
 * checklist. Server component — data is read fresh on every visit (no extra JS in the browser).
 */

type Any = Record<string, any>

const ROLE_LABEL: Record<string, string> = {
  admin: 'Admin',
  editor: 'Editor',
  author: 'Reporter',
  columnist: 'Columnist',
  contributor: 'Contributor',
}

const istDayStart = () => {
  const off = 5.5 * 3600 * 1000
  const d = new Date(Date.now() + off)
  d.setUTCHours(0, 0, 0, 0)
  return new Date(d.getTime() - off).toISOString()
}

const ago = (iso?: string) => {
  if (!iso) return ''
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 1) return 'abhi'
  if (m < 60) return `${m} min pehle`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} ghante pehle`
  return `${Math.round(h / 24)} din pehle`
}

const n = (v: number) => new Intl.NumberFormat('en-IN').format(v || 0)
const titleOf = (d: Any) => (typeof d?.title === 'string' && d.title.trim()) || '(bina headline)'
const nameOf = (u: any) => (u && typeof u === 'object' ? u.name : '') || ''

const safe = async <T,>(p: Promise<T>, fallback: T): Promise<T> => {
  try {
    return await p
  } catch {
    return fallback
  }
}

export async function Dashboard(props: ServerProps) {
  const { payload, user, searchParams } = props as ServerProps & { searchParams?: Any }
  if (!payload || !user) return null
  const u = user as Any
  const role: string = u.role || 'author'
  const isMgr = role === 'admin' || role === 'editor'
  const isAdmin = role === 'admin'
  const reviewer = role === 'columnist' || role === 'contributor'
  const mine = { author: { equals: u.id } }
  const today = istDayStart()
  const since48 = new Date(Date.now() - 48 * 3600 * 1000).toISOString()
  const count = (collection: any, where: Any) =>
    safe(payload.count({ collection, where, overrideAccess: true }).then((r) => r.totalDocs), 0)

  const [
    publishedToday,
    totalPublished,
    drafts,
    inReview,
    grievancesOpen,
    staffPending,
    reviewQueue,
    myDrafts,
    trending,
    ads,
    settings,
    catCount,
    pages,
    columnsCount,
    pushSubs,
    staffSubs,
    subscribers,
    lastPush,
  ] = await Promise.all([
    count('articles', { and: [{ _status: { equals: 'published' } }, { publishedAt: { greater_than_equal: today } }] }),
    count('articles', { _status: { equals: 'published' } }),
    count('articles', isMgr ? { _status: { equals: 'draft' } } : { and: [{ _status: { equals: 'draft' } }, mine] }),
    count('articles', isMgr ? { reviewStatus: { equals: 'submitted' } } : { and: [{ reviewStatus: { equals: 'submitted' } }, mine] }),
    isMgr ? count('grievances', { status: { in: ['new', 'acknowledged'] } }) : Promise.resolve(0),
    isAdmin ? count('users', { status: { equals: 'pending' } }) : Promise.resolve(0),
    isMgr
      ? safe(
          payload
            .find({
              collection: 'articles',
              where: { reviewStatus: { equals: 'submitted' } },
              draft: true,
              limit: 8,
              sort: '-updatedAt',
              depth: 1,
              overrideAccess: true,
              select: { title: true, author: true, updatedAt: true, articleType: true },
            })
            .then((r) => r.docs as Any[]),
          [] as Any[],
        )
      : Promise.resolve([] as Any[]),
    safe(
      payload
        .find({
          collection: 'articles',
          where: { and: [{ _status: { equals: 'draft' } }, mine] },
          draft: true,
          limit: 6,
          sort: '-updatedAt',
          depth: 0,
          overrideAccess: true,
          select: { title: true, updatedAt: true, reviewStatus: true, reviewNote: true },
        })
        .then((r) => r.docs as Any[]),
      [] as Any[],
    ),
    safe(
      payload
        .find({
          collection: 'articles',
          where: { and: [{ _status: { equals: 'published' } }, { publishedAt: { greater_than: since48 } }] },
          limit: 5,
          sort: '-views',
          depth: 0,
          overrideAccess: true,
          select: { title: true, views: true, publishedAt: true },
        })
        .then((r) => r.docs as Any[]),
      [] as Any[],
    ),
    isMgr
      ? safe(
          payload
            .find({
              collection: 'ads',
              limit: 12,
              sort: '-updatedAt',
              depth: 0,
              overrideAccess: true,
              select: { name: true, placements: true, impressions: true, clicks: true, active: true, endDate: true },
            })
            .then((r) => r.docs as Any[]),
          [] as Any[],
        )
      : Promise.resolve([] as Any[]),
    isAdmin ? safe(payload.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: true }) as Promise<Any>, {} as Any) : Promise.resolve({} as Any),
    isMgr ? count('categories', {}) : Promise.resolve(0),
    isAdmin
      ? safe(
          payload
            .find({ collection: 'pages', limit: 50, depth: 0, overrideAccess: true, select: { slug: true, updatedAt: true, createdAt: true } })
            .then((r) => r.docs as Any[]),
          [] as Any[],
        )
      : Promise.resolve([] as Any[]),
    count('columns', {}),
    isMgr ? count('push-subscriptions', {}) : Promise.resolve(0),
    isMgr ? count('push-subscriptions', { user: { exists: true } }) : Promise.resolve(0),
    isMgr ? count('subscribers', { status: { equals: 'active' } }) : Promise.resolve(0),
    isMgr
      ? safe(
          payload
            .find({ collection: 'push-jobs', where: { audience: { equals: 'all' } }, sort: '-createdAt', limit: 1, depth: 0, overrideAccess: true })
            .then((r) => (r.docs[0] as Any) || null),
          null as Any | null,
        )
      : Promise.resolve(null as Any | null),
  ])

  const deskOn = isMgr || role === 'author'
  const openDesk = { status: { in: ['new', 'assigned', 'drafted'] } }
  const since24 = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
  const [deskNew, deskBreaking, deskMine, deskTop] = deskOn
    ? await Promise.all([
        count('news-stories', { and: [openDesk, { lastSeenAt: { greater_than: since24 } }] }),
        count('news-stories', { and: [openDesk, { isBreaking: { equals: true } }, { lastSeenAt: { greater_than: since24 } }] }),
        count('news-stories', { and: [{ assignedTo: { equals: u.id } }, openDesk] }),
        isMgr
          ? safe(
              payload
                .find({
                  collection: 'news-stories' as any,
                  where: { and: [openDesk, { lastSeenAt: { greater_than: since24 } }] },
                  sort: '-score',
                  limit: 5,
                  depth: 0,
                  overrideAccess: true,
                  select: { title: true, headline: true, sourceCount: true, officialCount: true, isBreaking: true, lastSeenAt: true } as any,
                })
                .then((r) => r.docs as Any[]),
              [] as Any[],
            )
          : Promise.resolve([] as Any[]),
      ])
    : [0, 0, 0, [] as Any[]]

  const s = settings || {}
  const checklist = isAdmin
    ? [
        { ok: Boolean(s.editorName && s.publisherName), text: 'Editor aur Publisher ka naam (IT Rules 2021)', href: '/admin/globals/site-settings' },
        { ok: Boolean(s.grievance?.name && s.grievance?.email), text: 'Grievance Officer — naam, email (IT Rules 2021)', href: '/admin/globals/site-settings' },
        { ok: Boolean(s.registeredAddress), text: 'Registered address', href: '/admin/globals/site-settings' },
        { ok: Boolean(s.whatsappChannel || s.instagram || s.youtube || s.facebook), text: 'Social links (WhatsApp, Instagram, YouTube…)', href: '/admin/globals/site-settings' },
        { ok: catCount >= 10, text: 'Categories vyavasthit (neeche ka button)', href: '#categories' },
        {
          ok: pages.some((p) => p.slug === 'about' && p.updatedAt !== p.createdAt),
          text: 'About page apne shabdon mein likhein',
          href: '/admin/collections/pages',
        },
        { ok: Boolean(s.adsenseClient), text: 'Google AdSense ID (approval ke baad)', href: '/admin/globals/site-settings' },
      ]
    : []
  const checklistDone = checklist.filter((c) => c.ok).length

  const catResult = typeof searchParams?.categories === 'string' ? String(searchParams.categories).split('-') : null

  const actions: { href: string; label: string; show: boolean; primary?: boolean }[] = [
    { href: '/admin/collections/articles/create', label: reviewer ? '🖋️ Naya lekh likhein' : '📰 Nayi khabar', show: true, primary: true },
    { href: '/admin/collections/media/create', label: '🖼️ Photo upload', show: true },
    { href: '/admin/collections/reels/create', label: '🎬 Reel', show: !reviewer },
    { href: '/admin/collections/web-stories/create', label: '📸 Web Story', show: !reviewer },
    { href: '/admin/collections/live-blogs/create', label: '🔴 Live update', show: !reviewer },
    { href: '/admin/collections/ads/create', label: '📣 Naya Ad', show: isMgr },
    { href: '/admin/collections/users/create', label: '👤 Naya staff', show: isAdmin },
    { href: '/admin/collections/columns/create', label: '🗂️ Naya stambh', show: isMgr },
    { href: '/admin/collections/sliders/create', label: '🎞️ Slider Studio', show: isMgr },
    { href: '/', label: '🌐 Website dekhein', show: true },
  ]

  const stats: { label: string; value: number; href: string; tone?: 'warn' | 'good' }[] = [
    { label: 'Aaj publish', value: publishedToday, href: '/admin/collections/articles?sort=-publishedAt', tone: 'good' },
    { label: isMgr ? 'Draft (sabke)' : 'Mere draft', value: drafts, href: '/admin/collections/articles?where[_status][equals]=draft' },
    {
      label: isMgr ? 'Review ke liye' : 'Mere review mein',
      value: inReview,
      href: '/admin/collections/articles?where[reviewStatus][equals]=submitted',
      tone: inReview ? 'warn' : undefined,
    },
    { label: 'Kul khabrein', value: totalPublished, href: '/admin/collections/articles' },
  ]
  if (isMgr) {
    const commentsPending = await count('comments', { status: { equals: 'pending' } })
    const tipsNew = await count('reader-tips', { status: { equals: 'new' } })
    stats.push({
      label: '📨 Paathakon ki nayi khabrein',
      value: tipsNew,
      href: '/admin/collections/reader-tips?where[status][equals]=new',
      tone: tipsNew ? 'warn' : undefined,
    })
    stats.push({
      label: '💬 Tippani jaanch baaki',
      value: commentsPending,
      href: '/admin/collections/comments?where[status][equals]=pending',
      tone: commentsPending ? 'warn' : undefined,
    })
  }
  if (isMgr)
    stats.push({
      label: 'Khuli shikayatein',
      value: grievancesOpen,
      href: '/admin/collections/grievances?where[status][in]=new,acknowledged',
      tone: grievancesOpen ? 'warn' : undefined,
    })
  if (isAdmin)
    stats.push({
      label: 'Staff verify baaki',
      value: staffPending,
      href: '/admin/collections/users?where[status][equals]=pending',
      tone: staffPending ? 'warn' : undefined,
    })

  // 📈 Team report (managers): who published how much in 7 / 30 days, and how it was read
  const report: { name: string; d7: number; d30: number; views: number; ai: number }[] = []
  if (isMgr) {
    const since30 = new Date(Date.now() - 30 * 86400_000).toISOString()
    const since7 = Date.now() - 7 * 86400_000
    const [arts, staff] = await Promise.all([
      safe(
        payload.find({
          collection: 'articles',
          where: { and: [{ _status: { equals: 'published' } }, { publishedAt: { greater_than: since30 } }] },
          select: { author: true, views: true, publishedAt: true, aiAssisted: true } as any,
          limit: 500,
          depth: 0,
          pagination: false,
          overrideAccess: true,
        }).then((r) => r.docs as Any[]),
        [] as Any[],
      ),
      safe(payload.find({ collection: 'users', limit: 200, depth: 0, pagination: false, overrideAccess: true }).then((r) => r.docs as Any[]), [] as Any[]),
    ])
    const names = new Map(staff.map((x) => [String(x.id), x.name || x.email || `#${x.id}`]))
    const by = new Map<string, { name: string; d7: number; d30: number; views: number; ai: number }>()
    for (const a of arts) {
      const id = a.author && typeof a.author === 'object' ? String(a.author.id) : a.author != null ? String(a.author) : ''
      const row = by.get(id) || { name: id ? names.get(id) || `#${id}` : '(bina lekhak)', d7: 0, d30: 0, views: 0, ai: 0 }
      row.d30++
      if (Date.parse(a.publishedAt) > since7) row.d7++
      row.views += Number(a.views) || 0
      if (a.aiAssisted) row.ai++
      by.set(id, row)
    }
    report.push(...[...by.values()].sort((a, b) => b.d30 - a.d30).slice(0, 25))
  }

  return (
    <div className="tt-dash">
      <div className="tt-hello">
        <div>
          <h1>Namaste, {u.name || 'Team'} 👋</h1>
          <p>
            {ROLE_LABEL[role] || role} · {new Date().toLocaleDateString('hi-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' })}
          </p>
        </div>
      </div>

      <div className="tt-actions">
        {actions
          .filter((a) => a.show)
          .map((a) => (
            <a key={a.href} href={a.href} className={a.primary ? 'tt-btn tt-btn-primary' : 'tt-btn'} target={a.href === '/' ? '_blank' : undefined}>
              {a.label}
            </a>
          ))}
      </div>

      <div className="tt-stats">
        {stats.map((st) => (
          <a key={st.label} href={st.href} className={`tt-stat ${st.tone ? `tt-${st.tone}` : ''}`}>
            <strong>{n(st.value)}</strong>
            <span>{st.label}</span>
          </a>
        ))}
      </div>

      {reviewer && (
        <div className="tt-card tt-tip">
          <h3>Aap kaise likhein</h3>
          <ol>
            <li>"Naya lekh likhein" dabayein — headline, photo aur lekh likhein. Har 2 second mein apne aap save hota hai.</li>
            <li>Sidebar mein "Lekh ka prakar" = Column / Opinion, aur apna stambh chunein.</li>
            <li>Taiyaar hone par Review = "📤 Editor ko bhejein" chunein aur "Save Draft" dabayein.</li>
            <li>Editor jaanchkar publish karenge, ya sudhaar ka note likhenge.</li>
          </ol>
        </div>
      )}

      <div className="tt-grid">
        {deskOn && (
          <section className="tt-card tt-tip">
            <h3>🤖 AI News Desk</h3>
            <p className="tt-muted">
              24 ghante mein <b>{n(deskNew as number)}</b> naye sujhav
              {(deskBreaking as number) > 0 && (
                <>
                  {' '}
                  · <b style={{ color: 'var(--tt-red)' }}>🔴 {n(deskBreaking as number)} sambhavit breaking</b>
                </>
              )}
              {(deskMine as number) > 0 && <> · 👤 aapko saunpe: {n(deskMine as number)}</>}
            </p>
            {(deskTop as Any[]).length > 0 && (
              <ul className="tt-list" style={{ marginTop: 10 }}>
                {(deskTop as Any[]).map((d) => (
                  <li key={d.id}>
                    <a href={`/admin/news-desk?story=${d.id}`}>
                      {d.isBreaking ? '🔴 ' : ''}
                      {d.headline || d.title}
                    </a>
                    <small>
                      {d.sourceCount} srot · {d.officialCount} adhikarik · {ago(d.lastSeenAt)}
                    </small>
                  </li>
                ))}
              </ul>
            )}
            <p style={{ marginTop: 10 }}>
              <a className="tt-btn tt-btn-primary" href="/admin/news-desk">
                AI News Desk kholein →
              </a>
            </p>
          </section>
        )}
        {isMgr && (
          <section className="tt-card">
            <h3>📤 Review ke liye ({reviewQueue.length})</h3>
            {reviewQueue.length ? (
              <ul className="tt-list">
                {reviewQueue.map((d) => (
                  <li key={d.id}>
                    <a href={`/admin/collections/articles/${d.id}`}>{titleOf(d)}</a>
                    <small>
                      {nameOf(d.author)} · {d.articleType === 'column' ? 'Column' : d.articleType === 'opinion' ? 'Opinion' : 'Khabar'} · {ago(d.updatedAt)}
                    </small>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="tt-empty">Koi lekh review mein nahi hai ✅</p>
            )}
          </section>
        )}

        <section className="tt-card">
          <h3>✏️ Mere adhoore draft</h3>
          {myDrafts.length ? (
            <ul className="tt-list">
              {myDrafts.map((d) => (
                <li key={d.id}>
                  <a href={`/admin/collections/articles/${d.id}`}>{titleOf(d)}</a>
                  <small>
                    {ago(d.updatedAt)}
                    {d.reviewStatus === 'submitted' && ' · 📤 Editor ke paas'}
                    {d.reviewStatus === 'changes' && ' · ↩️ Sudhaar chahiye'}
                  </small>
                  {d.reviewStatus === 'changes' && d.reviewNote && <em className="tt-note">“{d.reviewNote}”</em>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="tt-empty">Koi adhoora draft nahi. Jo bhi likhenge, apne aap save hota rahega.</p>
          )}
        </section>

        <section className="tt-card">
          <h3>🔥 48 ghante mein sabse zyada padhi</h3>
          {trending.length ? (
            <ol className="tt-list tt-ol">
              {trending.map((d) => (
                <li key={d.id}>
                  <a href={`/admin/collections/articles/${d.id}`}>{titleOf(d)}</a>
                  <small>
                    👁 {n(d.views)} · {ago(d.publishedAt)}
                  </small>
                </li>
              ))}
            </ol>
          ) : (
            <p className="tt-empty">Khabrein publish hone par yahan dikhengi.</p>
          )}
        </section>

        {isMgr && (
          <section className="tt-card">
            <h3>📣 Apne Ads</h3>
            {ads.length ? (
              <table className="tt-table">
                <thead>
                  <tr>
                    <th>Ad</th>
                    <th>Dikha</th>
                    <th>Click</th>
                    <th>CTR</th>
                  </tr>
                </thead>
                <tbody>
                  {ads.map((a) => {
                    const ended = a.endDate && new Date(a.endDate).getTime() < Date.now()
                    const ctr = a.impressions ? ((a.clicks || 0) / a.impressions) * 100 : 0
                    return (
                      <tr key={a.id}>
                        <td>
                          <a href={`/admin/collections/ads/${a.id}`}>{a.name}</a>
                          <small>{!a.active ? ' · band' : ended ? ' · samay khatam' : ' · chalu'}</small>
                        </td>
                        <td>{n(a.impressions)}</td>
                        <td>{n(a.clicks)}</td>
                        <td>{ctr.toFixed(1)}%</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            ) : (
              <p className="tt-empty">
                Abhi koi ad nahi. <a href="/admin/collections/ads/create">Pehla ad lagayein →</a>
              </p>
            )}
            <details className="tt-sizes">
              <summary>Ad ki jagah aur size (pixel)</summary>
              <table className="tt-table">
                <thead>
                  <tr>
                    <th>Jagah</th>
                    <th>Desktop</th>
                    <th>Mobile</th>
                  </tr>
                </thead>
                <tbody>
                  {(Object.keys(PLACEMENTS) as PlacementKey[]).map((k) => {
                    const p = PLACEMENTS[k] as Placement
                    return (
                      <tr key={k}>
                        <td>
                          {p.label}
                          <small>{p.where}</small>
                        </td>
                        <td>{p.desktop.length ? sizeList(p.desktop) : '—'}</td>
                        <td>{sizeList(p.mobile)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </details>
          </section>
        )}

        {isAdmin && (
          <section className="tt-card">
            <h3>
              ✅ Site setup ({checklistDone}/{checklist.length})
            </h3>
            <ul className="tt-check">
              {checklist.map((c) => (
                <li key={c.text} className={c.ok ? 'ok' : ''}>
                  <span aria-hidden="true">{c.ok ? '✔' : '○'}</span>
                  {c.ok ? c.text : <a href={c.href}>{c.text}</a>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {isMgr && (
          <section className="tt-card" id="audience">
            <h3>📣 Pathak (Audience)</h3>
            <ul className="tt-list">
              <li>
                <a href="/admin/collections/push-subscriptions">🔔 Push notification chalu: {n(pushSubs)}</a>
                <small>Staff devices (alerts): {n(staffSubs)} — site par login karke 🔔 dabane se staff alert milte hain</small>
              </li>
              <li>
                <a href="/admin/collections/subscribers">📩 Email / WhatsApp subscribers: {n(subscribers)}</a>
                <small>
                  {isAdmin ? <a href="/api/subscribers/export">CSV download</a> : 'CSV: sirf Admin'} — WhatsApp broadcast / email ke liye
                </small>
              </li>
              {lastPush && (
                <li>
                  <a href={`/admin/collections/push-jobs/${lastPush.id}`}>Aakhri notification: {titleOf(lastPush)}</a>
                  <small>
                    {lastPush.status === 'done' ? '✅' : '📤'} {n(lastPush.sent)} tak pahuncha · {ago(lastPush.createdAt)}
                  </small>
                </li>
              )}
            </ul>
            {typeof searchParams?.push === 'string' && <p className="tt-ok">✔ Test notification bheja — apne phone/browser par dekhein.</p>}
            <form method="post" action="/api/push-subscriptions/test" style={{ marginTop: 10 }}>
              <button type="submit" className="tt-btn">
                🔔 Test notification (staff devices)
              </button>{' '}
              <a className="tt-btn" href="/admin/globals/push-settings">
                Push & Alerts settings
              </a>
            </form>
          </section>
        )}

        {isMgr && (
          <section className="tt-card" id="report">
            <h3>📈 Team report (pichhle 30 din)</h3>
            {report.length ? (
              <table className="tt-table">
                <thead>
                  <tr>
                    <th>Lekhak</th>
                    <th>7 din</th>
                    <th>30 din</th>
                    <th>Views</th>
                    <th>Prati khabar</th>
                    <th>🤖 AI se</th>
                  </tr>
                </thead>
                <tbody>
                  {report.map((r) => (
                    <tr key={r.name}>
                      <td>{r.name}</td>
                      <td>{n(r.d7)}</td>
                      <td>{n(r.d30)}</td>
                      <td>{n(r.views)}</td>
                      <td>{n(Math.round(r.views / Math.max(1, r.d30)))}</td>
                      <td>{n(r.ai)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="tt-muted">Pichhle 30 din mein koi khabar publish nahi hui.</p>
            )}
            <p className="tt-muted" style={{ marginTop: 8 }}>
              Views = in khabron ke ab tak ke kul views. Ginti prakashan ki taarikh se hai.
            </p>
          </section>
        )}

        {isMgr && (
          <section className="tt-card" id="categories">
            <h3>🗂️ Categories ({catCount})</h3>
            <p className="tt-muted">
              Ek click mein standard list: देश, राज्य (बिहार, यूपी, झारखंड…), राजनीति, विदेश, क्राइम, खेल, मनोरंजन, बिज़नेस, टेक,
              हेल्थ, नौकरी-शिक्षा, वायरल, विचार… — menu ka kram aur sub-category bhi set ho jaayengi. Aapke badle hue naam nahi
              chhede jaate.
            </p>
            {catResult && (
              <p className="tt-ok">
                ✔ {catResult[0]} nayi bani, {catResult[1]} vyavasthit hui.
              </p>
            )}
            <form method="post" action="/api/categories/setup-defaults">
              <button type="submit" className="tt-btn tt-btn-primary">
                Categories vyavasthit karein
              </button>{' '}
              <a className="tt-btn" href="/admin/collections/categories">
                Sab categories
              </a>
            </form>
            <p className="tt-muted" style={{ marginTop: 10 }}>
              Stambh (columns): {columnsCount} · <a href="/admin/collections/columns">Columns dekhein</a>
            </p>
          </section>
        )}
      </div>
    </div>
  )
}
