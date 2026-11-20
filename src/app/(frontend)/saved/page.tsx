import type { Metadata } from 'next'
import { SavedList } from '@/components/client/SavedList'
import { getLang, t } from '@/lib/i18n'

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  return { title: t(lang, 'savedTitle'), robots: { index: false, follow: true } }
}

/** 🔖 Stories the reader saved for later (stored only in their browser). */
export default async function SavedPage() {
  const lang = await getLang()
  return (
    <div className="wrap" style={{ padding: '22px 16px 44px', maxWidth: 860 }}>
      <header className="page-head">
        <h1>🔖 {t(lang, 'savedTitle')}</h1>
        <p>{t(lang, 'savedIntro')}</p>
      </header>
      <SavedList labels={{ empty: t(lang, 'savedEmpty'), remove: t(lang, 'savedRemove'), clear: t(lang, 'savedClear') }} />
    </div>
  )
}
