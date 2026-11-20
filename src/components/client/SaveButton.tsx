'use client'
import { useEffect, useState } from 'react'

export type Saved = { id: number; title: string; href: string; img?: string; at: string }
export const SAVED_KEY = 'tt-saved'

export const readSaved = (): Saved[] => {
  try {
    const v = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

/** 🔖 "बाद में पढ़ें": keeps the story in this browser only (no account, nothing sent anywhere). */
export function SaveButton({ item, labels, listHref }: { item: Omit<Saved, 'at'>; labels: { save: string; saved: string; list: string }; listHref: string }) {
  const [on, setOn] = useState(false)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    setOn(readSaved().some((x) => x.id === item.id))
    setReady(true)
  }, [item.id])
  const toggle = () => {
    try {
      const list = readSaved().filter((x) => x.id !== item.id)
      if (!on) list.unshift({ ...item, at: new Date().toISOString() })
      localStorage.setItem(SAVED_KEY, JSON.stringify(list.slice(0, 60)))
      setOn(!on)
    } catch {
      /* storage blocked */
    }
  }
  if (!ready) return null
  return (
    <span className="save-wrap">
      <button type="button" className={`save-btn${on ? ' on' : ''}`} onClick={toggle} aria-pressed={on}>
        <span aria-hidden="true">{on ? '🔖' : '📑'}</span> {on ? labels.saved : labels.save}
      </button>
      {on && (
        <a className="save-link" href={listHref}>
          {labels.list} →
        </a>
      )}
    </span>
  )
}
