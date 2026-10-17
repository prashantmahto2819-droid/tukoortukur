import Link from 'next/link'
import { getLang, getPath, lp, t } from '@/lib/i18n'

const I = {
  home: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  latest: <path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
  reels: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M10 8.5v7l6-3.5z" />
    </>
  ),
  stories: (
    <>
      <rect x="6" y="3" width="12" height="18" rx="3" />
      <path d="M3 6v12M21 6v12" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </>
  ),
}

/** App-style bottom bar on phones: the 5 places readers go most. */
export async function BottomNav() {
  const [lang, path] = await Promise.all([getLang(), getPath()])
  const items: { href: string; key: keyof typeof I; label: string }[] = [
    { href: '/', key: 'home', label: t(lang, 'home') },
    { href: '/latest', key: 'latest', label: lang === 'en' ? 'Latest' : 'ताज़ा' },
    { href: '/reels', key: 'reels', label: t(lang, 'reels') },
    { href: '/web-stories', key: 'stories', label: lang === 'en' ? 'Stories' : 'स्टोरी' },
    { href: '/search', key: 'search', label: t(lang, 'search') },
  ]
  return (
    <nav className="bottom-nav" aria-label={lang === 'en' ? 'Quick links' : 'मुख्य लिंक'}>
      {items.map((it) => {
        const active = it.href === '/' ? path === '/' : path.startsWith(it.href)
        return (
          <Link key={it.key} href={lp(lang, it.href)} aria-current={active ? 'page' : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {I[it.key]}
            </svg>
            <span>{it.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
