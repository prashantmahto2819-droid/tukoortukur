import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { JsonLd } from '@/components/JsonLd'
import { ReelsFeed } from '@/components/client/ReelsFeed'
import { getPayload } from '@/lib/payload'
import { listReels } from '@/lib/queries'
import { toReelItem } from '@/lib/reels'
import { absUrl } from '@/lib/utils'

type Props = { params: Promise<{ slug: string }> }

const getReel = cache(async (slug: string) => {
  const payload = await getPayload()
  const res = await payload.find({
    collection: 'reels',
    where: { and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }] },
    limit: 1,
    depth: 2,
  })
  return (res.docs[0] as any) || null
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await getReel((await params).slug)
  if (!r) return {}
  const item = toReelItem(r)
  return {
    title: r.title,
    description: r.caption || r.title,
    alternates: { canonical: `/reels/${r.slug}` },
    openGraph: { type: 'video.other', title: r.title, images: item?.poster ? [absUrl(item.poster)] : undefined },
  }
}

/** Shared link to one reel opens the feed starting at that reel. */
export default async function ReelPage({ params }: Props) {
  const { slug } = await params
  const reel = await getReel(slug)
  if (!reel) notFound()
  const others = (await listReels(30)).filter((r) => r.id !== reel.id)
  const items = [reel, ...others].map(toReelItem).filter(Boolean) as any[]
  const first = items[0]
  return (
    <>
      <h1 className="sr-only">{reel.title}</h1>
      <ReelsFeed reels={items} />
      {first && (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'VideoObject',
            name: reel.title,
            description: reel.caption || reel.title,
            thumbnailUrl: first.poster ? absUrl(first.poster) : undefined,
            uploadDate: reel.publishedAt,
            ...(first.kind === 'youtube'
              ? { embedUrl: `https://www.youtube.com/embed/${first.src}` }
              : first.kind === 'upload'
                ? { contentUrl: absUrl(first.src) }
                : { embedUrl: `https://iframe.videodelivery.net/${first.src}` }),
          }}
        />
      )}
    </>
  )
}
