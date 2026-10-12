import Link from 'next/link'
import { getFooterPages, getMenuCategories, getSettings } from '@/lib/queries'
import { Logo } from './Logo'
import { mediaOf } from '@/lib/utils'

export async function Footer() {
  const [s, cats, pages] = await Promise.all([getSettings(), getMenuCategories(), getFooterPages()])
  const social = [
    ['WhatsApp चैनल', s?.whatsappChannel],
    ['Instagram', s?.instagram],
    ['YouTube', s?.youtube],
    ['Facebook', s?.facebook],
    ['X', s?.x],
    ['Telegram', s?.telegram],
  ].filter(([, url]) => url) as [string, string][]

  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="foot-grid">
          <div>
            <Logo src={mediaOf(s?.logo)?.url} en={s?.siteName || undefined} />
            <p style={{ marginTop: 12 }}>{s?.tagline}</p>
            {social.length > 0 && (
              <ul style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 10 }}>
                {social.map(([label, url]) => (
                  <li key={label}>
                    <a href={url} target="_blank" rel="noopener noreferrer">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h4>श्रेणियाँ</h4>
            <ul style={{ gridTemplateColumns: '1fr 1fr' }}>
              {cats.map((c) => (
                <li key={c.id}>
                  <Link href={`/${c.slug}`}>{c.name}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4>जानकारी</h4>
            <ul>
              {pages.map((p) => (
                <li key={p.id}>
                  <Link href={`/${p.slug}`}>{p.title}</Link>
                </li>
              ))}
              <li>
                <a href="/feed.xml">RSS Feed</a>
              </li>
            </ul>
          </div>
        </div>
        <p className="copy">
          © {new Date().getFullYear()} {s?.siteName || 'Tukoor Tukur'}. सर्वाधिकार सुरक्षित।
        </p>
      </div>
    </footer>
  )
}
