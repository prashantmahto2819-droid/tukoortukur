'use client'
import { useAllFormFields, useFormModified } from '@payloadcms/ui'
import { reduceFieldsToValues } from 'payload/shared'
import { useEffect, useState } from 'react'

type Target = { id: string; label?: string; kind?: string; enabled?: boolean }
type Row = { article_id: number; target_label: string; status: string; error?: string; at: string; title?: string }

const API = '/api/globals/social-relay'

/** Test buttons for each saved channel/group + the last 30 auto-posts with a "send again" button. */
export function RelayTools() {
  // targets come straight from the form on this page (no extra fetch, updates as rows are added)
  const [fields] = useAllFormFields()
  const modified = useFormModified()
  const targets: Target[] = ((reduceFieldsToValues(fields, true) as any)?.targets || []).filter((t: Target) => t?.id)
  const [rows, setRows] = useState<Row[]>([])
  const [msg, setMsg] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState('')
  const [bull, setBull] = useState<any>(null)

  const load = async () => {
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
      <h3>👥 Team WhatsApp — test</h3>
      <div className="td-relay-row">
        <button
          type="button"
          className="btn btn--style-secondary btn--size-small"
          disabled={!!busy}
          onClick={async () => {
            setBusy('staff')
            const r = await fetch(`${API}/staff-test`, { method: 'POST', credentials: 'include' }).then((x) => x.json()).catch(() => null)
            setMsg((m) => ({ ...m, staff: r?.ok ? `✅ ${r.message}` : `❌ ${r?.message || r?.error || 'Jawab nahi aaya'}` }))
            setBusy('')
          }}
        >
          {busy === 'staff' ? '⏳ Bhej rahe hain…' : '📲 Mujhe test WhatsApp bhejein'}
        </button>
        <span>{msg.staff || 'Aapke apne Mobile number par ek test sandesh jaayega (pehle upar Save dabayein).'}</span>
      </div>
      <h3>🧪 Test</h3>
      {!targets.length && <p>Upar &quot;Add Channel / Group&quot; se jodein aur <b>Save</b> dabayein.</p>}
      {targets.length > 0 && modified && <p>⚠️ Badlaav save nahi hue — test se pehle upar <b>Save</b> dabayein.</p>}
      {targets.map((t) => (
        <div key={t.id} className="td-relay-row">
          <button type="button" className="btn btn--style-secondary btn--size-small" disabled={busy === t.id || modified} onClick={() => test(t)}>
            Test bhejein → {t.label || t.kind}
          </button>
          <span>{msg[t.id]}</span>
        </div>
      ))}
      <h3>🗞️ Roz ka bulletin</h3>
      <div className="td-relay-row">
        <button
          type="button"
          className="btn btn--style-secondary btn--size-small"
          disabled={busy === 'bp'}
          onClick={async () => {
            setBusy('bp')
            const r = await fetch(`${API}/bulletin`, { credentials: 'include' }).then((x) => x.json()).catch(() => null)
            setBull(r)
            setBusy('')
          }}
        >
          👁️ Abhi ka bulletin dekhein (bheja nahi jaayega)
        </button>
        <button
          type="button"
          className="btn btn--style-secondary btn--size-small"
          disabled={busy === 'bs' || modified}
          onClick={async () => {
            if (!window.confirm('Bulletin abhi sabhi chune hue channel/group mein chala jaayega. Bhejein?')) return
            setBusy('bs')
            const r = await fetch(`${API}/bulletin`, { method: 'POST', credentials: 'include' }).then((x) => x.json()).catch(() => null)
            const sent = r?.sent || []
            setMsg((m) => ({
              ...m,
              bs: !r ? '❌ Nahi bheja ja saka' : !r.count ? 'Pichhle 24 ghante mein koi khabar nahi — bulletin nahi bana' : !sent.length ? '❌ Kisi channel par "bulletin" tick nahi hai' : sent.map((x: any) => `${x.ok ? '✅' : '❌'} ${x.target}${x.error ? ': ' + x.error : x.status === 'pending' ? ' (Vivid Relay approval mein)' : ''}`).join(' · '),
            }))
            setBusy('')
            load()
          }}
        >
          📤 Abhi bhejein
        </button>
        <span>{msg.bs}</span>
      </div>
      {bull && (
        <div className="td-relay-bull">
          <small>
            {bull.enabled ? `🟢 Chalu — roz ${bull.times?.join(', ') || '—'} baje` : '⚪ Apne aap bhejna band hai (upar tick karke Save karein)'}
            {' · '}Jaayega: {bull.targets?.length ? bull.targets.join(', ') : 'koi channel nahi chuna'}
            {bull.last ? ` · Pichhla: ${bull.last}` : ''}
          </small>
          <pre>{bull.text || 'Pichhle 24 ghante mein koi publish khabar nahi hai.'}</pre>
        </div>
      )}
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
                  {r.article_id < 0 ? <b>Roz ka bulletin</b> : <a href={`/admin/collections/articles/${r.article_id}`}>{r.title || `#${r.article_id}`}</a>}
                  {r.error && <div className="td-relay-err">{r.error}</div>}
                  {msg[`a${r.article_id}`] && <div>{msg[`a${r.article_id}`]}</div>}
                </td>
                <td>{new Date(r.at).toLocaleString('hi-IN', { timeZone: 'Asia/Kolkata' })}</td>
                <td>
                  {r.article_id > 0 && (
                    <button type="button" className="btn btn--style-secondary btn--size-small" disabled={busy === `a${r.article_id}`} onClick={() => resend(r.article_id)}>
                      Dobara
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
