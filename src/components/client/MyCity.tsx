'use client'
import { useEffect, useState } from 'react'

type Place = { name: string; en: string; cg: boolean }
type Item = { id: number; title: string; href: string; img: string | null; alt: string; cat: string; at: string }
type Labels = { sendNews: string; title: string; choose: string; pick: string; change: string; empty: string; more: string; cg: string; other: string; loading: string }
const KEY = 'tt-city'

const ago = (iso: string, hi: boolean) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 3600) return hi ? `${Math.max(1, Math.floor(s / 60))} मिनट पहले` : `${Math.max(1, Math.floor(s / 60))} min ago`
  if (s < 86400) return hi ? `${Math.floor(s / 3600)} घंटे पहले` : `${Math.floor(s / 3600)} hr ago`
  return hi ? `${Math.floor(s / 86400)} दिन पहले` : `${Math.floor(s / 86400)} days ago`
}

/**
 * 📍 "आपके शहर की खबरें" on the home page. The reader picks a city / district once; it is remembered
 * only in their own browser (no account, nothing sent except the place name to fetch the list).
 */
export function MyCity({ lang, places, labels }: { lang: 'hi' | 'en'; places: Place[]; labels: Labels }) {
  const [city, setCity] = useState('')
  const [items, setItems] = useState<Item[] | null>(null)
  const [picking, setPicking] = useState(false)
  const hi = lang === 'hi'
  const show = (p: Place) => (hi ? p.name : p.en)

  useEffect(() => {
    try {
      const v = localStorage.getItem(KEY) || ''
      if (places.some((p) => p.name === v)) setCity(v)
    } catch {
      /* storage blocked */
    }
  }, [places])

  useEffect(() => {
    if (!city) return
    let live = true
    setItems(null)
    fetch(`/api/articles/city?place=${encodeURIComponent(city)}&lang=${lang}`)
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((j) => live && setItems(j.items || []))
      .catch(() => live && setItems([]))
    return () => {
      live = false
    }
  }, [city, lang])

  const choose = (v: string) => {
    setCity(v)
    setPicking(false)
    try {
      if (v) localStorage.setItem(KEY, v)
      else localStorage.removeItem(KEY)
    } catch {
      /* ignore */
    }
  }

  const current = places.find((p) => p.name === city)
  const select = (
    <select className="city-select" value={city} onChange={(e) => choose(e.target.value)} aria-label={labels.choose}>
      <option value="">{labels.pick}</option>
      <optgroup label={labels.cg}>
        {places.filter((p) => p.cg).map((p) => (
          <option key={p.name} value={p.name}>
            {show(p)}
          </option>
        ))}
      </optgroup>
      <optgroup label={labels.other}>
        {places.filter((p) => !p.cg).map((p) => (
          <option key={p.name} value={p.name}>
            {show(p)}
          </option>
        ))}
      </optgroup>
    </select>
  )

  return (
    <section className="my-city" aria-label={labels.title}>
      <div className="sec-head">
        <h2>
          <span className="ico" aria-hidden="true">📍</span>
          {current ? `${show(current)} ${hi ? 'की खबरें' : 'news'}` : labels.title}
        </h2>
        {current && !picking && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPicking(true)}>
            {labels.change}
          </button>
        )}
      </div>
      {(!current || picking) && (
        <div className="city-pick">
          <span>{labels.choose}</span>
          {select}
        </div>
      )}
      {current && items === null && <p className="city-note">{labels.loading}</p>}
      {current && items && items.length === 0 && <p className="city-note">{labels.empty}</p>}
      {current && items && items.length > 0 && (
        <div>
          {items.map((a) => (
            <a key={a.id} href={a.href} className="row-card">
              <div>
                <h3>{a.title}</h3>
                <div className="meta">
                  {a.cat && <span className="pill">{a.cat}</span>}
                  <time dateTime={a.at}>{ago(a.at, hi)}</time>
                </div>
              </div>
              {a.img && (
                <div className="thumb">
                  <img src={a.img} alt={a.alt} loading="lazy" decoding="async" width={320} height={180} />
                </div>
              )}
            </a>
          ))}
          <a className="city-more" href={`${hi ? '' : '/en'}/search?q=${encodeURIComponent(hi ? current.name.split('-')[0] : current.en.split('-')[0])}`}>
            {labels.more} →
          </a>
        </div>
      )}
      <a className="city-send" href={`${hi ? '' : '/en'}/send-news`}>
        📨 {labels.sendNews} →
      </a>
    </section>
  )
}
