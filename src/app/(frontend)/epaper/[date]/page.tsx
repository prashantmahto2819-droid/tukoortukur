import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { EpaperView } from '@/components/EpaperView'
import { istDate, validDate } from '@/lib/epaper'
import { alternatesFor, getLang } from '@/lib/i18n'

type Props = { params: Promise<{ date: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { date } = await params
  const lang = await getLang()
  if (!validDate(date)) return {}
  const d = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))
  return { title: lang === 'hi' ? `ई-पेपर — ${d}` : `E-paper — ${d}`, alternates: alternatesFor(lang, `/epaper/${date}`) }
}

export default async function EpaperDatePage({ params }: Props) {
  const { date } = await params
  const lang = await getLang()
  // real dates only, not in the future and not older than a year
  if (!validDate(date) || date > istDate() || date < istDate(Date.now() - 366 * 86400_000)) notFound()
  return <EpaperView date={date} lang={lang} />
}
