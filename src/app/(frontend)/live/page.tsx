import type { Metadata } from 'next'
import Link from 'next/link'
import { Sidebar } from '@/components/Sidebar'
import { alternatesFor, formatDate, getLang, lp, t } from '@/lib/i18n'
import { listAllLive } from '@/lib/queries'
import { imgSrc, mediaOf } from '@/lib/utils'

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  return { title: t(lang, 'liveTitle'), description: t(lang, 'liveIntro'), alternates: alternatesFor(lang, '/live') }
}

/** Index of live blogs — running ones first. */
export default async function LiveIndex() {
  const [lang, all] = await Promise.all([getLang(), listAllLive(40)])
  const list = [...all.filter((l) => l.isLive), ...all.filter((l) => !l.isLive)]
  return (
    <div className="wrap grid-main">
      <div>
        <header className="page-head">
          <h1>🔴 {t(lang, 'liveTitle')}</h1>
          <p>{t(lang, 'liveIntro')}</p>
        </header>
        <div className="live-list">
          {list.map((l) => {
            const img = mediaOf(l.heroImage)
            return (
              <Link key={l.id} href={lp(lang, `/live/${l.slug}`)} className="live-item">
                {img && <img src={imgSrc(l.heroImage, 480)} alt="" width={240} height={135} loading="lazy" />}
                <div>
                  <span className={l.isLive ? 'tag-live' : 'tag-ended'}>
                    {l.isLive ? (
                      <>
                        <span className="dot" aria-hidden="true" /> {t(lang, 'live')}
                      </>
                    ) : (
                      t(lang, 'ended')
                    )}
                  </span>
                  <h2>{l.title}</h2>
                  {l.summary && <p>{l.summary}</p>}
                  <time dateTime={l.updatedAt}>
                    {t(lang, 'lastUpdate')}: {formatDate(l.updatedAt, lang)}
                  </time>
                </div>
              </Link>
            )
          })}
          {!list.length && <p className="empty">{t(lang, 'firstUpdate')}</p>}
        </div>
      </div>
      <Sidebar />
    </div>
  )
}
