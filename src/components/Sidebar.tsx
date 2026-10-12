import Link from 'next/link'
import { getSettings, getTrending } from '@/lib/queries'
import { getLang, t } from '@/lib/i18n'
import { articlePath } from '@/lib/utils'
import { AdSlot } from './AdSlot'
import { SectionHead } from './Cards'

export async function Sidebar() {
  const [trending, s, lang] = await Promise.all([getTrending(8), getSettings(), getLang()])
  return (
    <aside className="aside">
      {trending.length > 0 && (
        <section className="box trend">
          <SectionHead title={t(lang, 'trending')} icon="🔥" />
          <ol>
            {trending.map((a: any) => (
              <li key={a.id}>
                <Link href={articlePath(a, lang)}>{a.title}</Link>
              </li>
            ))}
          </ol>
        </section>
      )}
      {(s?.whatsappChannel || s?.instagram || s?.youtube) && (
        <div className="follow">
          <h3>{t(lang, 'followTitle')}</h3>
          <p>{t(lang, 'followText')}</p>
          <div className="links">
            {s.whatsappChannel && (
              <a className="btn btn-wa btn-sm" href={s.whatsappChannel} target="_blank" rel="noopener noreferrer">
                {t(lang, 'whatsapp')}
              </a>
            )}
            {s.instagram && (
              <a className="btn btn-ghost btn-sm" href={s.instagram} target="_blank" rel="noopener noreferrer">
                Instagram
              </a>
            )}
            {s.youtube && (
              <a className="btn btn-ghost btn-sm" href={s.youtube} target="_blank" rel="noopener noreferrer">
                YouTube
              </a>
            )}
          </div>
        </div>
      )}
      <div className="aside-sticky">
        <AdSlot pos="sidebar" />
      </div>
    </aside>
  )
}
