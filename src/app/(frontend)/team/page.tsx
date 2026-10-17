import type { Metadata } from 'next'
import Link from 'next/link'
import { JsonLd } from '@/components/JsonLd'
import { alternatesFor, getLang, lp, t } from '@/lib/i18n'
import { listTeam } from '@/lib/queries'
import { absUrl, imgSrc, mediaOf } from '@/lib/utils'

const ORDER: Record<string, number> = { admin: 0, editor: 1, author: 2, columnist: 3, contributor: 4 }

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  return { title: t(lang, 'team'), description: t(lang, 'teamIntro'), alternates: alternatesFor(lang, '/team') }
}

/** Masthead: the newsroom (helps readers and Google judge who is behind the news). */
export default async function TeamPage() {
  const [lang, team] = await Promise.all([getLang(), listTeam()])
  const people = [...team].sort((a, b) => (ORDER[a.role] ?? 9) - (ORDER[b.role] ?? 9))
  return (
    <div className="wrap" style={{ padding: '26px 16px 50px' }}>
      <header className="page-head">
        <h1>👥 {t(lang, 'team')}</h1>
        <p>{t(lang, 'teamIntro')}</p>
      </header>
      <div className="team-grid">
        {people.map((p) => {
          const img = mediaOf(p.photo)
          return (
            <Link key={p.id} href={lp(lang, `/author/${p.slug}`)} className="team-card">
              {img ? (
                <img src={imgSrc(p.photo, 320)} alt={p.name} width={96} height={96} loading="lazy" />
              ) : (
                <span className="team-ph" aria-hidden="true">
                  {String(p.name || '?').slice(0, 1)}
                </span>
              )}
              <strong>{p.name}</strong>
              {p.designation && <small>{p.designation}</small>}
              {p.bio && <p>{p.bio}</p>}
            </Link>
          )
        })}
      </div>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          itemListElement: people.map((p, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            item: { '@type': 'Person', name: p.name, jobTitle: p.designation || undefined, url: absUrl(`/author/${p.slug}`) },
          })),
        }}
      />
    </div>
  )
}
