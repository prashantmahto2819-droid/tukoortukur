import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { AdSlot } from '@/components/AdSlot'
import { JsonLd } from '@/components/JsonLd'
import { RichText } from '@/components/RichText'
import { Sidebar } from '@/components/Sidebar'
import { AutoRefresh } from '@/components/client/AutoRefresh'
import { ShareBar } from '@/components/client/ShareBar'
import { getPayload } from '@/lib/payload'
import { absUrl, catOf, imgSrc, imgSrcSet, mediaOf } from '@/lib/utils'
import { alternatesFor, formatDate, formatTime, getLang, lp, t } from '@/lib/i18n'

type Props = { params: Promise<{ slug: string }> }

const getLive = cache(async (slug: string) => {
  const payload = await getPayload()
  const res = await payload.find({
    collection: 'live-blogs',
    where: { and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }] },
    limit: 1,
    depth: 1,
    locale: await getLang(),
  })
  return (res.docs[0] as any) || null
})

const sortedUpdates = (l: any) =>
  [...(l.updates || [])].sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [l, lang] = await Promise.all([getLive((await params).slug), getLang()])
  if (!l) return {}
  const img = mediaOf(l.heroImage)
  return {
    title: `${l.isLive && !/live/i.test(l.title) ? 'LIVE: ' : ''}${l.title}`,
    description: l.summary,
    alternates: alternatesFor(lang, `/live/${l.slug}`),
    openGraph: { siteName: 'Tukoor Tukur', locale: lang === 'en' ? 'en_IN' : 'hi_IN', type: 'article', title: l.title, description: l.summary, images: img ? [absUrl(img.url)] : undefined },
    twitter: { card: 'summary_large_image', title: l.title, description: l.summary, images: img ? [absUrl(img.url)] : undefined },
  }
}

export default async function LivePage({ params }: Props) {
  const [l, lang] = await Promise.all([getLive((await params).slug), getLang()])
  if (!l) notFound()
  const updates = sortedUpdates(l)
  const cat = catOf(l.category)
  const url = absUrl(lp(lang, `/live/${l.slug}`))
  const hero = mediaOf(l.heroImage)

  return (
    <div className="wrap grid-main">
      <article className="article">
        <nav className="crumbs" aria-label="breadcrumb">
          <Link href={lp(lang, '/')}>{t(lang, 'home')}</Link>
          {cat && (
            <>
              <span aria-hidden="true">›</span>
              <Link href={lp(lang, `/${cat.slug}`)}>{cat.name}</Link>
            </>
          )}
        </nav>
        <h1>
          {l.isLive && <span className="badge-live">● LIVE </span>}
          {l.title}
        </h1>
        <p className="dek">{l.summary}</p>
        <div className="meta" style={{ marginBottom: 14 }}>
          <span>
            {t(lang, 'lastUpdate')}: {formatDate(l.updatedAt, lang)}
          </span>
          {l.isLive && <span>{t(lang, 'autoRefresh')}</span>}
        </div>
        {hero && (
          <div className="thumb" style={{ marginBottom: 20 }}>
            <img src={imgSrc(l.heroImage, 1200) || hero.url} srcSet={imgSrcSet(l.heroImage, [480, 800, 1200])} sizes="(min-width: 1000px) 820px, 100vw" alt={hero.alt} width={hero.width} height={hero.height} fetchPriority="high" />
          </div>
        )}
        <ShareBar
          url={url}
          title={l.title}
          labels={{ share: t(lang, 'share'), copyLink: t(lang, 'copyLink'), copied: t(lang, 'copied') }}
        />

        <ol className="live-list">
          {updates.map((u: any, i: number) => {
            const img = mediaOf(u.image)
            return (
              <li key={u.id || i} className={`live-item${u.isKey ? ' key' : ''}`} id={`u-${u.id}`}>
                <time dateTime={u.time}>{formatTime(u.time, lang)}</time>
                {u.headline && <h2>{u.headline}</h2>}
                <RichText data={u.body} />
                {img && <img src={imgSrc(u.image, 800) || img.url} alt={img.alt} width={img.width} height={img.height} loading="lazy" style={{ borderRadius: 8, marginTop: 8, height: 'auto' }} />}
                {i === 2 && <AdSlot pos="inArticle" />}
              </li>
            )
          })}
        </ol>
        {updates.length === 0 && <p className="empty">{t(lang, 'firstUpdate')}</p>}
        {l.isLive && <AutoRefresh seconds={30} />}

        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'LiveBlogPosting',
            headline: l.title,
            description: l.summary,
            url,
            coverageStartTime: l.publishedAt,
            ...(l.isLive ? {} : { coverageEndTime: l.updatedAt }),
            dateModified: l.updatedAt,
            image: hero ? [absUrl(hero.url)] : undefined,
            liveBlogUpdate: updates.slice(0, 20).map((u: any) => ({
              '@type': 'BlogPosting',
              headline: u.headline || l.title,
              datePublished: u.time,
              url: `${url}#u-${u.id}`,
            })),
          }}
        />
      </article>
      <Sidebar />
    </div>
  )
}
