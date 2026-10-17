import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ColumnCard, RowCard, SectionHead } from '@/components/Cards'
import { Sidebar } from '@/components/Sidebar'
import { SliderSlot } from '@/components/SliderSlot'
import { ArrowIcon } from '@/components/Icons'
import { alternatesFor, getLang, lp, t } from '@/lib/i18n'
import { listColumns, listOpinion } from '@/lib/queries'

type Props = { searchParams: Promise<{ page?: string }> }

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [lang, sp] = await Promise.all([getLang(), searchParams])
  const n = Math.max(1, Number(sp.page) || 1)
  const alt = alternatesFor(lang, '/columns')
  return {
    title: n > 1 ? `${t(lang, 'columnsTitle')} — ${t(lang, 'page')} ${n}` : t(lang, 'columnsTitle'),
    description: t(lang, 'columnsIntro'),
    alternates: n > 1 ? { ...alt, canonical: `${alt.canonical}?page=${n}` } : alt,
  }
}

export default async function ColumnsPage({ searchParams }: Props) {
  const page = Math.max(1, Number((await searchParams).page) || 1)
  const [lang, cols, list] = await Promise.all([getLang(), listColumns(40), listOpinion(15, page)])
  if (page > 1 && !list.docs.length) notFound()
  return (
    <div className="wrap grid-main">
      <div>
        <header className="page-head">
          <h1>🖋️ {t(lang, 'columnsTitle')}</h1>
          <p>{t(lang, 'columnsIntro')}</p>
        </header>
        {page === 1 && <SliderSlot place="columns-top" />}

        {cols.length > 0 && page === 1 && (
          <section>
            <SectionHead title={t(lang, 'allColumns')} color="#475569" />
            <div className="col-grid">
              {cols.map((c) => (
                <ColumnCard key={c.id} col={c} />
              ))}
            </div>
          </section>
        )}

        <section>
          <SectionHead title={t(lang, 'latestColumns')} color="#475569" />
          {list.docs.map((a) => (
            <RowCard key={a.id} a={a} />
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
        </section>

        <p className="note">
          ✍️ {t(lang, 'writeForUsText')} <Link href={lp(lang, '/write-for-us')}>{t(lang, 'writeForUs')} →</Link>
        </p>
      </div>
      <Sidebar />
    </div>
  )
}
