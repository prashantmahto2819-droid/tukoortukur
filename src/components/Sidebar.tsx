import Link from 'next/link'
import { getLatest, getMenuCategories, getSettings, getTrending, listStories } from '@/lib/queries'
import { getLang, lp, t, timeAgo } from '@/lib/i18n'
import { articlePath, imgSrc, mediaOf } from '@/lib/utils'
import { AdSlot } from './AdSlot'
import { SectionHead } from './Cards'

/**
 * Right column on desktop (stacks below content on mobile):
 * ad → trending → follow → latest → web stories → categories → advertise → sticky ad
 */
export async function Sidebar({
  categoryId,
  showLatest = true,
  showTrending = true,
}: {
  categoryId?: number | string
  showLatest?: boolean
  showTrending?: boolean
}) {
  const [trending, s, lang, latest, stories, cats] = await Promise.all([
    showTrending ? getTrending(8) : Promise.resolve([] as any[]),
    getSettings(),
    getLang(),
    showLatest ? getLatest(6) : Promise.resolve({ docs: [] as any[] }),
    listStories(6),
    getMenuCategories(),
  ])

  return (
    <aside className="aside">
      <AdSlot pos="sidebarTop" categoryId={categoryId} />

      {showTrending && trending.length > 0 && (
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

      {latest.docs.length > 0 && (
        <section className="box">
          <SectionHead title={t(lang, 'latest')} icon="⚡" href="/latest" />
          <ul className="mini-list">
            {latest.docs.map((a: any) => {
              const img = mediaOf(a.heroImage)
              return (
                <li key={a.id}>
                  <Link href={articlePath(a, lang)}>
                    {img ? <img src={imgSrc(a.heroImage, 160)} alt="" loading="lazy" width={76} height={54} /> : <span />}
                    <span>
                      {a.title}
                      <time dateTime={a.publishedAt}>{timeAgo(a.publishedAt, lang)}</time>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {stories.length > 0 && (
        <section className="box mini-stories-box">
          <SectionHead title={t(lang, 'webStoriesTitle')} icon="📸" href="/web-stories" />
          <div className="mini-stories">
            {stories.slice(0, 6).map((st) => {
              const img = mediaOf(st.cover)
              return (
                <a key={st.id} href={lp(lang, `/web-stories/${st.slug}`)}>
                  {img && <img src={imgSrc(st.cover, 160)} alt="" loading="lazy" />}
                  <span>{st.title}</span>
                </a>
              )
            })}
          </div>
        </section>
      )}

      <section className="box cats-box">
        <SectionHead title={t(lang, 'categories')} icon="🗂️" />
        <div className="cat-cloud">
          {cats.map((c) => (
            <Link key={c.id} href={lp(lang, `/${c.slug}`)} style={c.color ? ({ ['--sec' as any]: c.color } as any) : undefined}>
              {c.icon ? `${c.icon} ` : ''}
              {c.name}
            </Link>
          ))}
        </div>
      </section>

      <Link href={lp(lang, '/advertise')} className="ad-cta">
        📣 {t(lang, 'advertiseCta')}
      </Link>

      <div className="aside-sticky">
        <AdSlot pos="sidebarSticky" categoryId={categoryId} />
      </div>
    </aside>
  )
}
