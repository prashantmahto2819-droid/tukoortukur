import type { Metadata } from 'next'
import { LiveScores } from '@/components/client/LiveScores'
import { alternatesFor, getLang, t } from '@/lib/i18n'
import { scoreLabels } from '@/lib/scoreLabels'

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  return { title: t(lang, 'scoresTitle'), description: t(lang, 'scoresIntro'), alternates: alternatesFor(lang, '/scores') }
}

/** 📊 All live scorecards: election tallies and cricket matches with score-by-score updates. */
export default async function ScoresPage() {
  const lang = await getLang()
  return (
    <div className="wrap" style={{ padding: '22px 16px 44px', maxWidth: 900 }}>
      <header className="page-head">
        <h1>📊 {t(lang, 'scoresTitle')}</h1>
        <p>{t(lang, 'scoresIntro')}</p>
      </header>
      <LiveScores lang={lang} labels={scoreLabels(lang)} full />
    </div>
  )
}
