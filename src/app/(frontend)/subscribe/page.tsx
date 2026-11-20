import type { Metadata } from 'next'
import { SubscribeForm } from '@/components/client/SubscribeForm'
import { alternatesFor, getLang, subLabels, t } from '@/lib/i18n'
import { getSettings } from '@/lib/queries'

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  return { title: t(lang, 'subTitle'), description: t(lang, 'subText'), alternates: alternatesFor(lang, '/subscribe') }
}

export default async function SubscribePage() {
  const [lang, s] = await Promise.all([getLang(), getSettings()])
  return (
    <div className="wrap" style={{ padding: '26px 16px 44px', maxWidth: 720 }}>
      <h1 style={{ fontSize: 30, color: 'var(--blue-deep-t)' }}>📩 {t(lang, 'subTitle')}</h1>
      <p className="dek" style={{ color: 'var(--ink-soft)' }}>{t(lang, 'subText')}</p>
      <div className="box" style={{ marginTop: 18 }}>
        <SubscribeForm labels={subLabels(lang)} lang={lang} source="subscribe-page" />
      </div>
      {(s?.whatsappChannel || s?.googleNews) && (
        <div className="follow-strip" style={{ marginTop: 22 }}>
          <div>
            <strong>{t(lang, 'followTitle')}</strong>
            <span>{t(lang, 'followText')}</span>
          </div>
          <div className="links">
            {s.whatsappChannel && (
              <a className="btn btn-wa btn-sm" href={s.whatsappChannel} target="_blank" rel="noopener noreferrer">
                {t(lang, 'whatsapp')}
              </a>
            )}
            {s.googleNews && (
              <a className="btn btn-ghost btn-sm" href={s.googleNews} target="_blank" rel="noopener noreferrer">
                {t(lang, 'googleNews')}
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
