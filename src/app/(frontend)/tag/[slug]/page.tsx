import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { RowCard, SectionHead } from '@/components/Cards'
import { Sidebar } from '@/components/Sidebar'
import { getPayload } from '@/lib/payload'
import { listArticles } from '@/lib/queries'
import { ArrowIcon } from '@/components/Icons'
import { alternatesFor, getLang, t } from '@/lib/i18n'

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }

const getTag = cache(async (slug: string) => {
  const payload = await getPayload()
  const res = await payload.find({ collection: 'tags', where: { slug: { equals: slug } }, limit: 1, depth: 0 })
  return (res.docs[0] as any) || null
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [tag, lang] = await Promise.all([getTag((await params).slug), getLang()])
  if (!tag) return {}
  return {
    title: `${tag.name} — ${t(lang, 'latest')}`,
    description: lang === 'en' ? `All the latest news and updates on ${tag.name}.` : `${tag.name} से जुड़ी सभी ताज़ा ख़बरें और अपडेट।`,
    alternates: alternatesFor(lang, `/tag/${tag.slug}`),
  }
}

export default async function TagPage({ params, searchParams }: Props) {
  const [tag, lang] = await Promise.all([getTag((await params).slug), getLang()])
  if (!tag) notFound()
  const page = Math.max(1, Number((await searchParams).page) || 1)
  const list = await listArticles({ where: { tags: { contains: tag.id } }, page, limit: 15 })
  return (
    <div className="wrap grid-main">
      <div>
        <h1 className="sr-only">{tag.name}</h1>
        <SectionHead title={`#${tag.name}`} />
        {list.docs.map((a) => (
          <RowCard key={a.id} a={a} />
        ))}
        {!list.docs.length && <p className="empty">{t(lang, 'emptyTag')}</p>}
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
    </div>
  )
}
