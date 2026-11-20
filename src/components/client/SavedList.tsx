'use client'
import { useEffect, useState } from 'react'
import { readSaved, SAVED_KEY, type Saved } from './SaveButton'

/** The reader's saved stories (kept in this browser). */
export function SavedList({ labels }: { labels: { empty: string; remove: string; clear: string } }) {
  const [list, setList] = useState<Saved[] | null>(null)
  useEffect(() => setList(readSaved()), [])
  const write = (next: Saved[]) => {
    setList(next)
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(next))
    } catch {
      /* ignore */
    }
  }
  if (!list) return null
  if (!list.length) return <p className="city-note">{labels.empty}</p>
  return (
    <div>
      {list.map((a) => (
        <div key={a.id} className="saved-row">
          <a href={a.href} className="row-card">
            <div>
              <h3>{a.title}</h3>
            </div>
            {a.img && (
              <div className="thumb">
                <img src={a.img} alt="" loading="lazy" decoding="async" width={320} height={180} />
              </div>
            )}
          </a>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => write(list.filter((x) => x.id !== a.id))}>
            ✕ {labels.remove}
          </button>
        </div>
      ))}
      <button type="button" className="btn btn-ghost" style={{ marginTop: 14 }} onClick={() => write([])}>
        {labels.clear}
      </button>
    </div>
  )
}
