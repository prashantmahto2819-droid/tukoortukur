'use client'
import { useEffect, useState } from 'react'

type Target = { id: string; label?: string; kind?: string; enabled?: boolean }
type Row = { article_id: number; target_label: string; status: string; error?: string; at: string; title?: string }

const API = '/api/globals/social-relay'

/** Test buttons for each saved channel/group + the last 30 auto-posts with a "send again" button. */
export function RelayTools() {
  const [targets, setTargets] = useState<Target[]>([])
  const [rows, setRows] = useState<Row[]>([])
  const [msg, setMsg] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState('')

  const load = async () => {
    const g = await fetch(`${API}?depth=0`, { credentials: 'include' }).then((r) => r.json()).catch(() => null)
    setTargets(g?.targets || [])
    const l = await fetch(`${API}/log`, { credentials: 'include' }).then((r) => r.json()).catch(() => null)
    setRows(l?.rows || [])
  }
  useEffect(() => {
    load()
  }, [])

  const test = async (t: Target) => {
    setBusy(t.id)
    setMsg((m) => ({ ...m, [t.id]: '…bhej rahe hain' }))
    const r = await fetch(`${API}/test`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ targetId: t.id }),
    })
      .then((x) => x.json())
      .catch((e) => ({ error: String(e) }))
    setMsg((m) => ({ ...m, [t.id]: r.ok ? `✅ ${r.message}` : `❌ ${r.error}` }))
    setBusy('')
  }

  const resend = async (id: number) => {
    setBusy(`a${id}`)
    const r = await fetch(`${API}/resend/${id}`, { method: 'POST', credentials: 'include' }).then((x) => x.json()).catch(() => null)
    const bad = (r?.results || []).filter((x: any) => !x.ok)
    setMsg((m) => ({ ...m, [`a${id}`]: r?.error ? `❌ ${r.error}` : bad.length ? `❌ ${bad.map((b: any) => `${b.target}: ${b.error}`).join(' · ')}` : '✅ dobara bhej diya' }))
    setBusy('')
    load()
  }

  return (
    <div className="td-relay">
      <h3>🧪 Test</h3>
      {!targets.length && <p>Upar channel/group jodkar pehle <b>Save</b> dabayein — phir yahan test button aayega.</p>}
      {targets.map((t) => (
        <div key={t.id} className="td-relay-row">
          <button type="button" className="btn btn--style-secondary btn--size-small" disabled={busy === t.id} onClick={() => test(t)}>
            Test bhejein → {t.label || t.kind}
          </button>
          <span>{msg[t.id]}</span>
        </div>
      ))}
      <h3>📜 Pichhle auto-post</h3>
      {!rows.length && <p>Abhi koi nahi.</p>}
      {rows.length > 0 && (
        <table className="td-relay-log">
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.article_id}-${r.target_label}-${r.at}`}>
                <td title={r.status}>{r.status === 'failed' ? '❌' : r.status === 'pending' ? '🕓 approval' : r.status === 'duplicate' ? '♻️ pehle bhi' : r.status === 'sending' ? '⏳' : '✅'}</td>
                <td>{r.target_label}</td>
                <td>
                  <a href={`/admin/collections/articles/${r.article_id}`}>{r.title || `#${r.article_id}`}</a>
                  {r.error && <div className="td-relay-err">{r.error}</div>}
                  {msg[`a${r.article_id}`] && <div>{msg[`a${r.article_id}`]}</div>}
                </td>
                <td>{new Date(r.at).toLocaleString('hi-IN', { timeZone: 'Asia/Kolkata' })}</td>
                <td>
                  <button type="button" className="btn btn--style-secondary btn--size-small" disabled={busy === `a${r.article_id}`} onClick={() => resend(r.article_id)}>
                    Dobara
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
