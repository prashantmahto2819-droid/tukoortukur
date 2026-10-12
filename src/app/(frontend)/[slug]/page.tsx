import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AdSlot } from '@/components/AdSlot'
import { LeadCard, RowCard, StoryGrid } from '@/components/Cards'
import { JsonLd } from '@/components/JsonLd'
import { RichText } from '@/components/RichText'
import { Sidebar } from '@/components/Sidebar'
import { getPayload } from '@/lib/payload'
import { getAllCategories, getCategoryBySlug, getChildCategories, listByCategory, listStories } from '@/lib/queries'
import { absUrl } from '@/lib/utils'

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }

/** One URL level serves both categories (/sports) and static pages (/about). */
const getPage = async (slug: string) => {
  const payload = await getPayload()
  const res = await payload.find({ collection: 'pages', where: { slug: { equals: slug } }, limit: 1, depth: 1 })
  return (res.docs[0] as any) || null
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params
  const { page } = await searchParams
  const cat = await getCategoryBySlug(slug)
  if (cat) {
    const title = cat.seo?.metaTitle || `${cat.name} समाचार — ${cat.nameEn || cat.name} News in Hindi`
    const description =
      cat.seo?.metaDescription || cat.description || `${cat.name} से जुड़ी ताज़ा ख़बरें, अपडेट और वायरल न्यूज़ हिंदी में।`
    const n = Number(page) || 1
    return {
      title: n > 1 ? `${title} — पेज ${n}` : title,
      description,
      alternates: { canonical: n > 1 ? `/${slug}?page=${n}` : `/${slug}` },
      robots: cat.seo?.noIndex ? { index: false } : undefined,
      openGraph: { title, description, url: absUrl(`/${slug}`) },
    }
  }
  const p = await getPage(slug)
  if (p) return { title: p.seo?.metaTitle || p.title, description: p.seo?.metaDescription, alternates: { canonical: `/${slug}` } }
  return {}
}

export default async function SlugPage({ params, searchParams }: Props) {
  const { slug } = await params
  const { page } = await searchParams
  const cat = await getCategoryBySlug(slug)

  if (!cat) {
    const p = await getPage(slug)
    if (!p) notFound()
    return (
      <div className="wrap article" style={{ padding: '24px 16px 40px' }}>
        <h1>{p.title}</h1>
        <RichText data={p.content} />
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
  const [first, ...rest] = list.docs
  const style = { ['--sec' as any]: cat.color || undefined } as any

  return (
    <>
      <div className="cat-hero" style={style}>
        <div className="wrap">
          <nav className="crumbs" aria-label="breadcrumb">
            <Link href="/">होम</Link>
            <span aria-hidden="true">›</span>
            {parent && (
              <>
                <Link href={`/${parent.slug}`}>{parent.name}</Link>
                <span aria-hidden="true">›</span>
              </>
            )}
            <span>{cat.name}</span>
          </nav>
          <h1>
            {cat.icon && <span aria-hidden="true">{cat.icon} </span>}
            {cat.name}
          </h1>
          {cat.description && <p>{cat.description}</p>}
          {children.length > 0 && (
            <div className="chips">
              {children.map((c) => (
                <Link key={c.id} href={`/${c.slug}`}>
                  {c.name}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="wrap grid-main" style={style}>
        <div>
          {!first && <p className="empty">इस श्रेणी में अभी कोई ख़बर नहीं है।</p>}
          {first && pageNum === 1 && <LeadCard a={first} />}
          {stories.length > 0 && (
            <section>
              <h2 className="sr-only">वेब स्टोरीज़</h2>
              <StoryGrid stories={stories.slice(0, 4)} />
            </section>
          )}
          <div style={{ marginTop: 18 }}>
            {(pageNum === 1 ? rest : list.docs).map((a, i) => (
              <div key={a.id}>
                <RowCard a={a} showCat={a.category?.id !== cat.id} />
                {i === 4 && <AdSlot pos="feed" />}
              </div>
            ))}
          </div>
          <nav className="pager" aria-label="पेज">
            {list.hasPrevPage ? <Link href={`/${slug}?page=${pageNum - 1}`}>पिछला पेज</Link> : <span />}
            {list.hasNextPage && <Link href={`/${slug}?page=${pageNum + 1}`}>अगला पेज</Link>}
          </nav>
        </div>
        <Sidebar />
      </div>

      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'होम', item: absUrl('/') },
            ...(parent ? [{ '@type': 'ListItem', position: 2, name: parent.name, item: absUrl(`/${parent.slug}`) }] : []),
            { '@type': 'ListItem', position: parent ? 3 : 2, name: cat.name, item: absUrl(`/${cat.slug}`) },
          ],
        }}
      />
    </>
  )
}

