import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { RowCard, SectionHead } from '@/components/Cards'
import { Sidebar } from '@/components/Sidebar'
import { getPayload } from '@/lib/payload'
import { listArticles } from '@/lib/queries'

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }

const getTag = cache(async (slug: string) => {
  const payload = await getPayload()
  const res = await payload.find({ collection: 'tags', where: { slug: { equals: slug } }, limit: 1, depth: 0 })
  return (res.docs[0] as any) || null
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTag((await params).slug)
  if (!t) return {}
  return {
    title: `${t.name} — ताज़ा ख़बरें`,
    description: `${t.name} से जुड़ी सभी ताज़ा ख़बरें और अपडेट।`,
    alternates: { canonical: `/tag/${t.slug}` },
  }
}

export default async function TagPage({ params, searchParams }: Props) {
  const tag = await getTag((await params).slug)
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
        {!list.docs.length && <p className="empty">इस टैग में अभी कोई ख़बर नहीं।</p>}
        <nav className="pager">
          {list.hasPrevPage ? <Link href={`?page=${page - 1}`}>पिछला पेज</Link> : <span />}
          {list.hasNextPage && <Link href={`?page=${page + 1}`}>अगला पेज</Link>}
        </nav>
      </div>
      <Sidebar />
    </div>
  )
}
