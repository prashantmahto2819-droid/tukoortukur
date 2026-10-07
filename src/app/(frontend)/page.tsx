import Link from 'next/link'
import { AdSlot } from '@/components/AdSlot'
import { Card, LeadCard, ReelStrip, RowCard, SectionHead, StoryCircles } from '@/components/Cards'
import { Sidebar } from '@/components/Sidebar'
import { getAllCategories, getFeatured, getLatest, listArticles, listLive, listReels, listStories } from '@/lib/queries'

export default async function HomePage() {
  const [featured, latest, stories, reels, live, cats] = await Promise.all([
    getFeatured(5),
    getLatest(14),
    listStories(14),
    listReels(10),
    listLive(3),
    getAllCategories(),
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
      <div className="wrap empty">
        <h1>स्वागत है!</h1>
        <p>
          अभी कोई ख़बर प्रकाशित नहीं हुई है। <Link href="/admin">Admin panel</Link> में जाकर पहली ख़बर लिखें।
        </p>
      </div>
    )
  }

  return (
    <>
      <div className="wrap">
        <StoryCircles stories={stories} />
        {live.length > 0 && (
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', margin: '8px 0 4px' }}>
            {live.map((l) => (
              <Link key={l.id} href={`/live/${l.slug}`} style={{ fontWeight: 700 }}>
                <span className="badge-live">● LIVE</span> {l.title}
              </Link>
            ))}
          </div>
        )}
        <AdSlot pos="header" />
      </div>

      <div className="wrap grid-main">
        <div>
          <section className="top-grid" aria-label="मुख्य ख़बरें">
            <LeadCard a={lead} />
            <div className="side-list">
              {topSide.map((a) => (
                <RowCard key={a.id} a={a} />
              ))}
            </div>
          </section>

          <section>
            <SectionHead title="ताज़ा ख़बरें" icon="⚡" />
            <div>
              {latestRest.map((a, i) => (
                <div key={a.id}>
                  <RowCard a={a} />
                  {i === 3 && <AdSlot pos="feed" />}
                </div>
              ))}
            </div>
          </section>
        </div>
        <Sidebar />
      </div>

      {reels.length > 0 && (
        <div className="dark-band">
          <div className="wrap">
            <SectionHead title="रील्स" icon="🎬" href="/reels" />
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
