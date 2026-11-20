import Link from 'next/link'
import { CookieSettingsLink } from './client/CookieSettingsLink'
import { getFooterPages, getMenuCategories, getSettings } from '@/lib/queries'
import { getLang, lp, t } from '@/lib/i18n'
import { mediaOf } from '@/lib/utils'
import { SOCIAL } from './Icons'
import { Logo } from './Logo'

/** "@handle" from a profile URL, for the social strip. */
const handleOf = (url: string) => {
  try {
    const seg = new URL(url).pathname.split('/').filter(Boolean)
    const last = seg[seg.length - 1] || ''
    return last ? `@${last.replace(/^@/, '')}` : new URL(url).hostname
  } catch {
    return url
  }
}

export async function Footer() {
  const [s, cats, pages, lang] = await Promise.all([getSettings(), getMenuCategories(), getFooterPages(), getLang()])
  const social = (
    [
      ['instagram', s?.instagram],
      ['youtube', s?.youtube],
      ['facebook', s?.facebook],
      ['whatsapp', s?.whatsappChannel],
      ['x', s?.x],
      ['telegram', s?.telegram],
      ['googlenews', s?.googleNews],
    ] as [string, string | undefined][]
  ).filter(([, url]) => url) as [string, string][]

  return (
    <footer className="site-footer">
      {social.length > 0 && (
        <div className="foot-social">
          <div className="wrap">
            <ul>
              {social.map(([key, url]) => (
                <li key={key}>
                  <a href={url} target="_blank" rel="noopener noreferrer" aria-label={key}>
                    <span className="ic" style={{ background: SOCIAL[key].bg }} aria-hidden="true">
                      {SOCIAL[key].glyph}
                    </span>
                    {key === 'whatsapp' ? t(lang, 'whatsapp') : key === 'googlenews' ? 'Google News' : handleOf(url)}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <div className="foot-main">
        <div className="wrap">
          <div className="foot-grid">
            <div>
              <Logo src={mediaOf(s?.logo)?.url} en={s?.siteName || undefined} href={lp(lang, '/')} />
              <p style={{ marginTop: 12 }}>{s?.tagline}</p>
              {s?.editorName && (
                <p className="legal-line">
                  {t(lang, 'editor')}: {s.editorName}
                </p>
              )}
              {s?.publisherName && (
                <p className="legal-line">
                  {t(lang, 'publisher')}: {s.publisherName}
                </p>
              )}
              {s?.grievance?.name && (
                <p className="legal-line">
                  {t(lang, 'grievanceOfficer')}: {s.grievance.name}
                  {s.grievance.email && (
                    <>
                      {' '}
                      — <a href={`mailto:${s.grievance.email}`}>{s.grievance.email}</a>
                    </>
                  )}
                </p>
              )}
            </div>
            <div>
              <h2 className="foot-h">{t(lang, 'categories')}</h2>
              <ul className="links" style={{ gridTemplateColumns: '1fr 1fr' }}>
                {cats.map((c) => (
                  <li key={c.id}>
                    <Link href={lp(lang, `/${c.slug}`)}>{c.name}</Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="foot-h">{t(lang, 'info')}</h2>
              <ul className="links">
                {pages.map((p) => (
                  <li key={p.id}>
                    <Link href={lp(lang, `/${p.slug}`)}>{p.title}</Link>
                  </li>
                ))}
                <li>
                  <Link href={lp(lang, '/latest')}>{t(lang, 'latest')}</Link>
                </li>
                <li>
                  <Link href={lp(lang, '/live')}>{t(lang, 'liveTitle')}</Link>
                </li>
                <li>
                  <Link href={lp(lang, '/team')}>{t(lang, 'team')}</Link>
                </li>
                <li>
                  <Link href={lp(lang, '/aaj')}>🗓️ {lang === 'hi' ? 'आज: पंचांग, मौसम, भाव' : 'Today: panchang, weather, rates'}</Link>
                </li>
                <li>
                  <Link href={lp(lang, '/fact-check')}>✅ {lang === 'hi' ? 'फ़ैक्ट चेक' : 'Fact check'}</Link>
                </li>
                <li>
                  <Link href={lp(lang, '/rashifal')}>🔮 {lang === 'hi' ? 'आज का राशिफल' : "Today's rashifal"}</Link>
                </li>
                <li>
                  <Link href={lp(lang, '/epaper')}>📰 {lang === 'hi' ? 'ई-पेपर' : 'E-paper'}</Link>
                </li>
                <li>
                  <Link href={lp(lang, '/city')}>📍 {lang === 'hi' ? 'अपने शहर की खबरें' : 'News by city'}</Link>
                </li>
                <li>
                  <Link href={lp(lang, '/jobs')}>🎓 {t(lang, 'jobsTitle')}</Link>
                </li>
                <li>
                  <Link href={lp(lang, '/photos')}>📸 {t(lang, 'photosTitle')}</Link>
                </li>
                <li>
                  <Link href={lp(lang, '/scores')}>📊 {t(lang, 'scoresTitle')}</Link>
                </li>
                <li>
                  <Link href={lp(lang, '/send-news')}>{t(lang, 'sendNews')}</Link>
                </li>
                <li>
                  <Link href={lp(lang, '/saved')}>🔖 {t(lang, 'savedList')}</Link>
                </li>
                <li>
                  <Link href={lp(lang, '/grievance')}>{t(lang, 'grievance')}</Link>
                </li>
                <li>
                  <Link href={lp(lang, '/advertise')}>{t(lang, 'advertise')}</Link>
                </li>
                <li>
                  <Link href={lp(lang, '/write-for-us')}>{t(lang, 'writeForUs')}</Link>
                </li>
                <li>
                  <Link href={lp(lang, '/columns')}>{t(lang, 'columnsTitle')}</Link>
                </li>
                <li>
                  <a href="/feed.xml">RSS Feed</a>
                </li>
                <li>
                  <Link href={lp(lang, '/subscribe')}>📩 {t(lang, 'subscribe')}</Link>
                </li>
                <li>
                  <CookieSettingsLink label={lang === 'en' ? 'Cookie settings' : 'कुकी सेटिंग'} />
                </li>
                <li>
                  <a href="/admin/login" rel="nofollow">
                    🔐 {t(lang, 'staffLogin')}
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <p className="copy">
            © {new Date().getFullYear()} {s?.siteName || 'Tukoor Tukur'}. {t(lang, 'rights')}
          </p>
        </div>
      </div>
    </footer>
  )
}
