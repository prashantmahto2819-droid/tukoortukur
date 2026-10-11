import type { Metadata } from 'next'
import { RowCard } from '@/components/Cards'
import { SearchIcon } from '@/components/Icons'
import { getLang, lp, t } from '@/lib/i18n'
import { listArticles } from '@/lib/queries'

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  return { title: t(lang, 'searchTitle'), robots: { index: false, follow: true } }
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const lang = await getLang()
  const q = ((await searchParams).q || '').trim().slice(0, 80)
  const results = q
    ? await listArticles({
        where: { or: [{ title: { like: q } }, { excerpt: { like: q } }] },
        limit: 30,
      })
    : null

  return (
    <div className="wrap" style={{ padding: '24px 16px 44px', maxWidth: 840 }}>
      <h1 style={{ fontSize: 30, color: 'var(--blue-deep)' }}>{t(lang, 'searchTitle')}</h1>
      <form className="search-form" action={lp(lang, '/search')} role="search">
        <label htmlFor="q" className="sr-only">
          {t(lang, 'search')}
        </label>
        <input id="q" name="q" type="search" defaultValue={q} placeholder={t(lang, 'searchPlaceholder')} autoFocus />
        <button type="submit" className="btn">
          <SearchIcon />
          {t(lang, 'search')}
        </button>
      </form>
      {results && (
        <>
          <p className="meta">
            {lang === 'en'
              ? `${results.totalDocs} ${t(lang, 'results')} ${t(lang, 'resultsFor')} “${q}”`
              : `“${q}” ${t(lang, 'resultsFor')} ${results.totalDocs} ${t(lang, 'results')}`}
          </p>
          {results.docs.map((a) => (
            <RowCard key={a.id} a={a} />
          ))}
          {!results.docs.length && <p className="empty">{t(lang, 'noResults')}</p>}
        </>
      )}
    </div>
  )
}
