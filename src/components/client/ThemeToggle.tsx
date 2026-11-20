'use client'
import { useEffect, useState } from 'react'

/** 🌙 Dark / light switch. The choice is remembered in this browser; the page starts light. */
export function ThemeToggle({ labels }: { labels: { dark: string; light: string } }) {
  const [dark, setDark] = useState(false)
  useEffect(() => setDark(document.documentElement.dataset.theme === 'dark'), [])
  const flip = () => {
    const next = !dark
    setDark(next)
    if (next) document.documentElement.dataset.theme = 'dark'
    else delete document.documentElement.dataset.theme
    try {
      localStorage.setItem('tt-theme', next ? 'dark' : 'light')
    } catch {
      /* storage blocked */
    }
  }
  return (
    <button type="button" className="icon-btn theme-btn" onClick={flip} aria-label={dark ? labels.light : labels.dark} title={dark ? labels.light : labels.dark}>
      <span aria-hidden="true">{dark ? '☀️' : '🌙'}</span>
    </button>
  )
}
