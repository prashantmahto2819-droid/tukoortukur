import Link from 'next/link'
import { getLang, lp, t } from '@/lib/i18n'

export default async function NotFound() {
  const lang = await getLang()
  return (
    <div className="wrap welcome">
      <h1>{t(lang, 'notFound')}</h1>
      <p>{t(lang, 'notFoundText')}</p>
      <p style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 18 }}>
        <Link href={lp(lang, '/')} className="btn">
          {t(lang, 'goHome')}
        </Link>
        <Link href={lp(lang, '/search')} className="btn btn-ghost">
          {t(lang, 'searchTitle')}
        </Link>
      </p>
    </div>
  )
}
