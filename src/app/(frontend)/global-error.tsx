'use client'

/** Last-resort page if even the site layout fails to render. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="hi">
      <body style={{ fontFamily: 'system-ui, sans-serif', textAlign: 'center', padding: '80px 16px', color: '#0e1a2b' }}>
        <img src="/logo.png" alt="Tukoor Tukur" width={200} style={{ margin: '0 auto 24px', display: 'block' }} />
        <h1 style={{ fontSize: 28 }}>कुछ गड़बड़ हो गई · Something went wrong</h1>
        <p>कृपया थोड़ी देर बाद फिर कोशिश करें। Please try again in a moment.</p>
        <p style={{ marginTop: 20 }}>
          <button type="button" onClick={() => reset()} style={{ padding: '10px 22px', borderRadius: 999, border: 0, background: '#0a4ba0', color: '#fff', fontWeight: 700 }}>
            फिर से कोशिश करें
          </button>{' '}
          <a href="/" style={{ marginLeft: 8, color: '#0a4ba0', fontWeight: 700 }}>
            होमपेज
          </a>
        </p>
      </body>
    </html>
  )
}
