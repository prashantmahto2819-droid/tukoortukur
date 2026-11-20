import type { Metadata } from 'next'
import { EpaperView } from '@/components/EpaperView'
import { getEdition, istDate, latestEdition } from '@/lib/epaper'
import { alternatesFor, getLang } from '@/lib/i18n'

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  return {
    title: lang === 'hi' ? 'ई-पेपर — आज का अंक' : 'E-paper — today’s edition',
    description: lang === 'hi' ? 'टुकूर टुकुर का रोज़ का ई-पेपर: दिन भर की बड़ी खबरें एक जगह, PDF में सेव करें या प्रिंट करें।' : 'Tukoor Tukur’s daily e-paper: the day’s top stories in one place, save as PDF or print.',
    alternates: alternatesFor(lang, '/epaper'),
  }
}

/** 📰 The newest e-paper that is already out. */
export default async function EpaperPage() {
  const lang = await getLang()
  // the newest edition that actually has stories (looks back a week)
  let date = latestEdition()
  for (let i = 0; i < 7; i++) {
    const d = istDate(Date.parse(`${latestEdition()}T12:00:00Z`) - i * 86400_000)
    if ((await getEdition(d, lang)).total > 0) {
      date = d
      break
    }
  }
  return <EpaperView date={date} lang={lang} />
}
