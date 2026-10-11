import type { Metadata } from 'next'
import { ReelsFeed } from '@/components/client/ReelsFeed'
import { alternatesFor, getLang, lp, t } from '@/lib/i18n'
import { listReels } from '@/lib/queries'
import { toReelItem } from '@/lib/reels'

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  return lang === 'en'
    ? { title: 'Reels — viral videos & short news', description: "Today's biggest and viral stories in short videos.", alternates: alternatesFor(lang, '/reels') }
    : { title: 'रील्स — वायरल वीडियो और शॉर्ट न्यूज़', description: 'देखें आज की सबसे वायरल ख़बरें छोटे वीडियो में।', alternates: alternatesFor(lang, '/reels') }
}

export default async function ReelsPage() {
  const lang = await getLang()
  const reels = (await listReels(40)).map((r) => toReelItem(r, lang)).filter(Boolean) as any[]
  return (
    <>
      <h1 className="sr-only">{t(lang, 'reels')}</h1>
      <ReelsFeed
        reels={reels}
        basePath={lp(lang, '/reels')}
        labels={{ empty: t(lang, 'noReels'), play: t(lang, 'play'), readFull: t(lang, 'readFull') }}
      />
    </>
  )
}
