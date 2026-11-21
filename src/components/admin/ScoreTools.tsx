'use client'
import { useDocumentInfo, useFormModified } from '@payloadcms/ui'
import { useState } from 'react'

/** Buttons on a scorecard: read the ECI page now, or paste the table copied from it; plus cricket status. */
export function ScoreTools() {
  const { id } = useDocumentInfo()
  const modified = useFormModified()
  const [text, setText] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState('')
  const [cric, setCric] = useState<any>(null)
  const [seatText, setSeatText] = useState('')
  const [seatMsg, setSeatMsg] = useState('')
  const call = async (key: string, path: string, body?: unknown) => {
    setBusy(key)
    setMsg('')
    const r = await fetch(`/api/scoreboards/${path}`, { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
      .then((x) => x.json())
      .catch((e) => ({ error: String(e) }))
    setBusy('')
    return r
  }
  return (
    <div className="td-relay">
      <h3>🗳️ Election Commission se aankde</h3>
      {!id && <p>Pehle upar Sheershak likhkar <b>Save</b> dabayein — phir yahan button aayenge.</p>}
      {id && (
        <>
          {modified && <p>⚠️ Badlaav save nahi hue — pehle <b>Save</b> dabayein.</p>}
          <div className="td-relay-row">
            <button
              type="button"
              className="btn btn--style-secondary btn--size-small"
              disabled={!!busy || modified}
              onClick={async () => {
                const r = await call('r', `${id}/refresh`)
                setMsg(r.ok ? `✅ ${r.rows} party ke aankde aa gaye — page reload karein` : `❌ ${r.error || 'Nahi ho saka'}`)
              }}
            >
              {busy === 'r' ? '⏳ La rahe hain…' : '🔄 ECI link se abhi laayein'}
            </button>
            <span>{msg}</span>
          </div>
          <p style={{ margin: '10px 0 4px' }}>
            <b>Ya table paste karein:</b> ECI ke &quot;Party Wise Results&quot; page par table select karke copy karein aur yahan chipkaayein (har line: Party, Won, Leading, Total).
          </p>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} style={{ width: '100%', fontFamily: 'monospace', fontSize: 13 }} placeholder={'Bharatiya Janata Party - BJP\t207\t0\t207\nIndian National Congress - INC\t2\t0\t2'} />
          <div className="td-relay-row">
            <button
              type="button"
              className="btn btn--style-secondary btn--size-small"
              disabled={!!busy || modified || text.trim().length < 8}
              onClick={async () => {
                const r = await call('p', `${id}/paste`, { text })
                setMsg(r.ok ? `✅ ${r.rows} party ke aankde bhar gaye — page reload karein` : `❌ ${r.error || 'Nahi ho saka'}`)
                if (r.ok) setText('')
              }}
            >
              {busy === 'p' ? '⏳' : '📋 Paste se aankde bharein'}
            </button>
          </div>
        </>
      )}
      {id && (
        <>
          <h3>🔎 Seat-dar-seat nateeje (&quot;apni seat khojein&quot;)</h3>
          <p style={{ margin: '0 0 6px' }}>
            Upar party-wise link ho to seat-wise pages bhi usi se aate hain (apne aap chalu ho to har ~6 minute). ECI roke to &quot;Constituency Wise&quot; page ki table ek-ek page copy karke yahan chipkaate jaayein — sab judte jaayenge.
          </p>
          <div className="td-relay-row">
            <button
              type="button"
              className="btn btn--style-secondary btn--size-small"
              disabled={!!busy || modified}
              onClick={async () => {
                const r = await call('s', `${id}/refresh-seats`)
                setSeatMsg(r.ok ? `✅ ${r.seats} seat ke nateeje aa gaye` : `❌ ${r.error || 'Nahi ho saka'}`)
              }}
            >
              {busy === 's' ? '⏳ La rahe hain… (1 minute tak lag sakta hai)' : '🔄 ECI se sabhi seatein laayein'}
            </button>
            <span>{seatMsg}</span>
          </div>
          <div className="td-relay-row">
            <button
              type="button"
              className="btn btn--style-secondary btn--size-small"
              disabled={!!busy}
              onClick={async () => {
                const r = await call('h', `${id}/hindi-names`)
                setSeatMsg(r.error && !r.made ? `❌ ${r.error}` : `✅ ${r.made} naam Hindi mein bane${r.left ? ` · ${r.left} seat baaki — dobara dabayein` : ' · sab ho gaye'}`)
              }}
            >
              {busy === 'h' ? '⏳ Hindi naam ban rahe hain…' : '🔤 Seat / ummeedvaar ke naam Hindi mein (AI)'}
            </button>
            <button
              type="button"
              className="btn btn--style-secondary btn--size-small"
              disabled={!!busy}
              onClick={async () => {
                await call('hc', `${id}/hindi-clear`)
                setSeatMsg('Hindi naam hata diye — site par English naam dikhenge')
              }}
            >
              ✖ Hindi naam hataayein
            </button>
          </div>
          <p style={{ margin: '0 0 6px', fontSize: 13 }}>Hindi naam AI likhta hai — /scores par 5-10 naam jaanch lein; galat lagein to &quot;hataayein&quot; dabakar English par laut aayein.</p>
          <textarea value={seatText} onChange={(e) => setSeatText(e.target.value)} rows={4} style={{ width: '100%', fontFamily: 'monospace', fontSize: 13 }} placeholder={'ALIPURDUARS\t12\tPARITOSH DAS\tBharatiya Janata Party\tSUMAN KANJILAL\tAll India Trinamool Congress\t70420\t24/24\tResult Declared'} />
          <div className="td-relay-row">
            <button
              type="button"
              className="btn btn--style-secondary btn--size-small"
              disabled={!!busy || seatText.trim().length < 20}
              onClick={async () => {
                const r = await call('sp', `${id}/paste-seats`, { text: seatText })
                setSeatMsg(r.ok ? `✅ ${r.added} seat judi — ab kul ${r.total}` : `❌ ${r.error || 'Nahi ho saka'}`)
                if (r.ok) setSeatText('')
              }}
            >
              {busy === 'sp' ? '⏳' : '📋 Seat ki table paste karein'}
            </button>
            <button
              type="button"
              className="btn btn--style-secondary btn--size-small"
              disabled={!!busy}
              onClick={async () => {
                if (!window.confirm('Is scorecard ki sabhi seat-wise jaankari hata dein?')) return
                await call('sc', `${id}/paste-seats`, { clear: true })
                setSeatMsg('Seat-wise jaankari hata di gayi')
              }}
            >
              🗑️ Seatein khaali karein
            </button>
          </div>
        </>
      )}
      <h3>🏏 Cricket live score</h3>
      <div className="td-relay-row">
        <button type="button" className="btn btn--style-secondary btn--size-small" disabled={!!busy} onClick={async () => setCric(await call('c', 'cricket-refresh'))}>
          {busy === 'c' ? '⏳' : 'Cricket ki sthiti dekhein / abhi laayein'}
        </button>
      </div>
      {cric && (
        <div className="td-relay-bull">
          <small>
            {cric.skipped && !cric.ok ? `⚪ Band hai: ${cric.skipped}. Cloudflare mein secret CRICKET_API_KEY daalne par chalu hoga.` : cric.ok ? `🟢 Chalu — ${cric.list?.length || 0} match${cric.hits ? ` · aaj ke API calls: ${cric.hits}` : ''}` : `❌ ${cric.error}`}
          </small>
          {cric.list?.length > 0 && <pre>{cric.list.join('\n')}</pre>}
        </div>
      )}
    </div>
  )
}
