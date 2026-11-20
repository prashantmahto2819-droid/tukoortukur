import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { LeadCard, RowCard } from '@/components/Cards'
import { PLACE_LIST } from '@/lib/desk/flags'
import { alternatesFor, getLang, lp, t } from '@/lib/i18n'
import { listArticles } from '@/lib/queries'
import { absUrl, ROBOTS_FULL } from '@/lib/utils'

type Props = { params: Promise<{ place: string }>; searchParams: Promise<{ page?: string }> }
const PER_PAGE = 15

const find = (slug: string) => PLACE_LIST.find((p) => p.slug === slug.toLowerCase())
const where = (terms: string[]) => ({ or: terms.flatMap((w) => [{ location: { contains: w } }, { title: { contains: w } }, { excerpt: { contains: w } }]) })

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { place } = await params
  const { page } = await searchParams
  const lang = await getLang()
  const p = find(place)
  if (!p) return {}
  const n = Number(page) || 1
  const title = lang === 'hi' ? `${p.name} न्यूज़ — ${p.name} की ताज़ा खबरें (${p.en} News in Hindi)` : `${p.en} News — latest ${p.en} updates`
  const description =
    lang === 'hi'
      ? `${p.name} की आज की ताज़ा खबरें: अपराध, राजनीति, प्रशासन, शिक्षा, खेल और आपके मोहल्ले की हर बड़ी खबर — टुकूर टुकुर पर।`
      : `Today's latest news from ${p.en}: crime, politics, administration, education, sports and local updates on Tukoor Tukur.`
  const res = await listArticles({ where: where(p.terms), limit: 1 })
  const alt = alternatesFor(lang, `/city/${p.slug}`)
  return {
    title: n > 1 ? `${title} — ${n}` : title,
    description,
    alternates: n > 1 ? { ...alt, canonical: `${alt.canonical}?page=${n}` } : alt,
    // an empty city page is not worth indexing yet
    robots: res.totalDocs ? ROBOTS_FULL : { index: false, follow: true },
    openGraph: { siteName: 'Tukoor Tukur', locale: lang === 'en' ? 'en_IN' : 'hi_IN', type: 'website', title, description, url: absUrl(lp(lang, `/city/${p.slug}`)), images: ['/og-default.png'] },
  }
}

/** 📍 One page per city / district: every published story that names the place. */
export default async function CityPage({ params, searchParams }: Props) {
  const { place } = await params
  const { page } = await searchParams
  const lang = await getLang()
  const p = find(place)
  if (!p) notFound()
  const hi = lang === 'hi'
  const pageNum = Math.max(1, Number(page) || 1)
  const res = await listArticles({ where: where(p.terms), limit: PER_PAGE, page: pageNum })
  const name = hi ? p.name : p.en
  const others = PLACE_LIST.filter((x) => x.cg === p.cg && x.slug !== p.slug)
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: hi ? 'होम' : 'Home', item: absUrl(lp(lang, '/')) },
      { '@type': 'ListItem', position: 2, name: hi ? 'शहर' : 'Cities', item: absUrl(lp(lang, '/city')) },
      { '@type': 'ListItem', position: 3, name, item: absUrl(lp(lang, `/city/${p.slug}`)) },
    ],
  }
  return (
    <div className="wrap" style={{ padding: '22px 16px 44px', maxWidth: 980 }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <nav className="crumbs" aria-label="breadcrumb">
        <Link href={lp(lang, '/')}>{hi ? 'होम' : 'Home'}</Link> › <Link href={lp(lang, '/city')}>{hi ? 'शहर' : 'Cities'}</Link> › <span>{name}</span>
      </nav>
      <header className="page-head">
        <h1>📍 {hi ? `${name} की खबरें` : `${name} news`}</h1>
        <p>{hi ? `${name} और आसपास की ताज़ा खबरें।` : `Latest news from ${name} and around.`}</p>
      </header>
      {res.docs.length === 0 ? (
        <p className="city-note">
          {hi ? `अभी ${name} की कोई खबर नहीं है। आपके यहाँ कुछ हुआ है? ` : `No stories from ${name} yet. Something happened there? `}
          <Link href={lp(lang, '/send-news')}>{hi ? 'हमें खबर भेजें →' : 'Send us the news →'}</Link>
        </p>
      ) : (
        <>
          {pageNum === 1 && res.docs[0] && <LeadCard a={res.docs[0]} />}
          <div style={{ marginTop: 18 }}>
            {(pageNum === 1 ? res.docs.slice(1) : res.docs).map((a: any) => (
              <RowCard key={a.id} a={a} />
            ))}
          </div>
          <nav className="pager" aria-label={t(lang, 'page')}>
            {res.hasPrevPage ? (
              <Link className="btn btn-ghost" href={lp(lang, `/city/${p.slug}?page=${pageNum - 1}`)}>
                ← {t(lang, 'prev')}
              </Link>
            ) : (
              <span />
            )}
            {res.hasNextPage && (
              <Link className="btn" href={lp(lang, `/city/${p.slug}?page=${pageNum + 1}`)}>
                {t(lang, 'next')} →
              </Link>
            )}
          </nav>
          <p style={{ marginTop: 16 }}>
            <Link className="city-send" href={lp(lang, '/send-news')}>
              📨 {hi ? `${name} की खबर हमें भेजें` : `Send us news from ${name}`} →
            </Link>
          </p>
        </>
      )}
      <section style={{ marginTop: 26 }}>
        <h2 style={{ fontSize: 20 }}>{hi ? (p.cg ? 'छत्तीसगढ़ के और ज़िले' : 'और शहर') : p.cg ? 'More Chhattisgarh districts' : 'More cities'}</h2>
        <div className="city-chips">
          {others.map((x) => (
            <Link key={x.slug} href={lp(lang, `/city/${x.slug}`)}>
              {hi ? x.name : x.en}
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
