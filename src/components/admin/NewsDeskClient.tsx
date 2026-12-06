'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

/**
 * AI News Desk (browser part). Talks only to /api/news-stories/* endpoints.
 * Tabs: Suggestions · Sources · Cost · How it works.
 */
type Any = Record<string, any>

const API = '/api/news-stories'
async function api(path: string, opts: RequestInit & { body?: any } = {}) {
  const init: RequestInit = { credentials: 'include', ...opts }
  if (opts.body && typeof opts.body !== 'string' && !(opts.body instanceof FormData)) {
    init.body = JSON.stringify(opts.body)
    init.headers = { 'content-type': 'application/json', ...(opts.headers || {}) }
  }
  const r = await fetch(path.startsWith('/api/') ? path : API + path, init)
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j?.error || j?.errors?.[0]?.message || `HTTP ${r.status}`)
  return j
}

const ago = (iso?: string) => {
  if (!iso) return ''
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000)
  if (m < 1) return 'अभी'
  if (m < 60) return `${m} मिनट पहले`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} घंटे पहले`
  return `${Math.round(h / 24)} दिन पहले`
}
const inr = (usd: number, rate: number) => {
  const v = (usd || 0) * (rate || 88)
  return `₹${v < 10 ? v.toFixed(2) : Math.round(v).toLocaleString('en-IN')}`
}
const REGION: Record<string, string> = { cg: '📍 छत्तीसगढ़', national: '🇮🇳 देश', world: '🌍 दुनिया', sports: '🏏 खेल' }
const RIGHTS: Record<string, [string, string]> = {
  open: ['आधिकारिक', 'ok'],
  press: ['प्रेस रिलीज़', 'ok'],
  licensed: ['लाइसेंस', 'ok'],
  signal: ['अखबार टिप', 'warn'],
}
const VIEW_LIST: [string, string, string?][] = [
  ['inbox', 'सभी नए', 'inbox'],
  ['breaking', '🔴 ब्रेकिंग', 'breaking'],
  ['cg', '📍 छत्तीसगढ़', 'cg'],
  ['national', '🇮🇳 देश'],
  ['world', '🌍 दुनिया'],
  ['sports', '🏏 खेल'],
  ['trending', '🔥 ट्रेंड से मेल', 'trending'],
  ['election', '🗳️ चुनाव'],
  ['official', '✅ सिर्फ़ आधिकारिक'],
  ['drafted', '✍️ ड्राफ्ट तैयार', 'drafted'],
  ['mine', '👤 मुझे सौंपे', 'mine'],
  ['approved', '✔ मंज़ूर'],
  ['rejected', '✖ अस्वीकार'],
  ['tips', '📰 सभी अखबार-टिप', 'tips'],
]
const REJECT: [string, string][] = [
  ['duplicate', 'पहले छप चुकी'],
  ['minor', 'कम महत्व'],
  ['unverified', 'अपुष्ट'],
  ['risky', 'जोखिम'],
  ['offbeat', 'हमारे क्षेत्र की नहीं'],
  ['other', 'अन्य'],
]

function copy(text: string, done?: () => void) {
  navigator.clipboard?.writeText(text).then(done, () => {
    const ta = document.createElement('textarea')
    ta.value = text
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    ta.remove()
    done?.()
  })
}

function Counter({ v, max }: { v?: string; max: number }) {
  const n = (v || '').length
  return <small className={`td-count ${n > max ? 'bad' : n > max * 0.85 ? 'ok' : ''}`}>{n}/{max}</small>
}

// ===================================================================================== root
export function NewsDeskClient({ role, initialStory, initialTab }: { role: string; initialStory?: string; initialTab?: string }) {
  const mgr = role === 'admin' || role === 'editor'
  const [tab, setTab] = useState<string>(initialTab && ['cards', 'sources', 'cost', 'help'].includes(initialTab) ? initialTab : 'cards')
  const [data, setData] = useState<Any | null>(null)
  const [view, setView] = useState(initialStory ? 'one' : 'inbox')
  const [q, setQ] = useState('')
  const [hours, setHours] = useState(48)
  const [place, setPlace] = useState('')
  const [cat, setCat] = useState('')
  const [sort, setSort] = useState('priority')
  // 'sections' = the best few of every category on one screen; 'list' = one long list
  const [mode, setModeState] = useState<'sections' | 'list'>('sections')
  useEffect(() => {
    try {
      if (localStorage.getItem('tt-desk-mode') === 'list') setModeState('list')
    } catch {
      /* ignore */
    }
  }, [])
  const setMode = (m: 'sections' | 'list') => {
    setModeState(m)
    setPage(1)
    try {
      localStorage.setItem('tt-desk-mode', m)
    } catch {
      /* ignore */
    }
  }
  const [page, setPage] = useState(1)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null)
  const [openId, setOpenId] = useState<string | null>(initialStory || null)
  const story = useRef(initialStory)

  const flash = useCallback((t: string, bad = false) => {
    setMsg({ t, bad })
    window.setTimeout(() => setMsg((m) => (m?.t === t ? null : m)), bad ? 9000 : 4000)
  }, [])

  const load = useCallback(async () => {
    const p = new URLSearchParams({ view: view === 'one' ? 'inbox' : view, hours: String(hours), page: String(page) })
    if (q.trim()) p.set('q', q.trim())
    if (place) p.set('place', place)
    if (cat) p.set('category', cat)
    if (sort !== 'priority') p.set('sort', sort)
    if (mode === 'sections' && !cat && view !== 'one' && view !== 'tips') p.set('group', '1')
    if (view === 'one' && story.current) p.set('story', story.current)
    try {
      setData(await api(`/desk?${p}`))
    } catch (e: any) {
      flash(e.message, true)
    }
  }, [view, hours, page, q, place, cat, sort, mode, flash])

  useEffect(() => {
    load()
  }, [load])
  useEffect(() => {
    const t = window.setInterval(() => document.visibilityState === 'visible' && !openId && load(), 90_000)
    return () => window.clearInterval(t)
  }, [load, openId])

  const refresh = async () => {
    setBusy('refresh')
    try {
      let total = { sources: 0, newItems: 0, newStories: 0, errors: [] as string[] }
      for (let i = 0; i < 6; i++) {
        const r = await api('/run', { method: 'POST' })
        total = { sources: total.sources + r.sources, newItems: total.newItems + r.newItems, newStories: total.newStories + r.newStories, errors: [...total.errors, ...(r.errors || [])] }
        if (!r.remaining) break
      }
      flash(`${total.sources} स्रोत पढ़े · ${total.newItems} नई हेडलाइन · ${total.newStories} नए सुझाव${total.errors.length ? ` · ${total.errors.length} स्रोत में दिक्कत (स्रोत टैब देखें)` : ''}`)
      await load()
    } catch (e: any) {
      flash(e.message, true)
    }
    setBusy('')
  }

  const s = data?.settings
  return (
    <div className="td">
      <header className="td-head">
        <div>
          <h1>🤖 AI News Desk</h1>
          <p className="td-sub">
            {s ? (
              <>
                {!s.enabled && <b className="td-bad">⏸ बंद है (सेटिंग) · </b>}
                AI: <b>{s.keys?.mock ? 'टेस्ट मोड' : s.provider === 'gemini' ? 'Gemini' : s.provider === 'openai' ? 'OpenAI' : s.provider === 'groq' ? 'Groq' : s.provider === 'openrouter' ? 'OpenRouter' : 'Workers AI'}</b> · {s.model}
                {s.provider === 'gemini' && !s.keys?.gemini && <span className="td-warn"> · GEMINI_API_KEY नहीं{s.fallback ? ' — Workers AI से लिखेगा' : ''}</span>}
                {s.provider === 'openai' && !s.keys?.openai && <span className="td-warn"> · OPENAI_API_KEY नहीं{s.fallback ? ' — Workers AI से लिखेगा' : ''}</span>}
                {s.provider === 'groq' && !s.keys?.groq && <span className="td-warn"> · GROQ_API_KEY नहीं{s.fallback ? ' — Workers AI से लिखेगा' : ''}</span>}
                {s.provider === 'openrouter' && !s.keys?.openrouter && <span className="td-warn"> · OPENROUTER_API_KEY नहीं{s.fallback ? ' — Workers AI से लिखेगा' : ''}</span>}
                {' · '}आज ड्राफ्ट {s.todayDrafts}/{s.dailyLimit} · इस महीने {inr(s.monthUsd, s.usdInr)} / {inr(s.monthBudget, s.usdInr)}
              </>
            ) : (
              'लोड हो रहा है…'
            )}
          </p>
        </div>
        <div className="td-head-btns">
          {mgr && (
            <button className="tt-btn tt-btn-primary" onClick={refresh} disabled={!!busy}>
              {busy === 'refresh' ? '⏳ पढ़ रहे हैं…' : '🔄 अभी ताज़ा करें'}
            </button>
          )}
          {role === 'admin' && (
            <a className="tt-btn" href="/admin/globals/ai-desk">
              ⚙️ सेटिंग
            </a>
          )}
        </div>
      </header>

      <nav className="td-tabs">
        {[
          ['cards', '🧠 सुझाव'],
          ...(mgr ? [['sources', '🗂️ स्रोत'], ['cost', '💰 खर्च']] : []),
          ['help', '❓ कैसे काम करता है'],
        ].map(([k, l]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {l}
          </button>
        ))}
      </nav>

      {msg && <div className={`td-msg ${msg.bad ? 'bad' : ''}`}>{msg.t}</div>}

      {tab === 'cards' && (
        <Cards
          data={data}
          mgr={mgr}
          role={role}
          view={view}
          setView={(v) => {
            story.current = undefined
            setView(v)
            setPage(1)
            setOpenId(null)
          }}
          q={q}
          setQ={setQ}
          hours={hours}
          setHours={setHours}
          place={place}
          setPlace={setPlace}
          cat={cat}
          setCat={setCat}
          sort={sort}
          setSort={(v) => (setPage(1), setSort(v))}
          mode={mode}
          setMode={setMode}
          page={page}
          setPage={setPage}
          openId={openId}
          setOpenId={setOpenId}
          reload={load}
          flash={flash}
          goSources={() => setTab('sources')}
        />
      )}
      {tab === 'sources' && mgr && <Sources role={role} flash={flash} />}
      {tab === 'cost' && mgr && <Cost flash={flash} />}
      {tab === 'help' && <Help />}
    </div>
  )
}

// ===================================================================================== cards
function Cards(p: {
  data: Any | null
  mgr: boolean
  role: string
  view: string
  setView: (v: string) => void
  q: string
  setQ: (v: string) => void
  hours: number
  setHours: (n: number) => void
  place: string
  setPlace: (v: string) => void
  cat: string
  setCat: (v: string) => void
  sort: string
  setSort: (v: string) => void
  mode: 'sections' | 'list'
  setMode: (m: 'sections' | 'list') => void
  page: number
  setPage: (n: number) => void
  openId: string | null
  setOpenId: (id: string | null) => void
  reload: () => Promise<void>
  flash: (t: string, bad?: boolean) => void
  goSources: () => void
}) {
  const { data } = p
  const [text, setText] = useState(p.q)
  useEffect(() => {
    const t = window.setTimeout(() => text !== p.q && (p.setPage(1), p.setQ(text)), 450)
    return () => window.clearTimeout(t)
  }, [text]) // eslint-disable-line react-hooks/exhaustive-deps
  const counts = data?.counts || {}
  const seed = async () => {
    try {
      const r = await api('/sources/seed', { method: 'POST' })
      p.flash(`${r.added} स्रोत जोड़े गए। अब "🔄 अभी ताज़ा करें" दबाएँ।${r.errors?.length ? ` (${r.errors.length} नहीं जुड़े: ${r.errors[0]})` : ''}`, Boolean(r.errors?.length))
      await p.reload()
    } catch (e: any) {
      p.flash(e.message, true)
    }
  }
  return (
    <>
      <div className="td-views">
        {VIEW_LIST.map(([k, label, c]) => (
          <button key={k} className={p.view === k ? 'on' : ''} onClick={() => p.setView(k)}>
            {label}
            {c && counts[c] ? <span>{counts[c]}</span> : null}
          </button>
        ))}
      </div>
      <div className="td-filters">
        <input type="search" placeholder="🔍 खोजें…" value={text} onChange={(e) => setText(e.target.value)} />
        <select value={p.hours} onChange={(e) => (p.setPage(1), p.setHours(Number(e.target.value)))}>
          <option value={24}>पिछले 24 घंटे</option>
          <option value={48}>पिछले 48 घंटे</option>
          <option value={72}>पिछले 3 दिन</option>
          <option value={168}>पिछले 7 दिन</option>
        </select>
        <select value={p.sort} onChange={(e) => p.setSort(e.target.value)} disabled={p.mode === 'sections' && !p.cat} title="क्रम">
          <option value="priority">⭐ ज़रूरी पहले</option>
          <option value="new">🕒 नई पहले</option>
          <option value="sources">📰 ज़्यादा जगह छपी पहले</option>
        </select>
        <select value={p.place} onChange={(e) => (p.setPage(1), p.setPlace(e.target.value))}>
          <option value="">📍 सभी शहर / ज़िले</option>
          {p.place && !(data?.places || []).some(([n]: [string, number]) => n === p.place) && <option value={p.place}>{p.place}</option>}
          {(data?.places || []).map(([n, c]: [string, number]) => (
            <option key={n} value={n}>
              {n} ({c})
            </option>
          ))}
        </select>
        {data && (
          <small className="td-muted">
            {data.total} सुझाव · आज मंज़ूर {counts.approvedToday || 0}
          </small>
        )}
      </div>

      {p.view !== 'tips' && data && (
        <div className="td-secbar">
          <div className="td-mode" role="group" aria-label="दिखाने का तरीका">
            <button className={p.mode === 'sections' && !p.cat ? 'on' : ''} onClick={() => (p.setCat(''), p.setMode('sections'))}>
              📑 सेक्शन-वार
            </button>
            <button className={p.mode === 'list' && !p.cat ? 'on' : ''} onClick={() => (p.setCat(''), p.setMode('list'))}>
              📋 एक सूची
            </button>
          </div>
          <div className="td-chips">
            {(data.categories || [])
              .filter((c: Any) => (data.catCount?.[String(c.id)] || 0) > 0 || String(c.id) === p.cat)
              .sort((a: Any, b: Any) => (data.catCount?.[String(b.id)] || 0) - (data.catCount?.[String(a.id)] || 0))
              .map((c: Any) => (
                <button key={c.id} className={String(c.id) === p.cat ? 'on' : ''} onClick={() => (p.setPage(1), p.setCat(String(c.id) === p.cat ? '' : String(c.id)))}>
                  {c.name} <span>{data.catCount?.[String(c.id)] || 0}</span>
                </button>
              ))}
          </div>
        </div>
      )}

      {data && data.sourceCount === 0 && (
        <div className="td-empty-big">
          <h3>शुरुआत: खबरों के स्रोत जोड़ें</h3>
          <p>
            एक क्लिक में भरोसेमंद सूची जुड़ जाएगी: PIB, RBI, SEBI, ISRO, छत्तीसगढ़ जनसंपर्क, CGPSC/व्यापम, WHO, NASA, Google Trends,
            और बड़े अखबार (सिर्फ़ हेडलाइन-टिप के लिए)।
          </p>
          {p.role === 'admin' ? (
            <button className="tt-btn tt-btn-primary" onClick={seed}>
              📥 डिफ़ॉल्ट स्रोत सूची लोड करें
            </button>
          ) : (
            <p>Admin से स्रोत सूची लोड करने को कहें।</p>
          )}
        </div>
      )}

      {!data && <p className="td-muted">लोड हो रहा है…</p>}
      {p.view === 'tips' && data && <Tips data={data} q={p.q} place={p.place} flash={p.flash} />}

      {p.view !== 'tips' && data && data.sourceCount > 0 && !data.stories.length && (
        <div className="td-empty-big">
          <p>इस सूची में अभी कोई सुझाव नहीं। {p.mgr ? '"🔄 अभी ताज़ा करें" दबाएँ, या' : ''} दूसरा फ़िल्टर चुनें। स्रोत हर 15 मिनट में अपने आप पढ़े जाते हैं।</p>
          {p.mgr && (
            <button className="tt-btn" onClick={p.goSources}>
              स्रोतों का हाल देखें
            </button>
          )}
        </div>
      )}

      {p.view !== 'tips' && data?.grouped ? (
        <div className="td-sections">
          {[...(data.categories || []), { id: '', name: 'बिना कैटेगरी' }]
            .map((c: Any) => ({ c, list: data.stories.filter((st: Any) => String(st.category ?? '') === String(c.id)) }))
            .filter((x: Any) => x.list.length)
            .sort((a: Any, b: Any) => Number(b.list.some((s: Any) => s.prio === 'high')) - Number(a.list.some((s: Any) => s.prio === 'high')) || (b.list[0]?.score || 0) - (a.list[0]?.score || 0))
            .map(({ c, list }: Any) => {
              const total = data.sectionCount?.[String(c.id)] || list.length
              return (
                <section key={c.id || 'none'} className="td-sec">
                  <header>
                    <h2>
                      {c.name} <span>{total}</span>
                    </h2>
                    {c.id && total > list.length && (
                      <button className="tt-btn td-mini" onClick={() => (p.setPage(1), p.setCat(String(c.id)))}>
                        सभी {total} देखें →
                      </button>
                    )}
                  </header>
                  <div className="td-list">
                    {list.map((st: Any) => (
                      <Card
                        key={st.id}
                        st={st}
                        data={data}
                        mgr={p.mgr}
                        open={p.openId === String(st.id)}
                        toggle={() => p.setOpenId(p.openId === String(st.id) ? null : String(st.id))}
                        reload={p.reload}
                        flash={p.flash}
                      />
                    ))}
                  </div>
                </section>
              )
            })}
        </div>
      ) : (
        <div className="td-list">
          {p.view !== 'tips' &&
            data?.stories.map((st: Any) => (
              <Card
                key={st.id}
                st={st}
                data={data}
                mgr={p.mgr}
                open={p.openId === String(st.id)}
                toggle={() => p.setOpenId(p.openId === String(st.id) ? null : String(st.id))}
                reload={p.reload}
                flash={p.flash}
              />
            ))}
        </div>
      )}

      {p.view !== 'tips' && data && data.totalPages > 1 && (
        <div className="td-pager">
          <button className="tt-btn" disabled={p.page <= 1} onClick={() => p.setPage(p.page - 1)}>
            ← पिछले
          </button>
          <span>
            पेज {p.page} / {data.totalPages}
          </span>
          <button className="tt-btn" disabled={p.page >= data.totalPages} onClick={() => p.setPage(p.page + 1)}>
            अगले →
          </button>
        </div>
      )}
    </>
  )
}

function trustOf(st: Any): [string, string] {
  if (!st.officialCount) return ['पुष्टि ज़रूरी', 'warn']
  if (st.officialCount >= 2 || st.sourceCount >= 3) return ['भरोसा ऊँचा', 'ok']
  return ['आधिकारिक स्रोत', 'ok']
}

// ===================================================================================== tips
/** Every newspaper headline that no other outlet has reported yet — one click makes it a card. */
function Tips({ data, q, place, flash }: { data: Any; q: string; place: string; flash: (t: string, bad?: boolean) => void }) {
  const [res, setRes] = useState<Any | null>(null)
  const [page, setPage] = useState(1)
  const [busy, setBusy] = useState<string | null>(null)
  useEffect(() => {
    const p = new URLSearchParams({ hours: '24', page: String(page) })
    if (q.trim()) p.set('q', q.trim())
    if (place) p.set('place', place)
    api(`/tips?${p}`)
      .then(setRes)
      .catch((e) => flash(e.message, true))
  }, [q, place, page, flash])
  const catName = (slug: string) => data.categories.find((c: Any) => c.slug === slug)?.name || slug
  if (!res) return <p className="td-muted">लोड हो रहा है…</p>
  return (
    <section className="td-box">
      <h4>📰 अखबारों की बाकी हेडलाइन (पिछले 24 घंटे · {res.total})</h4>
      <p className="td-muted">
        ये वे खबरें हैं जिन्हें अभी सिर्फ़ एक अखबार ने छापा है, इसलिए ये अपने आप सुझाव नहीं बनीं। काम की लगे तो “➕ सुझाव बनाएँ” दबाएँ — फिर रिपोर्टर ब्रीफ, आधिकारिक लिंक या
        खाली ड्राफ्ट से आगे बढ़ें।
      </p>
      <ul className="td-tips">
        {res.tips.map((t: Any) => (
          <li key={t.id}>
            <div>
              <a href={t.link} target="_blank" rel="noopener noreferrer">
                {t.title}
              </a>
              <small className="td-muted">
                {t.source} · {ago(t.publishedAt)} {t.place ? `· 📍 ${t.place}` : ''} · {catName(t.category)}
              </small>
            </div>
            <button
              className="tt-btn"
              disabled={busy === t.id}
              onClick={async () => {
                setBusy(t.id)
                try {
                  const r = await api(`/tips/${t.id}/promote`, { method: 'POST' })
                  window.location.href = `/admin/news-desk?story=${r.story}`
                } catch (e: any) {
                  flash(e.message, true)
                  setBusy(null)
                }
              }}
            >
              {busy === t.id ? '⏳' : '➕ सुझाव बनाएँ'}
            </button>
          </li>
        ))}
      </ul>
      {res.totalPages > 1 && (
        <div className="td-pager">
          <button className="tt-btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            ← पिछले
          </button>
          <span>
            पेज {page} / {res.totalPages}
          </span>
          <button className="tt-btn" disabled={page >= res.totalPages} onClick={() => setPage(page + 1)}>
            अगले →
          </button>
        </div>
      )}
    </section>
  )
}

// ===================================================================================== one card
function Card({ st, data, mgr, open, toggle, reload, flash }: { st: Any; data: Any; mgr: boolean; open: boolean; toggle: () => void; reload: () => Promise<void>; flash: (t: string, bad?: boolean) => void }) {
  const [busy, setBusy] = useState('')
  const [rej, setRej] = useState(false)
  const cat = data.categories.find((c: Any) => String(c.id) === String(st.category))
  const [trust, tone] = trustOf(st)
  const official = st.officialCount > 0
  const done = st.status === 'approved' || st.status === 'rejected'
  const run = async (key: string, fn: () => Promise<any>, ok?: string) => {
    setBusy(key)
    try {
      await fn()
      if (ok) flash(ok)
      await reload()
    } catch (e: any) {
      flash(e.message, true)
    }
    setBusy('')
  }
  const draft = (strong = false) =>
    run('draft', () => api(`/${st.id}/draft`, { method: 'POST', body: { strong } }), strong ? 'बेहतर मॉडल से नया ड्राफ्ट बन गया ✍️' : 'ड्राफ्ट तैयार ✍️ — जाँचें, फोटो चुनें और मंज़ूर करें')

  return (
    <article className={`td-card p-${st.prio || 'low'} ${open ? 'open' : ''} ${st.isBreaking ? 'brk' : ''} ${st.sensitive ? 'sens' : ''}`}>
      <div className="td-card-top">
        <div className="td-badges">
          {!done && st.prio === 'high' && <span className="b prio-high">🔥 सबसे ज़रूरी</span>}
          {!done && st.prio === 'mid' && <span className="b prio-mid">⭐ ज़रूरी</span>}
          {st.isBreaking && <span className="b red">🔴 संभावित ब्रेकिंग</span>}
          {st.region && <span className="b">{REGION[st.region]}</span>}
          {st.place && <span className="b place">📍 {st.place}</span>}
          {cat && <span className="b">{cat.name}</span>}
          <span className={`b ${tone}`}>{trust}</span>
          {st.trendHits && <span className="b hot" title={st.trendHits}>🔥 ट्रेंड: {String(st.trendHits).split(' · ')[0]}</span>}
          {st.sensitive && <span className="b red" title={st.sensitiveReasons}>⚠️ संवेदनशील</span>}
          {st.duplicateOf && <span className="b warn">🔁 पहले छपी</span>}
          {st.factcheckHit && <span className="b red" title={st.factcheckHit}>🛡️ Fact Check से मेल</span>}
          {st.status === 'drafted' && <span className="b ok">✍️ ड्राफ्ट</span>}
          {st.status === 'approved' && <span className="b ok">✔ मंज़ूर</span>}
          {st.status === 'rejected' && <span className="b">✖ अस्वीकार</span>}
          {st.assignedTo && <span className="b">👤 {st.assignedTo.name || 'रिपोर्टर'}</span>}
        </div>
        <small className="td-muted">
          {ago(st.lastSeenAt)} · स्कोर {st.score ?? 0}
        </small>
      </div>
      <h3 className="td-title" onClick={toggle}>
        {st.headline || st.title}
      </h3>
      {!done && st.why?.length > 0 && <p className="td-why">क्यों ज़रूरी: {st.why.join(' · ')}</p>}
      <p className="td-meta">
        {st.sourceCount} स्रोत · {st.officialCount} आधिकारिक · {st.signalCount} अखबार
        {st.items?.[0] && ` · ${st.items.map((i: Any) => i.source).filter((v: any, i: number, a: any[]) => v && a.indexOf(v) === i).slice(0, 4).join(', ')}`}
      </p>

      {!done && (
        <div className="td-actions">
          {official ? (
            <button className="tt-btn tt-btn-primary" disabled={!!busy} onClick={() => (st.headline ? toggle() : draft())}>
              {busy === 'draft' ? '⏳ AI लिख रहा है…' : st.headline ? '✏️ ड्राफ्ट देखें' : '✍️ ड्राफ्ट बनाओ'}
            </button>
          ) : (
            <button className="tt-btn" disabled={!!busy} onClick={() => run('brief', () => api(`/${st.id}/brief`, { method: 'POST' }), 'रिपोर्टर ब्रीफ तैयार 🔎')}>
              {busy === 'brief' ? '⏳…' : '🔎 रिपोर्टर ब्रीफ'}
            </button>
          )}
          <button className="tt-btn" onClick={toggle}>
            {open ? 'बंद करें ▴' : 'खोलें ▾'}
          </button>
          {mgr && (
            <select
              className="td-assign"
              value={st.assignedTo?.id || ''}
              onChange={async (e) => {
                const userId = e.target.value || null
                setBusy('assign')
                try {
                  const r = await api(`/${st.id}/assign`, { method: 'POST', body: { userId } })
                  const wa = r?.wa
                  const note = !userId
                    ? 'हटाया'
                    : !wa || wa.skipped === 'off'
                      ? 'रिपोर्टर को सौंपा 👤'
                      : wa.ok
                        ? 'रिपोर्टर को सौंपा 👤 · WhatsApp पर सूचना गई ✅'
                        : wa.skipped === 'no-phone'
                          ? `रिपोर्टर को सौंपा 👤 · WhatsApp नहीं गया: ${wa.name || 'रिपोर्टर'} की प्रोफ़ाइल में मोबाइल नंबर नहीं है`
                          : `रिपोर्टर को सौंपा 👤 · WhatsApp नहीं गया: ${wa.skipped === 'no-key' ? 'Cloudflare में API key नहीं मिली' : wa.skipped === 'no-session' ? 'भेजने वाला नंबर सेटिंग में नहीं भरा' : wa.error || 'गड़बड़ी'}`
                  flash(note, !!userId && !!wa && !wa.ok && wa.skipped !== 'off')
                  await reload()
                } catch (err: any) {
                  flash(err.message, true)
                }
                setBusy('')
              }}
            >
              <option value="">👤 रिपोर्टर को सौंपें…</option>
              {data.staff.map((u: Any) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          )}
          {mgr && !rej && (
            <button className="tt-btn td-ghost" onClick={() => setRej(true)}>
              ✖ अस्वीकार
            </button>
          )}
          {mgr && rej && (
            <span className="td-rej">
              {REJECT.map(([k, l]) => (
                <button key={k} className="tt-btn" onClick={() => run('rej', () => api(`/${st.id}/reject`, { method: 'POST', body: { reason: k } }), 'अस्वीकार किया')}>
                  {l}
                </button>
              ))}
              <button className="tt-btn td-ghost" onClick={() => setRej(false)}>
                रद्द
              </button>
            </span>
          )}
        </div>
      )}
      {st.status === 'approved' && st.article && (
        <p className="td-done">
          ✅ खबर बनी:{' '}
          <a href={`/admin/collections/articles/${st.article.id ?? st.article}`}>{st.article.title || 'खोलें'}</a> ({st.article.status === 'published' ? 'प्रकाशित' : 'ड्राफ्ट'})
        </p>
      )}
      {st.status === 'rejected' && mgr && (
        <p className="td-done">
          ✖ {REJECT.find((r) => r[0] === st.rejectReason)?.[1] || 'अस्वीकार'}{' '}
          <button className="tt-btn" onClick={() => run('restore', () => api(`/${st.id}/restore`, { method: 'POST' }), 'वापस सुझावों में')}>
            ↩ वापस लाएँ
          </button>
        </p>
      )}

      {open && <Work st={st} data={data} mgr={mgr} reload={reload} flash={flash} draft={draft} busy={busy} />}
    </article>
  )
}

// ===================================================================================== work panel
function Work({ st, data, mgr, reload, flash, draft, busy }: { st: Any; data: Any; mgr: boolean; reload: () => Promise<void>; flash: (t: string, bad?: boolean) => void; draft: (strong?: boolean) => void; busy: string }) {
  const init = useMemo(
    () => ({
      headline: st.headline || '',
      excerpt: st.excerpt || '',
      body: st.body || '',
      highlights: st.highlights || '',
      location: st.location || '',
      category: st.category ? String(st.category) : '',
      tags: st.tags || '',
      seoTitle: st.seoTitle || '',
      metaDescription: st.metaDescription || '',
      focusKeyword: st.focusKeyword || '',
      keywords: st.keywords || '',
      slugEn: st.slugEn || '',
    }),
    [st],
  )
  const [f, setF] = useState(init)
  useEffect(() => setF(init), [init])
  const [img, setImg] = useState<Any | null>(st.image)
  useEffect(() => setImg(st.image), [st.image])
  const [push, setPush] = useState(false)
  const [brk, setBrk] = useState(Boolean(st.isBreaking))
  const [working, setWorking] = useState('')
  const dirty = JSON.stringify(f) !== JSON.stringify(init)
  const set = (k: keyof typeof f) => (e: any) => setF({ ...f, [k]: e.target.value })
  const done = st.status === 'approved' || st.status === 'rejected'
  const hasDraft = Boolean(st.headline)
  const site = typeof window !== 'undefined' ? window.location.origin : ''

  const save = async (quiet = false) => {
    await api(`/${st.id}/save`, { method: 'POST', body: { ...f, category: f.category || null } })
    if (!quiet) flash('सेव हुआ 💾')
  }
  const approve = async (mode: 'publish' | 'draft') => {
    setWorking(mode)
    try {
      const r = await api(`/${st.id}/approve`, {
        method: 'POST',
        body: { mode, ...f, category: f.category || undefined, imageId: img?.id, sendPush: push, isBreaking: brk },
      })
      if (mode === 'draft') window.location.href = r.edit
      else {
        flash(`✅ प्रकाशित! अंग्रेज़ी अनुवाद अपने आप बन रहा है।`)
        await reload()
      }
    } catch (e: any) {
      flash(e.message, true)
    }
    setWorking('')
  }
  const unmatched = String(st.unmatched || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)

  return (
    <div className="td-work">
      <div className="td-col">
        <section className="td-box">
          <h4>📚 स्रोत ({st.items?.length || 0})</h4>
          <ul className="td-src">
            {st.items?.map((it: Any) => (
              <li key={it.id}>
                <span className={`b ${RIGHTS[it.rights]?.[1] || ''}`}>{RIGHTS[it.rights]?.[0] || it.rights}</span> <b>{it.source}</b> · <small>{ago(it.publishedAt)}</small>
                <br />
                <a href={it.link} target="_blank" rel="noopener noreferrer">
                  {it.title}
                </a>
                {it.summary && <p>{String(it.summary).slice(0, 260)}</p>}
                {it.rights !== 'signal' && !done && <PasteText st={st} it={it} flash={flash} reload={reload} />}
              </li>
            ))}
          </ul>
          {!st.officialCount && (
            <p className="td-warnbox">
              🟡 यह सिर्फ़ अखबारों का संकेत है। इनका लेख कॉपी नहीं किया जा सकता — रिपोर्टर से पुष्टि कराकर अपनी खबर लिखें, या किसी आधिकारिक स्रोत के आने पर
              ड्राफ्ट बटन अपने आप खुलेगा।
            </p>
          )}
          {st.sensitive && <p className="td-warnbox red">⚠️ {st.sensitiveReasons || 'संवेदनशील'} — सिर्फ़ Admin मंज़ूर करेंगे, और पहले ड्राफ्ट बनेगा।</p>}
          {st.factcheckHit && <p className="td-warnbox red">🛡️ PIB Fact Check से मिलती-जुलती: “{st.factcheckHit}” — फ़र्ज़ी हो सकती है।</p>}
          {st.duplicateOf && (
            <p className="td-warnbox">
              🔁 मिलती-जुलती खबर पहले छपी: <a href={`/admin/collections/articles/${st.duplicateOf.id ?? st.duplicateOf}`}>{st.duplicateOf.title || 'देखें'}</a> — नई की जगह उसे अपडेट करना बेहतर।
            </p>
          )}
          {st.brief && <pre className="td-brief">{st.brief}</pre>}
        </section>

        {hasDraft && (
          <section className="td-box">
            <h4>
              ✍️ ड्राफ्ट <small className="td-muted">{st.model} · {inr(st.costUsd || 0, data.settings.usdInr)}</small>
            </h4>
            {unmatched.length > 0 && (
              <p className="td-warnbox red">
                🔢 ये अंक स्रोत में नहीं मिले — जाँचें या हटाएँ: <b>{unmatched.join(', ')}</b>
              </p>
            )}
            <label>
              हेडलाइन <Counter v={f.headline} max={70} />
              <input value={f.headline} onChange={set('headline')} disabled={done} />
            </label>
            <label>
              सार (Summary)
              <textarea rows={2} value={f.excerpt} onChange={set('excerpt')} disabled={done} />
            </label>
            <label>
              पूरी खबर <small className="td-muted">(पैराग्राफ़ के बीच खाली लाइन)</small>
              <textarea rows={12} value={f.body} onChange={set('body')} disabled={done} />
            </label>
            <div className="td-row">
              <label>
                मुख्य बातें <small className="td-muted">(हर लाइन एक)</small>
                <textarea rows={3} value={f.highlights} onChange={set('highlights')} disabled={done} />
              </label>
              <div>
                <label>
                  डेटलाइन
                  <input value={f.location} onChange={set('location')} disabled={done} />
                </label>
                <label>
                  कैटेगरी
                  <select value={f.category} onChange={set('category')} disabled={done}>
                    <option value="">— चुनें —</option>
                    {data.categories.map((c: Any) => (
                      <option key={c.id} value={c.id}>
                        {c.parent ? '— ' : ''}
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          </section>
        )}

        {hasDraft && (
          <section className="td-box">
            <h4>🔎 SEO (अपने आप भरा — चाहें तो बदलें)</h4>
            <div className="td-serp">
              <span className="u">{site.replace(/^https?:\/\//, '')} › … › {f.slugEn || 'url'}</span>
              <span className="t">{f.seoTitle || f.headline}</span>
              <span className="d">{f.metaDescription || f.excerpt}</span>
            </div>
            <label>
              SEO टाइटल <Counter v={f.seoTitle} max={60} />
              <input value={f.seoTitle} onChange={set('seoTitle')} disabled={done} />
            </label>
            <label>
              Meta description <Counter v={f.metaDescription} max={160} />
              <textarea rows={2} value={f.metaDescription} onChange={set('metaDescription')} disabled={done} />
            </label>
            <div className="td-row">
              <label>
                Focus keyword
                <input value={f.focusKeyword} onChange={set('focusKeyword')} disabled={done} />
              </label>
              <label>
                URL (English)
                <input value={f.slugEn} onChange={set('slugEn')} disabled={done} />
              </label>
            </div>
            <label>
              Tags <small className="td-muted">(comma से अलग — न हों तो अपने आप बनेंगे)</small>
              <input value={f.tags} onChange={set('tags')} disabled={done} />
            </label>
            <label>
              और खोज-शब्द
              <input value={f.keywords} onChange={set('keywords')} disabled={done} />
            </label>
            {st.trendHits && <p className="td-muted">🔥 Google Trends (India) से मेल: {st.trendHits}</p>}
          </section>
        )}

        {hasDraft && (st.socialWhatsapp || st.socialX) && (
          <section className="td-box">
            <h4>📣 सोशल पोस्ट</h4>
            {st.socialWhatsapp && <CopyBlock label="WhatsApp चैनल" text={st.socialWhatsapp} />}
            {st.socialX && <CopyBlock label="X (Twitter)" text={st.socialX} />}
          </section>
        )}
      </div>

      <div className="td-col">
        <ImagePanel st={st} img={img} setImg={setImg} data={data} flash={flash} done={done} />

        {!done && (
          <section className="td-box td-approve">
            <h4>✅ मंज़ूरी</h4>
            {!hasDraft && st.officialCount > 0 && (
              <button className="tt-btn tt-btn-primary" disabled={!!busy} onClick={() => draft()}>
                {busy === 'draft' ? '⏳ AI लिख रहा है…' : '✍️ ड्राफ्ट बनाओ'}
              </button>
            )}
            {!hasDraft && !st.officialCount && <TipActions st={st} flash={flash} reload={reload} />}
            {hasDraft && (
              <>
                <label className="td-check">
                  <input type="checkbox" checked={push} onChange={(e) => setPush(e.target.checked)} /> 🔔 प्रकाशित होते ही सबको push notification
                </label>
                <label className="td-check">
                  <input type="checkbox" checked={brk} onChange={(e) => setBrk(e.target.checked)} /> 🔴 ब्रेकिंग (टिकर)
                </label>
                <div className="td-actions">
                  {mgr && !st.sensitive && (
                    <button className="tt-btn tt-btn-primary" disabled={!!working} onClick={() => approve('publish')}>
                      {working === 'publish' ? '⏳…' : '✅ मंज़ूर करके प्रकाशित करें'}
                    </button>
                  )}
                  <button className="tt-btn" disabled={!!working} onClick={() => approve('draft')}>
                    {working === 'draft' ? '⏳…' : '📝 ड्राफ्ट के रूप में खोलें'}
                  </button>
                  <button
                    className="tt-btn"
                    disabled={!dirty}
                    onClick={() => save().catch((e) => flash(e.message, true))}
                  >
                    💾 सेव
                  </button>
                </div>
                <p className="td-muted">
                  मंज़ूर होते ही खबर चुनी कैटेगरी में जाती है — SEO, tags, स्रोत क्रेडिट और “AI सहायता” लाइन अपने आप; अंग्रेज़ी संस्करण भी अपने आप।
                </p>
                <button className="tt-btn td-ghost" disabled={!!busy} onClick={() => draft(true)}>
                  {busy === 'draft' ? '⏳…' : `✨ दोबारा लिखें (बेहतर मॉडल${data.settings.provider === 'gemini' ? `: ${data.settings.strongModel}` : ''})`}
                </button>
              </>
            )}
          </section>
        )}
      </div>
    </div>
  )
}

/** When the official site blocks automatic reading: paste the press release text by hand. */
function PasteText({ st, it, flash, reload }: { st: Any; it: Any; flash: (t: string, bad?: boolean) => void; reload: () => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  if (!open)
    return (
      <button className="tt-btn td-ghost td-mini" onClick={() => setOpen(true)}>
        📋 text चिपकाएँ
      </button>
    )
  return (
    <div className="td-paste">
      <small className="td-muted">ऊपर का लिंक खोलें, विज्ञप्ति का पूरा text कॉपी करके यहाँ चिपकाएँ — AI सिर्फ़ इसी से लिखेगा।</small>
      <textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="td-row tight">
        <button
          className="tt-btn tt-btn-primary"
          disabled={busy || text.trim().length < 100}
          onClick={async () => {
            setBusy(true)
            try {
              await api(`/${st.id}/item-text`, { method: 'POST', body: { itemId: it.id, text } })
              flash('text सेव हुआ — अब “✍️ ड्राफ्ट बनाओ” दबाएँ')
              setOpen(false)
              await reload()
            } catch (e: any) {
              flash(e.message, true)
            }
            setBusy(false)
          }}
        >
          {busy ? '⏳…' : '💾 सेव'}
        </button>
        <button className="tt-btn td-ghost" onClick={() => setOpen(false)}>
          रद्द
        </button>
      </div>
    </div>
  )
}

/** Newspaper-only tip: confirm it through an official page, or let a reporter write it. */
/** Only one newspaper so far: find the same event in other papers, or paste another paper's link. */
function SecondOutlet({ st, flash, reload }: { st: Any; flash: (t: string, bad?: boolean) => void; reload: () => Promise<void> }) {
  const [found, setFound] = useState<Any[] | null>(null)
  const [url, setUrl] = useState('')
  const [title, setTitle] = useState('')
  const [needTitle, setNeedTitle] = useState(false)
  const [busy, setBusy] = useState('')
  const go = async (key: string, fn: () => Promise<any>) => {
    setBusy(key)
    try {
      await fn()
    } catch (e: any) {
      flash(e.message, true)
    }
    setBusy('')
  }
  return (
    <div className="td-second">
      <small className="td-muted">अभी सिर्फ़ एक अखबार ने छापी है। दूसरे अखबार/चैनल की हेडलाइन जुड़ते ही “📰 हेडलाइन से छोटी खबर बनाओ” खुल जाएगा।</small>
      <button
        className="tt-btn"
        disabled={!!busy}
        onClick={() =>
          go('find', async () => {
            const r = await api(`/${st.id}/similar`)
            setFound(r.items || [])
          })
        }
      >
        {busy === 'find' ? '⏳ खोज रहे हैं…' : '🔎 दूसरे अखबारों में यही खबर खोजें'}
      </button>
      {found && !found.length && <small className="td-muted">पिछले 3 दिन में दूसरे अखबारों में मिलती-जुलती हेडलाइन नहीं मिली। नीचे खुद लिंक डाल सकते हैं।</small>}
      {found && found.length > 0 && (
        <ul className="td-similar">
          {found.map((f) => (
            <li key={f.id}>
              <a href={f.link} target="_blank" rel="noreferrer">{f.title}</a>
              <small className="td-muted"> — {f.outlet} · मेल {f.score}%{f.onCard ? ' · दूसरे कार्ड पर' : ''}</small>
              <button
                className="tt-btn td-mini"
                disabled={!!busy}
                onClick={() =>
                  go(`a${f.id}`, async () => {
                    await api(`/${st.id}/attach-tip`, { method: 'POST', body: { itemId: f.id } })
                    flash(`जुड़ गया: ${f.outlet}`)
                    setFound(null)
                    await reload()
                  })
                }
              >
                {busy === `a${f.id}` ? '⏳' : '➕ यही खबर है, जोड़ें'}
              </button>
            </li>
          ))}
        </ul>
      )}
      <small className="td-muted">या किसी दूसरे अखबार/चैनल पर यही खबर दिखी हो तो उसका लिंक डालें — सिर्फ़ उसकी हेडलाइन ली जाएगी, लेख नहीं।</small>
      <div className="td-row tight">
        <input placeholder="https://… (दूसरे अखबार की खबर)" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button
          className="tt-btn tt-btn-primary"
          disabled={!!busy || !url.trim()}
          onClick={() =>
            go('out', async () => {
              try {
                const r = await api(`/${st.id}/add-outlet`, { method: 'POST', body: { url, title: needTitle ? title : undefined } })
                flash(`दूसरे अखबार की हेडलाइन जुड़ी: ${r.title}`)
                setUrl('')
                setTitle('')
                setNeedTitle(false)
                await reload()
              } catch (e: any) {
                if (/headline niche/i.test(e.message)) setNeedTitle(true)
                throw e
              }
            })
          }
        >
          {busy === 'out' ? '⏳' : '➕ जोड़ें'}
        </button>
      </div>
      {needTitle && <input className="td-paste" placeholder="उस खबर की हेडलाइन यहाँ लिखें" value={title} onChange={(e) => setTitle(e.target.value)} />}
    </div>
  )
}

function TipActions({ st, flash, reload }: { st: Any; flash: (t: string, bad?: boolean) => void; reload: () => Promise<void> }) {
  const [url, setUrl] = useState('')
  const [paste, setPaste] = useState('')
  const [needPaste, setNeedPaste] = useState(false)
  const [busy, setBusy] = useState('')
  const outlets = new Set((st.items || []).map((i: Any) => { try { return new URL(i.link).hostname.split('.').slice(-2).join('.') } catch { return '' } }).filter(Boolean)).size
  const go = async (key: string, fn: () => Promise<any>) => {
    setBusy(key)
    try {
      await fn()
    } catch (e: any) {
      flash(e.message, true)
    }
    setBusy('')
  }
  return (
    <div className="td-tip-actions">
      <p className="td-muted">कोई आधिकारिक स्रोत नहीं है। आगे बढ़ने के रास्ते:</p>
      <b>📰 कई अखबारों की हेडलाइन से छोटी खबर (AI)</b>
      {outlets >= 2 ? (
        <>
          <small className="td-muted">
            {outlets} अलग अखबारों ने यह खबर दी है। AI सिर्फ़ उनकी हेडलाइन के तथ्यों से 120–180 शब्द की खबर लिखेगा (“मीडिया रिपोर्टों के मुताबिक”), उनका लेख नहीं
            पढ़ेगा। स्कोर या नाम जैसे जो तथ्य हेडलाइन में नहीं हैं, वे नहीं आएँगे। छापने से पहले एक बार पुष्टि ज़रूर करें।
          </small>
          <button
            className="tt-btn tt-btn-primary"
            disabled={!!busy}
            onClick={() =>
              go('head', async () => {
                await api(`/${st.id}/draft`, { method: 'POST', body: { fromHeadlines: true } })
                flash('हेडलाइन से छोटी खबर तैयार ✍️ — जाँचें, फोटो चुनें और मंज़ूर करें')
                await reload()
              })
            }
          >
            {busy === 'head' ? '⏳ AI लिख रहा है…' : '📰 हेडलाइन से छोटी खबर बनाओ'}
          </button>
        </>
      ) : (
        <SecondOutlet st={st} flash={flash} reload={reload} />
      )}
      <b>🔗 पुष्टि का आधिकारिक लिंक जोड़ें</b>
      <small className="td-muted">पुलिस / जनसंपर्क / कोर्ट / विभाग की वेबसाइट पर इसी खबर का पेज मिले तो उसका लिंक डालें — फिर “✍️ ड्राफ्ट बनाओ” खुल जाएगा। अखबार का लिंक नहीं चलेगा।</small>
      <div className="td-row tight">
        <input placeholder="https://… (सरकारी / आधिकारिक पेज)" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button
          className="tt-btn tt-btn-primary"
          disabled={!!busy || !url.trim()}
          onClick={() =>
            go('link', async () => {
              try {
                const r = await api(`/${st.id}/add-link`, { method: 'POST', body: { url, text: needPaste ? paste : undefined } })
                flash(`आधिकारिक स्रोत जुड़ा: ${r.title}. अब “✍️ ड्राफ्ट बनाओ” दबाएँ।`)
                setUrl('')
                setPaste('')
                setNeedPaste(false)
                await reload()
              } catch (e: any) {
                if (/chipkaa|403|firewall|samay/i.test(e.message)) setNeedPaste(true)
                throw e
              }
            })
          }
        >
          {busy === 'link' ? '⏳…' : '🔗 जोड़ें'}
        </button>
      </div>
      {needPaste && (
        <div className="td-paste">
          <small className="td-muted">यह सरकारी/आधिकारिक साइट अपने आप नहीं खुलती। लिंक वाला पेज अपने ब्राउज़र में खोलें, खबर का पूरा text कॉपी करके यहाँ चिपकाएँ, फिर “🔗 जोड़ें” दबाएँ।</small>
          <textarea rows={6} value={paste} onChange={(e) => setPaste(e.target.value)} />
        </div>
      )}
      <b>📝 रिपोर्टर खुद लिखेगा</b>
      <small className="td-muted">पुष्टि (फ़ोन / मौके से) के बाद अपनी खबर लिखने के लिए खाली ड्राफ्ट खुलेगा, ऊपर वाला रिपोर्टर ब्रीफ उसमें नोट के रूप में रहेगा।</small>
      <button
        className="tt-btn"
        disabled={!!busy}
        onClick={() =>
          go('blank', async () => {
            const r = await api(`/${st.id}/blank-draft`, { method: 'POST' })
            window.location.href = r.edit
          })
        }
      >
        {busy === 'blank' ? '⏳…' : '📝 खाली ड्राफ्ट खोलें'}
      </button>
    </div>
  )
}

function CopyBlock({ label, text }: { label: string; text: string }) {
  const [ok, setOk] = useState(false)
  return (
    <div className="td-copy">
      <div>
        <b>{label}</b>
        <button className="tt-btn" onClick={() => copy(text, () => (setOk(true), window.setTimeout(() => setOk(false), 1500)))}>
          {ok ? '✔ कॉपी' : '📋 कॉपी'}
        </button>
      </div>
      <p>{text}</p>
    </div>
  )
}

// ===================================================================================== images
function ImagePanel({ st, img, setImg, data, flash, done }: { st: Any; img: Any | null; setImg: (m: Any | null) => void; data: Any; flash: (t: string, bad?: boolean) => void; done: boolean }) {
  const [busy, setBusy] = useState('')
  const [ai, setAi] = useState(true)
  const [lib, setLib] = useState<Any[] | null>(null)
  const [libQ, setLibQ] = useState('')
  const [copied, setCopied] = useState<number | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const prompts: Any[] = st.imagePrompts || []

  const choose = async (mediaId: any) => {
    const r = await api(`/${st.id}/set-image`, { method: 'POST', body: { mediaId } })
    setImg(r.media)
  }
  const upload = async (f: File) => {
    setBusy('up')
    try {
      const p0 = prompts[0] || {}
      const alt = (p0.alt || st.headline || st.title || 'photo').slice(0, 150)
      const meta = {
        alt,
        caption: ai ? (p0.caption || 'प्रतीकात्मक चित्र — AI से बना').slice(0, 200) : '',
        credit: ai ? 'AI चित्रण' : 'Tukoor Tukur',
        aiGenerated: ai,
      }
      const send = (withFolder: boolean) => {
        const fd = new FormData()
        fd.append('file', f)
        fd.append('_payload', JSON.stringify(withFolder ? { ...meta, folder: data.folder } : meta))
        return api('/api/media', { method: 'POST', body: fd })
      }
      let r: Any
      try {
        r = await send(Boolean(ai && data.folder))
      } catch (err) {
        if (!(ai && data.folder)) throw err
        r = await send(false) // folder not accepted: upload without it
      }
      await choose(r.doc.id)
      flash('फोटो लग गई 🖼️')
    } catch (e: any) {
      flash(e.message, true)
    }
    setBusy('')
  }
  const search = async (q: string) => {
    try {
      const r = await api(`/media-search?q=${encodeURIComponent(q)}`)
      setLib(r.media)
    } catch (e: any) {
      flash(e.message, true)
    }
  }

  return (
    <section className="td-box">
      <h4>🖼️ फोटो</h4>
      {img ? (
        <div className="td-img">
          <img src={img.thumb || img.url} alt={img.alt || ''} />
          <div>
            <b>{img.alt}</b>
            <small className="td-muted">
              {img.aiGenerated ? '🤖 AI चित्रण (साइट पर लेबल दिखेगा)' : img.credit ? `फोटो: ${img.credit}` : ''}
            </small>
            {!done && (
              <button className="tt-btn td-ghost" onClick={() => choose(null).catch((e) => flash(e.message, true))}>
                हटाएँ
              </button>
            )}
          </div>
        </div>
      ) : (
        <p className="td-muted">अभी कोई फोटो नहीं चुनी। नीचे से एक तरीका चुनें।</p>
      )}

      {!done && (
        <>
          {st.officialImageUrl && (
            <div className="td-opt">
              <b>1. स्रोत की आधिकारिक फोटो</b>
              <small className="td-muted">{st.officialImageCredit} — क्रेडिट के साथ लगेगी</small>
              <button
                className="tt-btn"
                disabled={!!busy}
                onClick={async () => {
                  setBusy('off')
                  try {
                    const r = await api(`/${st.id}/official-image`, { method: 'POST' })
                    setImg(r.media)
                    flash('आधिकारिक फोटो लग गई 📷')
                  } catch (e: any) {
                    flash(e.message, true)
                  }
                  setBusy('')
                }}
              >
                {busy === 'off' ? '⏳…' : '📷 यही फोटो लगाएँ'}
              </button>
            </div>
          )}

          <div className="td-opt">
            <b>{st.officialImageUrl ? '2' : '1'}. अपनी लाइब्रेरी से</b>
            <div className="td-row tight">
              <input placeholder="खोजें: रायपुर, विधानसभा…" value={libQ} onChange={(e) => setLibQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && search(libQ)} />
              <button className="tt-btn" onClick={() => search(libQ)}>
                🔍
              </button>
            </div>
            {lib && (
              <div className="td-lib">
                {lib.length ? (
                  lib.map((m) => (
                    <button key={m.id} title={m.alt} onClick={() => choose(m.id).catch((e) => flash(e.message, true))}>
                      <img src={m.thumb} alt={m.alt || ''} loading="lazy" />
                    </button>
                  ))
                ) : (
                  <small className="td-muted">कुछ नहीं मिला</small>
                )}
              </div>
            )}
          </div>

          <div className="td-opt">
            <b>{st.officialImageUrl ? '3' : '2'}. AI से बनाएँ — अपने ChatGPT / Gemini अकाउंट में</b>
            <small className="td-muted">prompt कॉपी करें → ChatGPT या Gemini में चिपकाएँ → बनी फोटो डाउनलोड करके यहाँ अपलोड करें। (साइट का AI खर्च शून्य)</small>
            {prompts.length ? (
              prompts.map((pr, i) => (
                <div key={i} className="td-prompt">
                  <div>
                    <span className="b">{pr.kind === 'infographic' ? '📊 इन्फोग्राफ़िक' : pr.kind === 'scene' ? '🏙️ दृश्य' : '🎨 प्रतीकात्मक'}</span>
                    <button className="tt-btn" onClick={() => copy(pr.prompt, () => (setCopied(i), window.setTimeout(() => setCopied(null), 1500)))}>
                      {copied === i ? '✔ कॉपी हुआ' : '📋 Prompt कॉपी'}
                    </button>
                    <a className="tt-btn" href={`https://chatgpt.com/?q=${encodeURIComponent(pr.prompt)}`} target="_blank" rel="noopener noreferrer">
                      ChatGPT ↗
                    </a>
                    <a className="tt-btn" href="https://gemini.google.com/app" target="_blank" rel="noopener noreferrer">
                      Gemini ↗
                    </a>
                  </div>
                  <p>{pr.prompt}</p>
                  {pr.caption && <small className="td-muted">कैप्शन: {pr.caption}</small>}
                </div>
              ))
            ) : (
              <small className="td-muted">ड्राफ्ट बनने पर यहाँ 3 prompt आएँगे।</small>
            )}
          </div>

          <div className="td-opt">
            <b>📤 फोटो अपलोड करें</b>
            <label className="td-check">
              <input type="checkbox" checked={ai} onChange={(e) => setAi(e.target.checked)} /> यह फोटो AI से बनी है (“AI चित्रण” लेबल + “AI चित्रण” फ़ोल्डर)
            </label>
            <input
              ref={file}
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) upload(f)
                e.target.value = ''
              }}
              disabled={busy === 'up'}
            />
            {busy === 'up' && <small className="td-muted">⏳ अपलोड हो रही है (अपने आप compress होगी)…</small>}
            <small className="td-muted">ध्यान: किसी अखबार/चैनल की फोटो या वॉटरमार्क वाली फोटो न लगाएँ।</small>
          </div>
        </>
      )}
    </section>
  )
}

// ===================================================================================== sources
function Sources({ role, flash }: { role: string; flash: (t: string, bad?: boolean) => void }) {
  const [list, setList] = useState<Any[] | null>(null)
  const [test, setTest] = useState<Record<string, Any>>({})
  const [busy, setBusy] = useState('')
  const load = useCallback(async () => {
    try {
      setList((await api('/sources')).sources)
    } catch (e: any) {
      flash(e.message, true)
    }
  }, [flash])
  useEffect(() => {
    load()
  }, [load])
  const act = async (key: string, fn: () => Promise<any>) => {
    setBusy(key)
    try {
      await fn()
    } catch (e: any) {
      flash(e.message, true)
    }
    setBusy('')
  }
  const groups: [string, string][] = [
    ['cg', '📍 छत्तीसगढ़'],
    ['national', '🇮🇳 देश'],
    ['world', '🌍 दुनिया'],
    ['sports', '🏏 खेल'],
  ]
  const ok = list?.filter((s) => s.active && !s.lastError && s.lastOkAt).length || 0
  const bad = list?.filter((s) => s.active && s.lastError).length || 0
  return (
    <div>
      <div className="td-filters">
        {role === 'admin' && (
          <button className="tt-btn tt-btn-primary" disabled={!!busy} onClick={() => act('seed', async () => flash(`${(await api('/sources/seed', { method: 'POST' })).added} नए स्रोत जोड़े`)).then(load)}>
            📥 डिफ़ॉल्ट सूची लोड करें
          </button>
        )}
        {role === 'admin' && (
          <a className="tt-btn" href="/admin/collections/news-sources/create">
            ＋ नया स्रोत
          </a>
        )}
        {list && (
          <small className="td-muted">
            {list.length} स्रोत · ✅ {ok} ठीक · ⚠️ {bad} में दिक्कत · बंद {list.filter((s) => !s.active).length}
          </small>
        )}
      </div>
      {role === 'admin' && <Packs flash={flash} reload={load} />}
      <p className="td-muted">
        “अखबार टिप” स्रोतों से सिर्फ़ हेडलाइन और लिंक आता है — उनका लेख न AI को जाता है, न साइट पर। एजेंसी / अखबार का सब्सक्रिप्शन लेने पर “नया स्रोत” में अधिकार =
        “लाइसेंस” चुनें।
      </p>
      {!list && <p className="td-muted">लोड हो रहा है…</p>}
      {list &&
        groups.map(([g, label]) => {
          const rows = list.filter((s) => s.region === g)
          if (!rows.length) return null
          return (
            <section key={g} className="td-box">
              <h4>
                {label} ({rows.length})
              </h4>
              <table className="tt-table td-srctable">
                <thead>
                  <tr>
                    <th>स्रोत</th>
                    <th>हाल</th>
                    <th>खबरें</th>
                    <th>मंज़ूरी</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((s) => {
                    const rate = s.approvedCount || s.rejectedCount ? Math.round(((s.approvedCount || 0) / ((s.approvedCount || 0) + (s.rejectedCount || 0))) * 100) : null
                    const t = test[s.id]
                    return (
                      <tr key={s.id} className={s.active ? '' : 'off'}>
                        <td>
                          <a href={`/admin/collections/news-sources/${s.id}`}>{s.name}</a>
                          <small>
                            <span className={`b ${RIGHTS[s.rights]?.[1] || ''}`}>{s.kind === 'trends' ? 'ट्रेंड' : s.kind === 'factcheck' ? 'फ़ैक्ट चेक' : RIGHTS[s.rights]?.[0]}</span> {s.feedType === 'page' ? 'वेब पेज' : 'RSS'}
                          </small>
                          {t && (
                            <div className="td-test">
                              {t.error ? (
                                <span className="td-bad">✖ {t.error}</span>
                              ) : (
                                <>
                                  <span className="td-good">✔ {t.count} हेडलाइन मिलीं{t.discovered ? ` (feed: ${t.discovered})` : ''}</span>
                                  <ul>
                                    {t.sample.map((x: Any) => (
                                      <li key={x.link}>
                                        <a href={x.link} target="_blank" rel="noopener noreferrer">
                                          {x.title}
                                        </a>
                                      </li>
                                    ))}
                                  </ul>
                                </>
                              )}
                            </div>
                          )}
                        </td>
                        <td>
                          {!s.active ? (
                            <span className="td-muted">⏸ बंद</span>
                          ) : s.lastError ? (
                            <span className="td-bad" title={s.lastError}>
                              ⚠️ {String(s.lastError).slice(0, 70)}
                            </span>
                          ) : s.lastOkAt ? (
                            <span className="td-good">✅ {ago(s.lastOkAt)}</span>
                          ) : (
                            <span className="td-muted">अभी पढ़ा नहीं</span>
                          )}
                        </td>
                        <td>{s.itemsTotal || 0}</td>
                        <td>{rate == null ? '—' : `${rate}%`}</td>
                        <td className="td-nowrap">
                          <button
                            className="tt-btn"
                            disabled={!!busy}
                            onClick={() =>
                              act(`t${s.id}`, async () => {
                                try {
                                  const r = await api(`/sources/${s.id}/test`, { method: 'POST' })
                                  setTest((x) => ({ ...x, [s.id]: r }))
                                } catch (e: any) {
                                  setTest((x) => ({ ...x, [s.id]: { error: e.message } }))
                                }
                              })
                            }
                          >
                            {busy === `t${s.id}` ? '⏳' : 'टेस्ट'}
                          </button>
                          <button
                            className="tt-btn"
                            disabled={!!busy || !s.active}
                            onClick={() =>
                              act(`f${s.id}`, async () => {
                                const r = await api(`/sources/${s.id}/fetch`, { method: 'POST' })
                                flash(r.errors?.length ? r.errors[0] : `${r.newItems} नई हेडलाइन, ${r.newStories} नए सुझाव`, Boolean(r.errors?.length))
                                await load()
                              })
                            }
                          >
                            {busy === `f${s.id}` ? '⏳' : 'अभी पढ़ें'}
                          </button>
                          <button className="tt-btn td-ghost" disabled={!!busy} onClick={() => act(`a${s.id}`, async () => (await api(`/sources/${s.id}/toggle`, { method: 'POST', body: { active: !s.active } }), await load()))}>
                            {s.active ? 'बंद करें' : 'चालू करें'}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </section>
          )
        })}
    </div>
  )
}

/** Source packs: try many candidate addresses from the live server, keep the ones that work. */
function Packs({ flash, reload }: { flash: (t: string, bad?: boolean) => void; reload: () => Promise<void> }) {
  const [packs, setPacks] = useState<Any[] | null>(null)
  const [run, setRun] = useState<{ id: string; done: number; total: number; rows: Any[] } | null>(null)
  useEffect(() => {
    api('/sources/packs')
      .then((r) => setPacks(r.packs))
      .catch(() => setPacks([]))
  }, [])
  const start = async (id: string) => {
    let offset: number | null = 0
    let rows: Any[] = []
    setRun({ id, done: 0, total: 0, rows })
    try {
      while (offset !== null) {
        const r: Any = await api('/sources/discover', { method: 'POST', body: { pack: id, offset } })
        rows = [...rows, ...r.results]
        offset = r.next
        setRun({ id, done: rows.length, total: r.total, rows })
      }
      const ok = rows.filter((x) => x.ok && !x.note).length
      flash(`${ok} नए स्रोत जुड़े, ${rows.filter((x) => !x.ok).length} नहीं खुले`)
      await reload()
    } catch (e: any) {
      flash(e.message, true)
    }
  }
  if (!packs?.length) return null
  return (
    <section className="td-box">
      <h4>📦 स्रोत-पैक जोड़ें</h4>
      <p className="td-muted">हर पैक के सभी पते सर्वर से एक-एक करके जाँचे जाते हैं — जो खुलते हैं और जिनमें खबरों की सूची मिलती है, सिर्फ़ वही जुड़ते हैं। एक पैक में 1–5 मिनट लग सकते हैं, पेज खुला रखें।</p>
      <div className="td-packs">
        {packs.map((p) => (
          <div key={p.id} className="td-pack">
            <div>
              <b>{p.label}</b>
              <small className="td-muted">
                {p.note} · {p.count} स्रोत
              </small>
            </div>
            <button className="tt-btn tt-btn-primary" disabled={Boolean(run && run.done < run.total) || Boolean(run && !run.total)} onClick={() => start(p.id)}>
              {run?.id === p.id && (!run.total || run.done < run.total) ? `⏳ ${run.done}/${run.total || p.count}` : '➕ जोड़ें'}
            </button>
          </div>
        ))}
      </div>
      {run && run.rows.length > 0 && (
        <ul className="td-packres">
          {run.rows.map((x) => (
            <li key={x.name}>
              {x.ok ? <span className="td-good">✔</span> : <span className="td-bad">✖</span>} <b>{x.name}</b>{' '}
              <small className="td-muted">{x.ok ? x.note || `${x.count} खबरें · ${x.sample || ''}` : x.error}</small>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// ===================================================================================== cost
function Cost({ flash }: { flash: (t: string, bad?: boolean) => void }) {
  const [u, setU] = useState<Any | null>(null)
  useEffect(() => {
    api('/usage')
      .then(setU)
      .catch((e) => flash(e.message, true))
  }, [flash])
  if (!u) return <p className="td-muted">लोड हो रहा है…</p>
  const rate = u.usdInr || 88
  const days: [string, Any][] = []
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() + 5.5 * 3600_000 - i * 86400_000).toISOString().slice(0, 10)
    days.push([d, u.byDay[d] || { usd: 0, drafts: 0 }])
  }
  const max = Math.max(...days.map(([, v]) => v.usd), 0.0001)
  const drafts = Object.values(u.byDay as Record<string, Any>).reduce((a: number, v: Any) => a + v.drafts, 0)
  const pct = u.monthBudget ? Math.min(100, (u.monthUsd / u.monthBudget) * 100) : 0
  return (
    <div>
      <div className="tt-stats">
        <div className="tt-stat">
          <strong>
            {u.todayDrafts}/{u.dailyLimit}
          </strong>
          <span>आज के AI ड्राफ्ट</span>
        </div>
        <div className="tt-stat">
          <strong>{inr(u.todayUsd, rate)}</strong>
          <span>आज का खर्च</span>
        </div>
        <div className={`tt-stat ${pct > 85 ? 'tt-warn' : 'tt-good'}`}>
          <strong>{inr(u.monthUsd, rate)}</strong>
          <span>
            इस महीने (बजट {inr(u.monthBudget, rate)})
          </span>
          <div className="td-bar">
            <i style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className="tt-stat">
          <strong>{drafts ? inr(u.monthUsd / drafts, rate) : '—'}</strong>
          <span>औसत प्रति ड्राफ्ट</span>
        </div>
      </div>

      <section className="td-box">
        <h4>🔑 AI कनेक्शन</h4>
        <ul className="td-keys">
          <li>
            {u.keys.gemini ? '✅' : '❌'} Google Gemini (GEMINI_API_KEY){u.provider === 'gemini' && ' — चुना हुआ'}
          </li>
          <li>
            {u.keys.openai ? '✅' : '❌'} OpenAI (OPENAI_API_KEY){u.provider === 'openai' && ' — चुना हुआ'}
          </li>
          <li>
            🇮🇳 India reader (भारत के अंदर से सरकारी साइट पढ़ने के लिए) —{' '}
            <a href="/api/news-stories/reader-ping" target="_blank" rel="noreferrer">
              जाँचें
            </a>
          </li>
          <li>
            {u.keys.groq ? '✅' : '❌'} Groq (GROQ_API_KEY){u.provider === 'groq' && ' — चुना हुआ'}
          </li>
          <li>
            {u.keys.openrouter ? '✅' : '❌'} OpenRouter (OPENROUTER_API_KEY){u.provider === 'openrouter' && ' — चुना हुआ'}
          </li>
          <li>
            {u.keys.workers ? '✅' : '❌'} Cloudflare Workers AI {u.fallback ? '(बैकअप चालू)' : ''}
            {u.provider === 'workers-ai' && ' — चुना हुआ'}
          </li>
        </ul>
        <p className="td-muted">
          Key जोड़ना: Cloudflare → Workers &amp; Pages → tukoor-tukur → Settings → Variables and Secrets → “Add” → Type: Secret → नाम GEMINI_API_KEY →
          Google AI Studio की key चिपकाएँ → Deploy. Key कभी चैट/ईमेल में न भेजें।
        </p>
      </section>

      <section className="td-box">
        <h4>📈 पिछले 14 दिन</h4>
        <div className="td-chart" role="img" aria-label="पिछले 14 दिन का AI खर्च">
          {days.map(([d, v]) => (
            <div key={d} title={`${d}: ${inr(v.usd, rate)} · ${v.drafts} ड्राफ्ट`}>
              <i style={{ height: `${Math.max(2, (v.usd / max) * 100)}%` }} />
              <small>{d.slice(8)}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="td-box">
        <h4>मॉडल के हिसाब से (इस महीने)</h4>
        <table className="tt-table">
          <thead>
            <tr>
              <th>मॉडल</th>
              <th>कॉल</th>
              <th>टोकन (इन / आउट)</th>
              <th>खर्च</th>
              <th>फ़ेल</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(u.byModel as Record<string, Any>).map(([m, v]) => (
              <tr key={m}>
                <td>{m}</td>
                <td>{v.calls}</td>
                <td>
                  {v.inTok.toLocaleString('en-IN')} / {v.outTok.toLocaleString('en-IN')}
                </td>
                <td>{inr(v.usd, rate)}</td>
                <td>{v.fails || ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="td-box">
        <h4>हाल की AI कॉल</h4>
        <table className="tt-table">
          <tbody>
            {u.recent.map((r: Any) => (
              <tr key={r.id}>
                <td>{ago(r.createdAt)}</td>
                <td>{r.task}</td>
                <td>{r.model}</td>
                <td>{inr(r.costUsd || 0, rate)}</td>
                <td>{r.ok === false ? <span className="td-bad">✖ {String(r.error || '').slice(0, 90)}</span> : '✔'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="td-box td-tip">
        <h4>💡 खर्च कम रखने के तरीके</h4>
        <ul>
          <li>ड्राफ्ट सिर्फ़ बटन दबाने पर बनता है (सेटिंग में “अपने आप ड्राफ्ट” = 0)।</li>
          <li>फोटो साइट का AI नहीं बनाता — prompt कॉपी करके अपने ChatGPT/Gemini में बनाएँ और अपलोड करें।</li>
          <li>रोज़ की ड्राफ्ट-सीमा और महीने का बजट पूरा होते ही AI अपने आप रुक जाता है।</li>
          <li>हेडलाइन मिलाना, जोखिम-जाँच, कैटेगरी, ट्रेंड-मिलान — ये सब बिना पैसे के (नियमों से) होते हैं।</li>
        </ul>
      </section>
    </div>
  )
}

// ===================================================================================== help
function Help() {
  return (
    <div className="td-help">
      <section className="td-box">
        <h4>रोज़ का काम (3 कदम)</h4>
        <ol>
          <li>
            <b>सुझाव देखें:</b> स्रोत हर 15 मिनट में अपने आप पढ़े जाते हैं। एक ही घटना की सब खबरें एक कार्ड में; ऊपर वाले कार्ड सबसे ज़रूरी (आधिकारिक स्रोत, कई स्रोत,
            ब्रेकिंग, छत्तीसगढ़, Google Trends)।
          </li>
          <li>
            <b>“✍️ ड्राफ्ट बनाओ”:</b> AI सिर्फ़ आधिकारिक स्रोत के तथ्यों से हिंदी खबर, SEO, tags, सोशल पोस्ट और 3 फोटो-prompt बनाता है। लाल रंग में दिखे अंक स्रोत में नहीं
            मिले — ज़रूर जाँचें।
          </li>
          <li>
            <b>फोटो चुनें → “✅ मंज़ूर करके प्रकाशित करें”:</b> खबर कैटेगरी में चली जाती है; अंग्रेज़ी संस्करण, sitemap, Google News अपने आप।
          </li>
        </ol>
      </section>
      <section className="td-box">
        <h4>नियम (सिस्टम खुद लागू करता है)</h4>
        <ul>
          <li>अखबारों (TOI, HT, भास्कर…) से सिर्फ़ हेडलाइन-टिप आती है; उनका लेख या फोटो न AI को जाता है, न साइट पर। ऐसी खबर पर “🔎 रिपोर्टर ब्रीफ” — क्या पुष्टि करनी है, किससे पूछना है।</li>
          <li>यौन अपराध / नाबालिग / आत्महत्या / सांप्रदायिक खबरें “⚠️ संवेदनशील” — सिर्फ़ Admin, और पहले ड्राफ्ट।</li>
          <li>AI से बनी फोटो पर साइट पर “AI चित्रण” लेबल और कैप्शन; AI-सहायता वाली खबर के नीचे पारदर्शिता लाइन।</li>
          <li>स्रोत का क्रेडिट हर खबर में अपने आप (जैसे “स्रोत: PIB”)।</li>
        </ul>
      </section>
    </div>
  )
}
