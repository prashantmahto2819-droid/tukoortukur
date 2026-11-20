'use client'
import { useEffect, useState } from 'react'

type Row = { label: string; short: string; won: number; leading: number; color: string }
type Board = { id: number; title: string; kind: string; note: string; totalSeats: number; majority: number; rows: Row[]; counted: number; declared: number; updatedAt: string; official: boolean }
type Match = { id: string; name: string; type: string; status: string; teams: { name: string; hi: string; score: string }[]; live: boolean; ended: boolean; venue?: string; updates: { at: string; text: string }[] }
type Labels = Record<'won' | 'leading' | 'total' | 'majority' | 'of' | 'seats' | 'updated' | 'sourceEci' | 'sourceDesk' | 'live' | 'result' | 'upcoming' | 'all' | 'none' | 'updates' | 'cricket' | 'provisional', string>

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
                {labels.all} →
              </a>
            )}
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
