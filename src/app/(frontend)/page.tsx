import Link from 'next/link'
import { AdSlot } from '@/components/AdSlot'
import { Card, LeadCard, ReelStrip, RowCard, SectionHead, StoryCircles } from '@/components/Cards'
import { Sidebar } from '@/components/Sidebar'
import { getLang, lp, t } from '@/lib/i18n'
import { getAllCategories, getFeatured, getLatest, listArticles, listLive, listReels, listStories } from '@/lib/queries'

export default async function HomePage() {
  const [featured, latest, stories, reels, live, cats, lang] = await Promise.all([
    getFeatured(5),
    getLatest(14),
    listStories(14),
    listReels(10),
    listLive(3),
    getAllCategories(),
    getLang(),
  ])

  // Lead = newest featured story, else newest story
  const lead = featured.docs[0] || latest.docs[0]
  const shown = new Set([lead?.id])
  const topSide = [...featured.docs.slice(1), ...latest.docs].filter((a) => !shown.has(a.id) && shown.add(a.id)).slice(0, 5)
  const latestRest = latest.docs.filter((a) => !shown.has(a.id)).slice(0, 8)

  const homeCats = cats.filter((c) => c.showOnHome && !c.parent).slice(0, 8)
  const catBlocks = await Promise.all(
    homeCats.map(async (c) => {
      const childIds = cats.filter((x) => (typeof x.parent === 'object' ? x.parent?.id : x.parent) === c.id).map((x) => x.id)
      const res = await listArticles({ where: { category: { in: [c.id, ...childIds] } }, limit: 4 })
      return { cat: c, docs: res.docs }
    }),
  )

  if (!lead) {
    return (
      <div className="wrap welcome">
        <h1>{t(lang, 'welcome')}</h1>
        <p>{t(lang, 'welcomeText')}</p>
        <p style={{ marginTop: 18 }}>
          <a href="/admin" className="btn">
            {t(lang, 'openAdmin')}
          </a>
        </p>
      </div>
    )
  }

  return (
    <>
      <div className="wrap">
        <StoryCircles stories={stories} />
        {live.length > 0 && (
          <div className="live-strip">
            {live.map((l) => (
              <Link key={l.id} href={lp(lang, `/live/${l.slug}`)} className="live-pill">
                <span className="tag">
                  <span className="dot" aria-hidden="true" />
                  {t(lang, 'live')}
                </span>
                {l.title}
              </Link>
            ))}
          </div>
        )}
        <AdSlot pos="header" />
      </div>

      <div className="wrap grid-main">
        <div>
          <section className="top-grid" aria-label={t(lang, 'topStories')}>
            <LeadCard a={lead} />
            <div className="side-list">
              {topSide.map((a) => (
                <RowCard key={a.id} a={a} />
              ))}
            </div>
          </section>

          {latestRest.length > 0 && (
            <section>
              <SectionHead title={t(lang, 'latest')} icon="⚡" />
              <div>
                {latestRest.map((a, i) => (
                  <div key={a.id}>
                    <RowCard a={a} />
                    {i === 3 && <AdSlot pos="feed" />}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
        <Sidebar />
      </div>

      {reels.length > 0 && (
        <div className="dark-band">
          <div className="wrap">
            <SectionHead title={t(lang, 'reels')} icon="🎬" href="/reels" />
            <ReelStrip reels={reels} />
          </div>
        </div>
      )}

      <div className="wrap" style={{ paddingBottom: 20 }}>
        {catBlocks
          .filter((b) => b.docs.length)
          .map(({ cat, docs }, i) => (
            <section key={cat.id}>
              <SectionHead title={cat.name} icon={cat.icon} color={cat.color} href={`/${cat.slug}`} />
              <div className="cards">
                {docs.map((a) => (
                  <Card key={a.id} a={a} showCat={false} />
                ))}
              </div>
              {i % 3 === 1 && <AdSlot pos="feed" />}
            </section>
          ))}
      </div>
    </>
  )
}
