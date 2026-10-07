import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="wrap empty" style={{ textAlign: 'center', padding: '60px 16px' }}>
      <h1 style={{ fontSize: 30, color: 'var(--ink)' }}>यह पेज नहीं मिला</h1>
      <p>हो सकता है लिंक बदल गया हो या ख़बर हटा दी गई हो।</p>
      <p>
        <Link href="/" style={{ color: 'var(--link)', fontWeight: 700 }}>
          होमपेज पर जाएँ
        </Link>{' '}
        या{' '}
        <Link href="/search" style={{ color: 'var(--link)', fontWeight: 700 }}>
          ख़बर खोजें
        </Link>
      </p>
    </div>
  )
}
