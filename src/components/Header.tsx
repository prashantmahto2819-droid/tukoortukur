import Link from 'next/link'
import { getBreaking, getMenuCategories, getSettings } from '@/lib/queries'
import { articlePath, mediaOf } from '@/lib/utils'
import { Logo } from './Logo'

export async function Header() {
  const [settings, cats] = await Promise.all([getSettings(), getMenuCategories()])
  return (
    <header className="site-header">
      <div className="wrap head-row">
        <Logo src={mediaOf(settings?.logo)?.url} en={settings?.siteName || undefined} />
        <div className="head-actions">
          <Link href="/reels" className="icon-btn" aria-label="Reels">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="5" />
              <path d="M10 9l5 3-5 3z" fill="currentColor" />
            </svg>
          </Link>
          <Link href="/search" className="icon-btn" aria-label="खोजें">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
          </Link>
        </div>
      </div>
      <nav className="cat-nav" aria-label="श्रेणियाँ">
        <ul>
          <li>
            <Link href="/">होम</Link>
          </li>
          {cats.map((c) => (
            <li key={c.id}>
              <Link href={`/${c.slug}`}>{c.name}</Link>
            </li>
          ))}
          <li>
            <Link href="/web-stories">वेब स्टोरी</Link>
          </li>
          <li>
            <Link href="/reels">रील्स</Link>
          </li>
        </ul>
      </nav>
    </header>
  )
}

export async function Ticker() {
  const [settings, breaking] = await Promise.all([getSettings(), getBreaking()])
  const items: { text: string; href?: string }[] = [
    ...breaking.map((a: any) => ({ text: a.title, href: articlePath(a) })),
    ...((settings?.tickerItems as any[]) || []).map((t) => ({ text: t.text, href: t.link || undefined })),
  ]
  if (!items.length) return null
  const dur = `${Math.max(25, items.length * 9)}s`
  return (
    <div className="ticker" role="region" aria-label="ब्रेकिंग न्यूज़">
      <div className="wrap ticker-in">
        <span className="ticker-badge">
          <span className="dot" aria-hidden="true" />
          ब्रेकिंग
        </span>
        <div className="ticker-track">
          <div className="ticker-move" style={{ ['--dur' as any]: dur }}>
            {items.map((it, i) =>
              it.href ? (
                <Link key={i} href={it.href}>
                  {it.text}
                </Link>
              ) : (
                <span key={i}>{it.text}</span>
              ),
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
