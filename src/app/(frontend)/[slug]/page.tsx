import { convertLexicalToPlaintext } from '@payloadcms/richtext-lexical/plaintext'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { AdSlot } from '@/components/AdSlot'
import { LeadCard, RowCard, StoryGrid } from '@/components/Cards'
import { ArrowIcon } from '@/components/Icons'
import { JsonLd } from '@/components/JsonLd'
import { RichText } from '@/components/RichText'
import { PrivacyAddendum } from '@/components/PrivacyAddendum'
import { Sidebar } from '@/components/Sidebar'
import { SliderSlot } from '@/components/SliderSlot'
import { getPayload } from '@/lib/payload'
import { alternatesFor, getLang, lp, t } from '@/lib/i18n'
import { getAllCategories, getCategoryBySlug, getChildCategories, listByCategory, listStories } from '@/lib/queries'
import { absUrl, ROBOTS_FULL } from '@/lib/utils'

/** First ~155 characters of a page's text, for its Google description. */
const pagePlain = (content: any) => {
  try {
    const txt = convertLexicalToPlaintext({ data: content }).replace(/\s+/g, ' ').trim()
    return txt.length > 158 ? `${txt.slice(0, 155).replace(/\s+\S*$/, '')}…` : txt || undefined
  } catch {
    return undefined
  }
}

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }

/** One URL level serves both categories (/sports) and static pages (/about). */
const getPage = cache(async (slug: string) => {
  const payload = await getPayload()
  const res = await payload.find({
    collection: 'pages',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 1,
    locale: await getLang(),
  })
  return (res.docs[0] as any) || null
})

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params
  const { page } = await searchParams
  const lang = await getLang()
  const cat = await getCategoryBySlug(slug)
  if (cat) {
    const title =
      cat.seo?.metaTitle ||
      (lang === 'en' ? `${cat.name} News — latest ${cat.name} updates` : `${cat.name} समाचार — ${cat.nameEn || cat.name} News in Hindi`)
    const description = cat.seo?.metaDescription || cat.description || `${cat.name} ${t(lang, 'latestNewsIn')}`
    const n = Number(page) || 1
    const alt = alternatesFor(lang, `/${slug}`)
    return {
      title: n > 1 ? `${title} — ${t(lang, 'page')} ${n}` : title,
      description,
      alternates: n > 1 ? { ...alt, canonical: `${alt.canonical}?page=${n}` } : alt,
      robots: cat.seo?.noIndex ? { index: false } : ROBOTS_FULL,
      openGraph: { siteName: 'Tukoor Tukur', locale: lang === 'en' ? 'en_IN' : 'hi_IN', type: 'website', title, description, url: absUrl(lp(lang, `/${slug}`)), images: ['/og-default.png'] },
      twitter: { card: 'summary_large_image', title, description, images: ['/og-default.png'] },
    }
  }
  const p = await getPage(slug)
  if (p)
    return {
      title: p.seo?.metaTitle || p.title,
      description: p.seo?.metaDescription || pagePlain(p.content),
      alternates: alternatesFor(lang, `/${slug}`),
      robots: p.seo?.noIndex ? { index: false, follow: true } : ROBOTS_FULL,
    }
  return {}
}

export default async function SlugPage({ params, searchParams }: Props) {
  const { slug } = await params
  const { page } = await searchParams
  const lang = await getLang()
  const cat = await getCategoryBySlug(slug)

  if (!cat) {
    const p = await getPage(slug)
    if (!p) notFound()
    return (
      <div className="wrap article" style={{ padding: '26px 16px 44px', maxWidth: 820 }}>
        <h1>{p.title}</h1>
        <RichText data={p.content} />
        {/^privacy/.test(slug) && <PrivacyAddendum lang={lang} />}
      </div>
    )
  }

  const pageNum = Math.max(1, Number(page) || 1)
  const all = await getAllCategories()
  const parentId = typeof cat.parent === 'object' ? cat.parent?.id : cat.parent
  const parent = parentId ? all.find((c) => c.id === parentId) : null
  const [list, children, stories] = await Promise.all([
    listByCategory(cat, pageNum, 15),
    getChildCategories(cat.id),
    pageNum === 1 ? listStories(8, { category: { equals: cat.id } }) : Promise.resolve([]),
  ])
  if (pageNum > 1 && !list.docs.length) notFound()
  const [first, ...rest] = list.docs
  const style = { ['--sec' as any]: cat.color || undefined } as any

  return (
    <>
      <div className="cat-hero" style={style}>
        <div className="wrap">
          <nav className="crumbs" aria-label="breadcrumb">
            <Link href={lp(lang, '/')}>{t(lang, 'home')}</Link>
            <span aria-hidden="true">›</span>
            {parent && (
              <>
                <Link href={lp(lang, `/${parent.slug}`)}>{parent.name}</Link>
                <span aria-hidden="true">›</span>
              </>
            )}
            <span>{cat.name}</span>
          </nav>
          <h1>
            {cat.icon && <span aria-hidden="true">{cat.icon} </span>}
            {cat.name}
          </h1>
          {slug === 'jobs-education' && (
            <Link className="city-send" href={lp(lang, '/jobs')} style={{ marginTop: 10 }}>
              🎓 {t(lang, 'jobsTitle')} →
            </Link>
          )}
          {cat.description && <p>{cat.description}</p>}
          {children.length > 0 && (
            <div className="chips">
              {children.map((c) => (
                <Link key={c.id} href={lp(lang, `/${c.slug}`)}>
                  {c.name}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="wrap grid-main" style={style}>
        <div>
          {pageNum === 1 && <SliderSlot place="category-top" categoryId={cat.id} priority />}
          {!first && <p className="empty">{t(lang, 'emptyCat')}</p>}
          {first && pageNum === 1 && <LeadCard a={first} />}
          {stories.length > 0 && (
            <section style={{ marginTop: 26 }}>
              <h2 className="sr-only">{t(lang, 'webStoriesTitle')}</h2>
              <StoryGrid stories={stories.slice(0, 4)} />
            </section>
          )}
          <div style={{ marginTop: 18 }}>
            {(pageNum === 1 ? rest : list.docs).map((a, i) => (
              <div key={a.id}>
                <RowCard a={a} showCat={a.category?.id !== cat.id} />
                {i === 4 && <AdSlot pos="feed" categoryId={cat.id} />}
              </div>
            ))}
          </div>
          <nav className="pager" aria-label={t(lang, 'page')}>
            {list.hasPrevPage ? (
              <Link className="btn btn-ghost" href={lp(lang, `/${slug}?page=${pageNum - 1}`)}>
                <ArrowIcon dir="left" />
                {t(lang, 'prev')}
              </Link>
            ) : (
              <span />
            )}
            {list.hasNextPage && (
              <Link className="btn" href={lp(lang, `/${slug}?page=${pageNum + 1}`)}>
                {t(lang, 'next')}
                <ArrowIcon />
              </Link>
            )}
          </nav>
        </div>
        <Sidebar categoryId={cat.id} />
      </div>

      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: t(lang, 'home'), item: absUrl(lp(lang, '/')) },
            ...(parent ? [{ '@type': 'ListItem', position: 2, name: parent.name, item: absUrl(lp(lang, `/${parent.slug}`)) }] : []),
            { '@type': 'ListItem', position: parent ? 3 : 2, name: cat.name, item: absUrl(lp(lang, `/${cat.slug}`)) },
          ],
        }}
      />
    </>
  )
}
