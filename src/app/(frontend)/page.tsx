import Link from 'next/link'
import { AdSlot } from '@/components/AdSlot'
import {
  CatBlock,
  ColumnCard,
  LeadCard,
  ReelStrip,
  RowCard,
  SectionHead,
  StoryCircles,
  StoryGrid,
  TrendingStrip,
} from '@/components/Cards'
import { Sidebar } from '@/components/Sidebar'
import { MyCity } from '@/components/client/MyCity'
import { PollBox } from '@/components/client/PollBox'
import { LiveScores } from '@/components/client/LiveScores'
import { TodayStrip } from '@/components/TodayStrip'
import { scoreLabels } from '@/lib/scoreLabels'
import { PLACE_LIST } from '@/lib/desk/flags'
import { SliderSlot, resolvePlaced } from '@/components/SliderSlot'
import { articlePath } from '@/lib/utils'
import { getLang, lp, t } from '@/lib/i18n'
import {
  getAllCategories,
  getFeatured,
  getLatest,
  getTrending,
  listArticles,
  listColumns,
  listLive,
  listReels,
  listStories,
} from '@/lib/queries'

/**
 * Homepage order:
 * stories → live → top stories (lead + 5) → trending strip → latest (+feed ad)
 * → reels band → category blocks (2 per row) → columns → web stories → footer ad
 */
export default async function HomePage() {
  const [featured, latest, stories, reels, live, cats, trending, columns, lang] = await Promise.all([
    getFeatured(5),
    getLatest(16),
    listStories(14),
    listReels(10),
    listLive(3),
    getAllCategories(),
    getTrending(6),
    listColumns(8),
    getLang(),
  ])

  // Stories already in the hero slider are not repeated in the lead / top list below it
  const hero = await resolvePlaced('home-top')
  const inSlider = new Set((hero?.slides || []).map((x) => x.href).filter(Boolean))
  const fresh = (a: any) => !inSlider.has(articlePath(a, lang))
  const pool = [...featured.docs.filter(fresh), ...latest.docs.filter(fresh)]
  // Lead = newest featured story, else newest story
  const lead = pool[0] || featured.docs[0] || latest.docs[0]
  const shown = new Set([lead?.id])
  const topSide = pool.filter((a) => !shown.has(a.id) && shown.add(a.id)).slice(0, 5)
  const latestRest = latest.docs.filter((a) => !shown.has(a.id) && fresh(a)).slice(0, 8)

  // Category blocks: top-level categories marked "show on home", each with its sub-categories' news
  const homeCats = cats.filter((c) => c.showOnHome && !c.parent).slice(0, 10)
  const catBlocks = (
    await Promise.all(
      homeCats.map(async (c) => {
        const childIds = cats.filter((x) => (typeof x.parent === 'object' ? x.parent?.id : x.parent) === c.id).map((x) => x.id)
        const res = await listArticles({ where: { category: { in: [c.id, ...childIds] } }, limit: 5 })
        return { cat: c, docs: res.docs }
      }),
    )
  ).filter((b) => b.docs.length)

  if (!lead) {
    return (
      <div className="wrap welcome">
        <h1>{t(lang, 'welcome')}</h1>
        <p>{t(lang, 'welcomeText')}</p>
        <p style={{ marginTop: 18 }}>
          <a href={lp(lang, '/columns')} className="btn">
            {t(lang, 'columnsTitle')}
          </a>
        </p>
      </div>
    )
  }

  // Two category blocks per row; an ad after every second row
  const rows: (typeof catBlocks)[] = []
  for (let i = 0; i < catBlocks.length; i += 2) rows.push(catBlocks.slice(i, i + 2))

  return (
    <>
      <div className="wrap">
        <h1 className="sr-only">{t(lang, 'homeH1')}</h1>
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
            <Link href={lp(lang, '/live')} className="live-all">
              {t(lang, 'allLive')} →
            </Link>
          </div>
        )}
        <SliderSlot place="home-top" priority />
        <LiveScores lang={lang} labels={scoreLabels(lang)} />
        <TodayStrip />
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

          <TrendingStrip items={trending} />

          <MyCity
            lang={lang}
            places={PLACE_LIST.map((p) => ({ name: p.name, en: p.en, slug: p.slug, cg: p.cg }))}
            labels={{
              title: t(lang, 'myCity'),
              sendNews: t(lang, 'sendNewsCity'),
              choose: t(lang, 'myCityChoose'),
              pick: t(lang, 'myCityPick'),
              change: t(lang, 'myCityChange'),
              empty: t(lang, 'myCityEmpty'),
              more: t(lang, 'myCityMore'),
              cg: t(lang, 'myCityCg'),
              other: t(lang, 'myCityOther'),
              loading: t(lang, 'loading'),
            }}
          />

          <PollBox
            labels={{
              title: t(lang, 'pollTitle'),
              vote: t(lang, 'pollVote'),
              votes: t(lang, 'pollVotes'),
              thanks: t(lang, 'pollThanks'),
              already: t(lang, 'pollAlready'),
              error: t(lang, 'pollError'),
            }}
          />

          {latestRest.length > 0 && (
            <section>
              <SectionHead title={t(lang, 'latest')} icon="⚡" href="/latest" />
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
        <Sidebar showLatest={false} showTrending={false} />
      </div>

      {reels.length > 0 && (
        <div className="dark-band">
          <div className="wrap">
            <SectionHead title={t(lang, 'reels')} icon="🎬" href="/reels" />
            <ReelStrip reels={reels} />
          </div>
        </div>
      )}

      <div className="wrap" style={{ paddingBottom: 24 }}>
        <SliderSlot place="home-middle" />
        {rows.map((row, i) => (
          <div key={row[0].cat.id}>
            <div className="cat-blocks">
              {row.map(({ cat, docs }) => (
                <CatBlock key={cat.id} cat={cat} docs={docs} />
              ))}
            </div>
            {i % 2 === 1 && <AdSlot pos="feed" />}
          </div>
        ))}

        {columns.length > 0 && (
          <section className="columns-band">
            <SectionHead title={t(lang, 'columnsTitle')} icon="🖋️" href="/columns" color="#475569" />
            <div className="col-grid">
              {columns.map((c) => (
                <ColumnCard key={c.id} col={c} />
              ))}
            </div>
          </section>
        )}

        {stories.length > 0 && (
          <section>
            <SectionHead title={t(lang, 'webStoriesTitle')} icon="📸" href="/web-stories" />
            <StoryGrid stories={stories.slice(0, 8)} />
          </section>
        )}

        <section className="write-cta">
          <div>
            <h2>✍️ {t(lang, 'writeForUs')}</h2>
            <p>{t(lang, 'writeForUsText')}</p>
          </div>
          <Link href={lp(lang, '/write-for-us')} className="btn">
            {t(lang, 'writeForUs')}
          </Link>
        </section>
      </div>
    </>
  )
}
