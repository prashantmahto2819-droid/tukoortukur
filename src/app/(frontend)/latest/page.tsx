import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AdSlot } from '@/components/AdSlot'
import { RowCard } from '@/components/Cards'
import { Sidebar } from '@/components/Sidebar'
import { ArrowIcon } from '@/components/Icons'
import { alternatesFor, getLang, lp, t } from '@/lib/i18n'
import { listArticles } from '@/lib/queries'

type Props = { searchParams: Promise<{ page?: string }> }

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [lang, sp] = await Promise.all([getLang(), searchParams])
  const n = Math.max(1, Number(sp.page) || 1)
  const alt = alternatesFor(lang, '/latest')
  return {
    title: n > 1 ? `${t(lang, 'latest')} — ${t(lang, 'page')} ${n}` : t(lang, 'latestTitle'),
    description: t(lang, 'latestIntro'),
    alternates: n > 1 ? { ...alt, canonical: `${alt.canonical}?page=${n}` } : alt,
  }
}

/** All news, newest first, 20 per page. */
export default async function LatestPage({ searchParams }: Props) {
  const page = Math.max(1, Number((await searchParams).page) || 1)
  const [lang, list] = await Promise.all([getLang(), listArticles({ page, limit: 20 })])
  if (page > 1 && !list.docs.length) notFound()
  return (
    <div className="wrap grid-main">
      <div>
        <header className="page-head">
          <h1>⚡ {t(lang, 'latest')}</h1>
          <p>{t(lang, 'latestIntro')}</p>
        </header>
        {list.docs.map((a, i) => (
          <div key={a.id}>
            <RowCard a={a} />
            {i === 5 && <AdSlot pos="feed" />}
          </div>
        ))}
        {!list.docs.length && <p className="empty">{t(lang, 'emptyAuthor')}</p>}
        <nav className="pager" aria-label={t(lang, 'page')}>
          {list.hasPrevPage ? (
            <Link className="btn btn-ghost" href={lp(lang, `/latest${page - 1 > 1 ? `?page=${page - 1}` : ''}`)}>
              <ArrowIcon dir="left" />
              {t(lang, 'prev')}
            </Link>
          ) : (
            <span />
          )}
          {list.hasNextPage && (
            <Link className="btn" href={lp(lang, `/latest?page=${page + 1}`)}>
              {t(lang, 'next')}
              <ArrowIcon />
            </Link>
          )}
        </nav>
      </div>
      <Sidebar showLatest={false} />
    </div>
  )
}
