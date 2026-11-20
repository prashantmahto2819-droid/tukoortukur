'use client'
import { useEffect, useRef, useState } from 'react'

type Labels = { listen: string; pause: string; resume: string; stop: string; speed: string; noVoice: string }
const SPEEDS = [1, 1.25, 1.5, 0.85]

/** Break the story into short sentences: long utterances get cut off in Chrome/Android. */
function chunks(text: string): string[] {
  const out: string[] = []
  for (const s of text.split(/(?<=[।.!?॥])\s+/)) {
    let rest = s.trim()
    while (rest.length > 190) {
      let cut = rest.lastIndexOf(',', 190)
      if (cut < 60) cut = rest.lastIndexOf(' ', 190)
      if (cut < 60) cut = 190
      out.push(rest.slice(0, cut + 1).trim())
      rest = rest.slice(cut + 1).trim()
    }
    if (rest) out.push(rest)
  }
  return out
}

/**
 * 🔊 "खबर सुनें": reads the story aloud with the phone's / browser's own voice
 * (no server, no cost). The paragraph being read is highlighted.
 */
export function ListenButton({ lang, labels }: { lang: 'hi' | 'en'; labels: Labels }) {
  const [ok, setOk] = useState(false)
  const [state, setState] = useState<'idle' | 'playing' | 'paused'>('idle')
  const [speed, setSpeed] = useState(1)
  const [msg, setMsg] = useState('')
  const queue = useRef<{ text: string; el: Element | null }[]>([])
  const pos = useRef(0)
  const speedRef = useRef(1)
  const run = useRef(0) // increases on every stop/restart so old callbacks are ignored

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return
    setOk(true)
    window.speechSynthesis.getVoices() // start loading the voice list
    const stopAll = () => {
      run.current++
      window.speechSynthesis.cancel()
    }
    window.addEventListener('pagehide', stopAll)
    return () => {
      window.removeEventListener('pagehide', stopAll)
      stopAll()
      mark(null)
    }
  }, [])

  const mark = (el: Element | null) => {
    document.querySelectorAll('.tt-reading').forEach((x) => x.classList.remove('tt-reading'))
    el?.classList.add('tt-reading')
  }

  const build = () => {
    const root = document.querySelector('article.article')
    if (!root) return []
    const els = root.querySelectorAll('h1, p.dek, .highlights li, .prose p, .prose h2, .prose h3, .prose li, .prose blockquote')
    const list: { text: string; el: Element | null }[] = []
    els.forEach((el) => {
      if (el.closest('figure, .embed, .ad-slot, aside')) return
      const text = (el.textContent || '').replace(/\s+/g, ' ').trim()
      if (text.length < 2) return
      for (const c of chunks(text)) list.push({ text: c, el })
    })
    return list
  }

  const speakFrom = (i: number) => {
    const synth = window.speechSynthesis
    const my = ++run.current
    synth.cancel()
    const next = (n: number) => {
      if (my !== run.current) return
      const item = queue.current[n]
      if (!item) {
        setState('idle')
        mark(null)
        pos.current = 0
        return
      }
      pos.current = n
      mark(item.el)
      const u = new SpeechSynthesisUtterance(item.text)
      const want = lang === 'hi' ? 'hi' : 'en'
      const voices = synth.getVoices()
      const v = voices.find((x) => x.lang?.toLowerCase().replace('_', '-') === (lang === 'hi' ? 'hi-in' : 'en-in')) || voices.find((x) => x.lang?.toLowerCase().startsWith(want))
      if (v) u.voice = v
      else if (voices.length && lang === 'hi') setMsg(labels.noVoice)
      u.lang = v?.lang || (lang === 'hi' ? 'hi-IN' : 'en-IN')
      u.rate = speedRef.current
      u.onend = () => next(n + 1)
      u.onerror = (e: any) => {
        if (my !== run.current || e?.error === 'canceled' || e?.error === 'interrupted') return
        setMsg(labels.noVoice)
        setState('idle')
        mark(null)
      }
      synth.speak(u)
    }
    next(i)
  }

  const play = () => {
    setMsg('')
    if (state === 'paused') {
      setState('playing')
      speakFrom(pos.current)
      return
    }
    queue.current = build()
    if (!queue.current.length) return
    setState('playing')
    speakFrom(0)
  }
  // pause = stop at this sentence and continue from it later (speechSynthesis.pause is unreliable on Android)
  const pause = () => {
    run.current++
    window.speechSynthesis.cancel()
    setState('paused')
  }
  const stop = () => {
    run.current++
    window.speechSynthesis.cancel()
    pos.current = 0
    setState('idle')
    mark(null)
  }
  const cycleSpeed = () => {
    const s = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]
    setSpeed(s)
    speedRef.current = s
    if (state === 'playing') speakFrom(pos.current)
  }

  if (!ok) return null
  return (
    <div className="listen" role="group" aria-label={labels.listen}>
      {state === 'playing' ? (
        <button type="button" className="listen-main on" onClick={pause}>
          <span aria-hidden="true">⏸</span> {labels.pause}
        </button>
      ) : (
        <button type="button" className="listen-main" onClick={play}>
          <span aria-hidden="true">🔊</span> {state === 'paused' ? labels.resume : labels.listen}
        </button>
      )}
      {state !== 'idle' && (
        <>
          <button type="button" className="listen-x" onClick={cycleSpeed} aria-label={labels.speed}>
            {speed}x
          </button>
          <button type="button" className="listen-x" onClick={stop} aria-label={labels.stop}>
            ⏹
          </button>
        </>
      )}
      {msg && <small className="listen-msg">{msg}</small>}
    </div>
  )
}
