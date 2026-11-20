import Link from 'next/link'
import { getBreaking, getMenuCategories, getSettings } from '@/lib/queries'
import { getLang, getPath, lp, t } from '@/lib/i18n'
import { articlePath, mediaOf } from '@/lib/utils'
import { PlayIcon, SearchIcon, UserIcon } from './Icons'
import { Logo } from './Logo'
import { TickerPause } from './client/TickerPause'
import { PushBell } from './client/Push'
import { ThemeToggle } from './client/ThemeToggle'

export const pushLabels = (lang: 'hi' | 'en') => ({
  on: t(lang, 'pushOn'),
  off: t(lang, 'pushOff'),
  ask: t(lang, 'pushAsk'),
  yes: t(lang, 'pushYes'),
  later: t(lang, 'pushLater'),
  blocked: t(lang, 'pushBlocked'),
  done: t(lang, 'pushDone'),
})

export async function Header() {
  const [settings, cats, lang, path] = await Promise.all([getSettings(), getMenuCategories(), getLang(), getPath()])
  // first part of the URL (e.g. "sports" for /sports or /sports/some-story) → highlight that menu item
  const section = path.split('/')[1] || ''
  return (
    <header className="site-header">
      <div className="wrap head-row">
        <Logo src={mediaOf(settings?.logo)?.url} en={settings?.siteName || undefined} href={lp(lang, '/')} priority />
        <div className="head-actions">
          <nav className="lang-switch" aria-label="Language / भाषा">
            <a href={lp('hi', path)} hrefLang="hi" lang="hi" aria-current={lang === 'hi'}>
              हिंदी
            </a>
            <a href={lp('en', path)} hrefLang="en" lang="en" aria-current={lang === 'en'}>
              EN
            </a>
          </nav>
          <Link href={lp(lang, '/reels')} className="btn btn-red btn-sm hide-sm">
            <PlayIcon />
            {t(lang, 'reels')}
          </Link>
          <Link href={lp(lang, '/search')} className="icon-btn" aria-label={t(lang, 'search')}>
            <SearchIcon />
          </Link>
          <ThemeToggle labels={{ dark: t(lang, 'themeDark'), light: t(lang, 'themeLight') }} />
          <PushBell lang={lang} labels={pushLabels(lang)} />
          <a href="/admin/login" className="login-btn" rel="nofollow" title={t(lang, 'staffLogin')}>
            <UserIcon />
            <span className="hide-sm">{t(lang, 'login')}</span>
          </a>
        </div>
      </div>
      <nav className="cat-nav" aria-label={t(lang, 'categories')}>
        <ul>
          <li>
            <Link href={lp(lang, '/')} aria-current={path === '/' ? 'page' : undefined}>
              {t(lang, 'home')}
            </Link>
          </li>
          {cats.map((c) => (
            <li key={c.id}>
              <Link href={lp(lang, `/${c.slug}`)} aria-current={section === c.slug ? 'page' : undefined}>
                {c.name}
              </Link>
            </li>
          ))}
          <li>
            <Link href={lp(lang, '/columns')} aria-current={section === 'columns' ? 'page' : undefined}>
              {t(lang, 'columns')}
            </Link>
          </li>
          <li>
            <Link href={lp(lang, '/web-stories')} aria-current={section === 'web-stories' ? 'page' : undefined}>
              {t(lang, 'webStories')}
            </Link>
          </li>
          <li>
            <Link href={lp(lang, '/reels')} aria-current={section === 'reels' ? 'page' : undefined}>
              {t(lang, 'reels')}
            </Link>
          </li>
        </ul>
      </nav>
    </header>
  )
}

export async function Ticker() {
  const [settings, breaking, lang] = await Promise.all([getSettings(), getBreaking(), getLang()])
  const items: { text: string; href?: string }[] = [
    ...breaking.map((a: any) => ({ text: a.title, href: articlePath(a, lang) })),
    // links typed in Site Settings like "/sports" get the /en prefix on the English site
    ...((settings?.tickerItems as any[]) || []).map((x) => ({
      text: x.text,
      href: x.link ? (x.link.startsWith('/') && !x.link.startsWith('//') ? lp(lang, x.link) : x.link) : undefined,
    })),
  ]
  if (!items.length) return null
  const dur = `${Math.max(25, items.length * 9)}s`
  return (
    <div className="ticker" role="region" aria-label={t(lang, 'breaking')}>
      <div className="wrap ticker-in">
        <span className="ticker-badge">
          <span className="dot" aria-hidden="true" />
          {t(lang, 'breaking')}
        </span>
        <TickerPause labels={{ pause: lang === 'en' ? 'Pause' : 'रोकें', play: lang === 'en' ? 'Play' : 'चलाएँ' }} />
        <div className="ticker-track">
          <div className="ticker-move" style={{ ['--dur' as any]: dur }}>
            {items.map((it, i) =>
              it.href ? (
                <Link key={i} href={it.href}>
                  {it.text}
                </Link>
              ) : (
                <a key={i}>{it.text}</a>
              ),
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
