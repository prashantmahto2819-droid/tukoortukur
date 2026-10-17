import type { Metadata } from 'next'
import { UnsubscribeButton } from '@/components/client/UnsubscribeButton'
import { getLang } from '@/lib/i18n'

export const metadata: Metadata = { title: 'Unsubscribe', robots: { index: false, follow: false } }

export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const [lang, { t }] = await Promise.all([getLang(), searchParams])
  const en = lang === 'en'
  return (
    <div className="wrap welcome">
      <h1>{en ? 'Stop news emails / WhatsApp' : 'ईमेल / WhatsApp ख़बरें बंद करें'}</h1>
      <p>{en ? 'You will no longer get our news messages.' : 'इसके बाद आपको हमारी ख़बरों के संदेश नहीं मिलेंगे।'}</p>
      {t ? (
        <UnsubscribeButton token={t} labels={{ button: en ? 'Yes, unsubscribe' : 'हाँ, बंद करें', done: en ? 'Done — you are unsubscribed.' : 'हो गया — आप हटा दिए गए।' }} />
      ) : (
        <p className="note">{en ? 'Please use the link from your email.' : 'कृपया ईमेल में आए लिंक का इस्तेमाल करें।'}</p>
      )}
    </div>
  )
}
