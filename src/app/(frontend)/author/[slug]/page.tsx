import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { RowCard } from '@/components/Cards'
import { JsonLd } from '@/components/JsonLd'
import { Sidebar } from '@/components/Sidebar'
import { getPayload } from '@/lib/payload'
import { listArticles } from '@/lib/queries'
import { absUrl, imgSrc, mediaOf } from '@/lib/utils'
import { ArrowIcon } from '@/components/Icons'
import { alternatesFor, getLang, lp, t } from '@/lib/i18n'

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }

const getAuthor = cache(async (slug: string) => {
  const payload = await getPayload()
  const res = await payload.find({
    collection: 'users',
    // Only working (active) staff get a public page
    where: { and: [{ slug: { equals: slug } }, { or: [{ status: { equals: 'active' } }, { status: { exists: false } }] }] },
    limit: 1,
    depth: 1,
    select: { name: true, slug: true, photo: true, bio: true, designation: true, social: true, beats: true },
  })
  return (res.docs[0] as any) || null
})

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [a, lang, sp] = await Promise.all([getAuthor((await params).slug), getLang(), searchParams])
  if (!a) return {}
  const n = Math.max(1, Number(sp.page) || 1)
  const alt = alternatesFor(lang, `/author/${a.slug}`)
  return {
    title: `${a.name} — ${a.designation || t(lang, 'author')}${n > 1 ? ` — ${t(lang, 'page')} ${n}` : ''}`,
    description: a.bio || (lang === 'en' ? `All stories by ${a.name}.` : `${a.name} की लिखी सभी ख़बरें।`),
    alternates: n > 1 ? { ...alt, canonical: `${alt.canonical}?page=${n}` } : alt,
  }
}

export default async function AuthorPage({ params, searchParams }: Props) {
  const [author, lang] = await Promise.all([getAuthor((await params).slug), getLang()])
  if (!author) notFound()
  const page = Math.max(1, Number((await searchParams).page) || 1)
  const list = await listArticles({ where: { author: { equals: author.id } }, page, limit: 15 })
  if (page > 1 && !list.docs.length) notFound()
  const photo = mediaOf(author.photo)
  const sameAs = Object.values(author.social || {}).filter((v) => typeof v === 'string' && v)

  return (
    <div className="wrap grid-main">
      <div>
        <div className="author-head">
          {photo && <img src={imgSrc(author.photo, 320) || photo.url} alt={author.name} width={96} height={96} />}
          <div>
            <h1 style={{ fontSize: 28 }}>{author.name}</h1>
            {author.designation && <p style={{ margin: 0, fontWeight: 600 }}>{author.designation}</p>}
            {author.bio && <p style={{ margin: '6px 0 0', color: 'var(--ink-soft)' }}>{author.bio}</p>}
            {Array.isArray(author.beats) && author.beats.some((b: any) => typeof b === 'object') && (
              <p className="beats">
                <span>{t(lang, 'writes')}:</span>
                {author.beats
                  .filter((b: any) => typeof b === 'object' && b?.slug)
                  .map((b: any) => (
                    <Link key={b.id} href={lp(lang, `/${b.slug}`)} className="pill" style={b.color ? ({ ['--sec' as any]: b.color } as any) : undefined}>
                      {b.icon ? `${b.icon} ` : ''}
                      {b.name}
                    </Link>
                  ))}
              </p>
            )}
          </div>
        </div>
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
      </div>
      <Sidebar />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'ProfilePage',
          mainEntity: {
            '@type': 'Person',
            name: author.name,
            jobTitle: author.designation,
            description: author.bio,
            image: photo ? absUrl(photo.url) : undefined,
            url: absUrl(lp(lang, `/author/${author.slug}`)),
            sameAs,
          },
        }}
      />
    </div>
  )
}
