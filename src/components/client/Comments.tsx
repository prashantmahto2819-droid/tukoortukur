'use client'
import { useEffect, useRef, useState } from 'react'

type C = { id: number; name: string; text: string; at: string; reply?: string }
type Labels = Record<'title' | 'none' | 'name' | 'text' | 'send' | 'sending' | 'thanks' | 'rules' | 'short' | 'link' | 'slow' | 'error' | 'reply', string>
const NAME_KEY = 'tt-comment-name'

/**
 * 💬 Reader comments. Loaded only when the reader scrolls here (keeps the story fast).
 * A new comment is NOT shown at once: an editor approves it first.
 */
export function Comments({ articleId, lang, labels }: { articleId: number; lang: 'hi' | 'en'; labels: Labels }) {
  const box = useRef<HTMLElement>(null)
  const [list, setList] = useState<C[] | null>(null)
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const [web, setWeb] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)

  useEffect(() => {
    try {
      setName(localStorage.getItem(NAME_KEY) || '')
    } catch {
      /* storage blocked */
    }
    const el = box.current
    if (!el) return
    const load = () =>
      fetch(`/api/comments/for/${articleId}`)
        .then((r) => r.json())
        .then((j) => setList(j.comments || []))
        .catch(() => setList([]))
    if (!('IntersectionObserver' in window)) {
      load()
      return
    }
    const io = new IntersectionObserver(
      (e) => {
        if (e.some((x) => x.isIntersecting)) {
          io.disconnect()
          load()
        }
      },
      { rootMargin: '400px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [articleId])

  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setMsg(null)
    try {
      const r = await fetch('/api/comments/post', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ articleId, name, text, website: web }),
      })
      const j = await r.json().catch(() => ({}))
      if (r.ok && j.ok) {
        setText('')
        setMsg({ ok: true, t: labels.thanks })
        try {
          localStorage.setItem(NAME_KEY, name.trim())
        } catch {
          /* ignore */
        }
      } else {
        setMsg({ ok: false, t: (labels as any)[j.error] || labels.error })
      }
    } catch {
      setMsg({ ok: false, t: labels.error })
    }
    setBusy(false)
  }

  const date = (iso: string) => new Date(iso).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <section className="comments" ref={box} aria-label={labels.title}>
      <h2>
        💬 {labels.title}
        {list && list.length > 0 ? ` (${list.length})` : ''}
      </h2>
      {list && list.length === 0 && <p className="c-none">{labels.none}</p>}
      {list && list.length > 0 && (
        <ul className="c-list">
          {list.map((c) => (
            <li key={c.id}>
              <div className="c-head">
                <strong>{c.name}</strong>
                <time dateTime={c.at}>{date(c.at)}</time>
              </div>
              <p>{c.text}</p>
              {c.reply && (
                <p className="c-reply">
                  <strong>{labels.reply}:</strong> {c.reply}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      <form className="c-form" onSubmit={send}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={labels.name} maxLength={40} required minLength={2} autoComplete="name" aria-label={labels.name} />
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={labels.text} maxLength={600} required minLength={5} rows={3} aria-label={labels.text} />
        {/* hidden from people; bots fill it and are ignored */}
        <input className="c-hp" tabIndex={-1} autoComplete="off" value={web} onChange={(e) => setWeb(e.target.value)} name="website" aria-hidden="true" />
        <div className="c-foot">
          <small>{labels.rules}</small>
          <button type="submit" className="btn" disabled={busy}>
            {busy ? labels.sending : labels.send}
          </button>
        </div>
        {msg && (
          <p className={msg.ok ? 'c-ok' : 'c-err'} role="status">
            {msg.t}
          </p>
        )}
      </form>
    </section>
  )
}
