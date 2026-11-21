'use client'
import { useEffect, useState } from 'react'

type Row = { label: string; short: string; won: number; leading: number; color: string }
type Board = { id: number; title: string; kind: string; note: string; totalSeats: number; majority: number; rows: Row[]; counted: number; declared: number; updatedAt: string; official: boolean }
type Match = { id: string; name: string; type: string; status: string; teams: { name: string; hi: string; score: string }[]; live: boolean; ended: boolean; venue?: string; updates: { at: string; text: string }[] }
type Seat = { no: number; name: string; lead: string; leadParty: string; leadShort: string; color: string; trail: string; trailParty: string; margin: number; round: string; status: string; declared: boolean; nameHi?: string; leadHi?: string; trailHi?: string }

/** 🔎 "अपनी सीट खोजें": seat-by-seat results of one election board (only on the /scores page). */
function SeatFinder({ boardId, hi, labels }: { boardId: number; hi: boolean; labels: Labels }) {
  const [seats, setSeats] = useState<Seat[] | null>(null)
  const [q, setQ] = useState('')
  const [all, setAll] = useState(false)
  useEffect(() => {
    let stop = false
    const load = () =>
      fetch(`/api/scoreboards/${boardId}/seats`)
        .then((r) => r.json())
        .then((j) => !stop && setSeats(j.seats || []))
        .catch(() => !stop && setSeats((x) => x || []))
    load()
    const id = setInterval(() => document.visibilityState === 'visible' && load(), 120_000)
    return () => {
      stop = true
      clearInterval(id)
    }
  }, [boardId])
  if (!seats || !seats.length) return null
  const needle = q.trim().toLowerCase()
  const found = needle ? seats.filter((s) => `${s.name} ${s.lead} ${s.trail} ${s.nameHi || ''} ${s.leadHi || ''} ${s.trailHi || ''} ${s.leadShort} ${s.leadParty} ${s.no}`.toLowerCase().includes(needle)) : seats
  const shown = all || needle ? found.slice(0, 500) : found.slice(0, 10)
  return (
    <div className="seats">
      <h3>🔎 {labels.seatFind}</h3>
      <input className="seat-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={labels.seatHint} aria-label={labels.seatFind} />
      <p className="sb-note">
        {found.length} / {seats.length} {labels.seats}
      </p>
      <ul className="seat-list">
        {shown.map((s) => (
          <li key={s.no}>
            <div className="seat-top">
              <b>
                {(hi && s.nameHi) || s.name} <small>#{s.no}</small>
              </b>
              <span className={`mt-tag ${s.declared ? '' : 'live'}`}>{s.declared ? labels.seatWon : labels.seatLeading}</span>
            </div>
            <div className="seat-lead">
              <i style={{ background: s.color }} />
              <span>
                <b>{(hi && s.leadHi) || s.lead}</b> ({hi ? s.leadParty : s.leadShort || s.leadParty})
              </span>
              <strong>+{s.margin.toLocaleString('en-IN')}</strong>
            </div>
            <div className="seat-trail">
              {labels.seatSecond}: {(hi && s.trailHi) || s.trail} ({s.trailParty}){s.round ? ` · ${labels.seatRound} ${s.round}` : ''}
            </div>
          </li>
        ))}
      </ul>
      {!needle && !all && found.length > 10 && (
        <button type="button" className="btn btn-ghost" onClick={() => setAll(true)}>
          {labels.seatAll} ({seats.length})
        </button>
      )}
    </div>
  )
}

type Labels = Record<'won' | 'leading' | 'total' | 'majority' | 'of' | 'seats' | 'updated' | 'sourceEci' | 'sourceDesk' | 'live' | 'result' | 'upcoming' | 'all' | 'none' | 'updates' | 'cricket' | 'provisional' | 'seatFind' | 'seatHint' | 'seatWon' | 'seatLeading' | 'seatSecond' | 'seatRound' | 'seatAll', string>

const time = (iso: string, hi: boolean) => new Date(iso).toLocaleTimeString(hi ? 'hi-IN' : 'en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })

/**
 * 📊 Live election tally + 🏏 cricket scores. Refreshes itself every minute.
 * `full` = the /scores page (all rows, score-by-score updates); otherwise the compact home strip.
 * Shows nothing on the home page when there is nothing live.
 */
export function LiveScores({ lang, labels, full = false }: { lang: 'hi' | 'en'; labels: Labels; full?: boolean }) {
  const [data, setData] = useState<{ boards: Board[]; matches: Match[] } | null>(null)
  const hi = lang === 'hi'

  useEffect(() => {
    let stop = false
    const load = () =>
      fetch('/api/scoreboards/live')
        .then((r) => r.json())
        .then((j) => !stop && setData({ boards: j.boards || [], matches: j.matches || [] }))
        .catch(() => !stop && setData((d) => d || { boards: [], matches: [] }))
    load()
    const id = setInterval(() => document.visibilityState === 'visible' && load(), 60_000)
    return () => {
      stop = true
      clearInterval(id)
    }
  }, [])

  if (!data) return full ? <p className="city-note">…</p> : null
  const matches = full ? data.matches : data.matches.filter((m) => m.live || m.ended).slice(0, 3)
  if (!data.boards.length && !matches.length) return full ? <p className="city-note">{labels.none}</p> : null

  return (
    <div className={`scores${full ? ' full' : ''}`}>
      {data.boards.map((b) => {
        const rows = full ? b.rows : b.rows.slice(0, 5)
        const max = Math.max(b.majority || 0, ...b.rows.map((r) => r.won + r.leading), 1)
        return (
          <section key={b.id} className="sb" aria-label={b.title}>
            <div className="sb-head">
              <h2>
                <span className="sb-live" aria-hidden="true" /> {b.title}
              </h2>
              {b.totalSeats > 0 && (
                <span className="sb-count">
                  {b.kind === 'election' ? `${b.counted}/${b.totalSeats} ${labels.seats}` : ''}
                </span>
              )}
            </div>
            {b.note && <p className="sb-note">{b.note}</p>}
            {b.kind === 'election' && (
              <div className="sb-cols" aria-hidden="true">
                <span />
                <span>{labels.won}</span>
                <span>{labels.leading}</span>
                <span>{labels.total}</span>
              </div>
            )}
            {rows.map((r) => {
              const total = r.won + r.leading
              return (
                <div key={r.label + r.short} className="sb-row">
                  <div className="sb-name">
                    <i style={{ background: r.color }} />
                    <b>{hi ? r.label : r.short || r.label}</b>
                    {hi && r.short && r.short !== r.label && <small>{r.short}</small>}
                  </div>
                  {b.kind === 'election' && <span>{r.won}</span>}
                  {b.kind === 'election' && <span>{r.leading}</span>}
                  <strong>{total}</strong>
                  <div className="sb-bar">
                    <u style={{ width: `${Math.min(100, (total / max) * 100)}%`, background: r.color }} />
                    {b.kind === 'election' && b.majority > 0 && <em style={{ left: `${Math.min(100, (b.majority / max) * 100)}%` }} />}
                  </div>
                </div>
              )
            })}
            <p className="sb-foot">
              {b.kind === 'election' && b.majority > 0 && (
                <>
                  {labels.majority}: <b>{b.majority}</b> ·{' '}
                </>
              )}
              {labels.updated} {time(b.updatedAt, hi)} · {b.official ? labels.sourceEci : labels.sourceDesk}
              {b.kind === 'election' && b.declared < (b.totalSeats || Infinity) ? ` · ${labels.provisional}` : ''}
            </p>
            {!full && (
              <a className="sb-more" href={`${hi ? '' : '/en'}/scores`}>
                {b.kind === 'election' ? labels.seatFind : labels.all} →
              </a>
            )}
            {full && b.kind === 'election' && <SeatFinder boardId={b.id} hi={hi} labels={labels} />}
          </section>
        )
      })}
      {matches.length > 0 && (
        <section className="sb" aria-label={labels.cricket}>
          <div className="sb-head">
            <h2>🏏 {labels.cricket}</h2>
          </div>
          <div className="mt-list">
            {matches.map((m) => (
              <article key={m.id} className="mt">
                <div className="mt-top">
                  <span className={`mt-tag ${m.live ? 'live' : ''}`}>{m.live ? labels.live : m.ended ? labels.result : labels.upcoming}</span>
                  <small>
                    {m.type}
                    {m.venue ? ` · ${m.venue}` : ''}
                  </small>
                </div>
                {m.teams.map((t) => (
                  <div key={t.name} className="mt-team">
                    <b>{hi ? t.hi : t.name}</b>
                    <strong>{t.score || '—'}</strong>
                  </div>
                ))}
                {m.status && <p className="mt-status">{m.status}</p>}
                {full && m.updates.length > 0 && (
                  <details open={m.live}>
                    <summary>{labels.updates}</summary>
                    <ol className="mt-ups">
                      {m.updates.map((u) => (
                        <li key={u.at + u.text}>
                          <time>{time(u.at, hi)}</time> {u.text}
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
              </article>
            ))}
          </div>
          {!full && (
            <a className="sb-more" href={`${hi ? '' : '/en'}/scores`}>
              {labels.all} →
            </a>
          )}
        </section>
      )}
    </div>
  )
}
