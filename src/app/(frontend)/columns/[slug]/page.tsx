import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { RowCard } from '@/components/Cards'
import { Sidebar } from '@/components/Sidebar'
import { ArrowIcon } from '@/components/Icons'
import { alternatesFor, getLang, lp, t } from '@/lib/i18n'
import { getColumnBySlug, listArticles } from '@/lib/queries'
import { imgSrc, mediaOf } from '@/lib/utils'

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const [col, lang] = await Promise.all([getColumnBySlug(slug), getLang()])
  if (!col) return {}
  const writer = typeof col.columnist === 'object' ? col.columnist : null
  return {
    title: `${col.name}${writer ? ` — ${writer.name}` : ''} | ${t(lang, 'column')}`,
    description: col.tagline || col.description || undefined,
    alternates: alternatesFor(lang, `/columns/${col.slug}`),
  }
}

export default async function ColumnPage({ params, searchParams }: Props) {
  const { slug } = await params
  const page = Math.max(1, Number((await searchParams).page) || 1)
  const [col, lang] = await Promise.all([getColumnBySlug(slug), getLang()])
  if (!col) notFound()
  const list = await listArticles({ where: { column: { equals: col.id } }, page, limit: 15 })
  const writer = col.columnist && typeof col.columnist === 'object' ? col.columnist : null
  const face = mediaOf(writer?.photo) ? writer.photo : col.cover
  const img = mediaOf(face)

  return (
    <div className="wrap grid-main">
      <div>
        <nav className="crumbs" aria-label="breadcrumb">
          <Link href={lp(lang, '/')}>{t(lang, 'home')}</Link>
          <span aria-hidden="true">›</span>
          <Link href={lp(lang, '/columns')}>{t(lang, 'columns')}</Link>
        </nav>
        <header className="col-hero">
          {img && <img src={imgSrc(face, 320)} alt={writer?.name || col.name} width={120} height={120} />}
          <div>
            <span className="pill" style={{ ['--sec' as any]: '#475569' }}>
              🖋️ {t(lang, 'column')}
            </span>
            <h1>{col.name}</h1>
            {col.tagline && <p className="dek">{col.tagline}</p>}
            {writer && (
              <p className="col-by">
                <Link href={lp(lang, `/author/${writer.slug}`)}>{writer.name}</Link>
                {writer.designation && <span> · {writer.designation}</span>}
                {col.frequency && <span> · {col.frequency}</span>}
              </p>
            )}
          </div>
        </header>
        {col.description && <p className="col-desc">{col.description}</p>}

        {list.docs.map((a) => (
          <RowCard key={a.id} a={a} showCat={false} />
        ))}
        {!list.docs.length && <p className="empty">{t(lang, 'emptyAuthor')}</p>}
        <nav className="pager">
          {list.hasPrevPage ? (
            <Link className="btn btn-ghost" href={`?page=${page - 1}`}>
              <ArrowIcon dir="left" />
              {t(lang, 'prev')}
            </Link>
          ) : (
            <span />
          )}
          {list.hasNextPage && (
            <Link className="btn" href={`?page=${page + 1}`}>
              {t(lang, 'next')}
              <ArrowIcon />
            </Link>
          )}
        </nav>
        <p className="note">{t(lang, 'opinionNote')}</p>
      </div>
      <Sidebar />
    </div>
  )
}
