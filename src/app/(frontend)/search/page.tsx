import type { Metadata } from 'next'
import { RowCard } from '@/components/Cards'
import { listArticles } from '@/lib/queries'

export const metadata: Metadata = { title: 'ख़बर खोजें', robots: { index: false, follow: true } }

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q || '').trim().slice(0, 80)
  const results = q
    ? await listArticles({
        where: { or: [{ title: { like: q } }, { excerpt: { like: q } }] },
        limit: 30,
      })
    : null

  return (
    <div className="wrap" style={{ padding: '20px 16px 40px', maxWidth: 820 }}>
      <h1 style={{ fontSize: 28 }}>ख़बर खोजें</h1>
      <form className="search-form" action="/search" role="search">
        <label htmlFor="q" className="sr-only">
          खोजें
        </label>
        <input id="q" name="q" type="search" defaultValue={q} placeholder="जैसे: IPL, मौसम, बजट…" autoFocus />
        <button type="submit">खोजें</button>
      </form>
      {results && (
        <>
          <p className="meta">
            “{q}” के लिए {results.totalDocs} नतीजे
          </p>
          {results.docs.map((a) => (
            <RowCard key={a.id} a={a} />
          ))}
          {!results.docs.length && <p className="empty">कुछ नहीं मिला। दूसरे शब्द से खोजें।</p>}
        </>
      )}
    </div>
  )
}
