'use client'
import { useEffect } from 'react'

/** Friendly page (inside the normal header/footer) when something on the server fails. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('PAGE_ERROR', error?.digest || error?.message)
  }, [error])
  const en = typeof document !== 'undefined' && document.documentElement.lang === 'en'
  return (
    <div className="wrap welcome">
      <h1>{en ? 'Something went wrong' : 'कुछ गड़बड़ हो गई'}</h1>
      <p>{en ? 'Please try again in a moment.' : 'कृपया थोड़ी देर बाद फिर कोशिश करें।'}</p>
      <p style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 18 }}>
        <button type="button" className="btn" onClick={() => reset()}>
          {en ? 'Try again' : 'फिर से कोशिश करें'}
        </button>
        <a href={en ? '/en' : '/'} className="btn btn-ghost">
          {en ? 'Go to homepage' : 'होमपेज पर जाएँ'}
        </a>
      </p>
      {error?.digest && <p className="note" style={{ marginTop: 18 }}>Ref: {error.digest}</p>}
    </div>
  )
}
