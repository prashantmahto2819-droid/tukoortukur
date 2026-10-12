import type { Metadata } from 'next'
import { ReelsFeed } from '@/components/client/ReelsFeed'
import { listReels } from '@/lib/queries'
import { toReelItem } from '@/lib/reels'

export const metadata: Metadata = {
  title: 'रील्स — वायरल वीडियो और शॉर्ट न्यूज़',
  description: 'देखें आज की सबसे वायरल ख़बरें छोटे वीडियो में।',
  alternates: { canonical: '/reels' },
}

export default async function ReelsPage() {
  const reels = (await listReels(40)).map(toReelItem).filter(Boolean) as any[]
  return (
    <>
      <h1 className="sr-only">रील्स</h1>
      <ReelsFeed reels={reels} />
    </>
  )
}
