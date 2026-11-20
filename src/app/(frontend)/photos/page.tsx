import type { Metadata } from 'next'
import { Card } from '@/components/Cards'
import { alternatesFor, getLang, t } from '@/lib/i18n'
import { listArticles } from '@/lib/queries'

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  return { title: t(lang, 'photosTitle'), description: t(lang, 'photosIntro'), alternates: alternatesFor(lang, '/photos') }
}

/** 📸 Stories that carry a photo gallery. */
export default async function PhotosPage() {
  const lang = await getLang()
  const res = await listArticles({ where: { 'gallery.image': { exists: true } }, limit: 24 })
  return (
    <div className="wrap" style={{ padding: '22px 16px 44px' }}>
      <header className="page-head">
        <h1>📸 {t(lang, 'photosTitle')}</h1>
        <p>{t(lang, 'photosIntro')}</p>
      </header>
      {res.docs.length === 0 ? (
        <p className="city-note">{lang === 'hi' ? 'अभी कोई फोटो गैलरी नहीं है।' : 'No photo galleries yet.'}</p>
      ) : (
        <div className="cards">
          {res.docs.map((a: any) => (
            <Card key={a.id} a={a} />
          ))}
        </div>
      )}
    </div>
  )
}
