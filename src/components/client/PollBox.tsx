'use client'
import { useEffect, useState } from 'react'

type Poll = { id: number; question: string; options: { id: string; label: string; votes: number }[]; total: number }
type Labels = Record<'title' | 'vote' | 'votes' | 'thanks' | 'already' | 'error', string>

/** 📊 "आपकी राय": the newest open poll. Nothing is shown when there is no poll. */
export function PollBox({ labels }: { labels: Labels }) {
  const [poll, setPoll] = useState<Poll | null>(null)
  const [pick, setPick] = useState('')
  const [voted, setVoted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    fetch('/api/polls/active')
      .then((r) => r.json())
      .then((j) => {
        if (!j.poll) return
        setPoll(j.poll)
        try {
          if (localStorage.getItem(`tt-poll-${j.poll.id}`)) setVoted(true)
        } catch {
          /* storage blocked */
        }
      })
      .catch(() => undefined)
  }, [])

  if (!poll) return null

  const vote = async () => {
    if (!pick || busy) return
    setBusy(true)
    try {
      const r = await fetch(`/api/polls/${poll.id}/vote`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ optionId: pick }) })
      const j = await r.json()
      if (j.poll) setPoll(j.poll)
      if (r.ok) {
        setVoted(true)
        setMsg(j.already ? labels.already : labels.thanks)
        try {
          localStorage.setItem(`tt-poll-${poll.id}`, '1')
        } catch {
          /* ignore */
        }
      } else setMsg(labels.error)
    } catch {
      setMsg(labels.error)
    }
    setBusy(false)
  }

  return (
    <section className="poll" aria-label={labels.title}>
      <div className="poll-tag">📊 {labels.title}</div>
      <h2>{poll.question}</h2>
      {!voted ? (
        <>
          <div className="poll-opts">
            {poll.options.map((o) => (
              <label key={o.id} className={pick === o.id ? 'on' : ''}>
                <input type="radio" name={`poll-${poll.id}`} value={o.id} checked={pick === o.id} onChange={() => setPick(o.id)} />
                {o.label}
              </label>
            ))}
          </div>
          <button type="button" className="btn" onClick={vote} disabled={!pick || busy}>
            {labels.vote}
          </button>
        </>
      ) : (
        <div className="poll-res">
          {poll.options.map((o) => {
            const pct = poll.total ? Math.round((o.votes / poll.total) * 100) : 0
            return (
              <div key={o.id} className="poll-bar">
                <i style={{ width: `${pct}%` }} />
                <span>{o.label}</span>
                <b>{pct}%</b>
              </div>
            )
          })}
          <small>
            {poll.total} {labels.votes}
          </small>
        </div>
      )}
      {msg && <p className="poll-msg" role="status">{msg}</p>}
    </section>
  )
}
