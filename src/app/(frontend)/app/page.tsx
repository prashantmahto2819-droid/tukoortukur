import type { Metadata } from 'next'
import { getLang } from '@/lib/i18n'

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  return {
    title: lang === 'hi' ? 'टुकूर टुकुर का Android ऐप' : 'Tukoor Tukur Android app',
    description: lang === 'hi' ? 'ताज़ा खबरें, रील्स, नौकरी-रिज़ल्ट और आज का पंचांग — बिना इंटरनेट के भी पढ़िए।' : 'Latest news, reels, jobs and panchang — readable without internet too.',
    robots: { index: false, follow: true },
  }
}

/** 📱 The Android app: the file itself is public/app/tukoor-tukur.apk (served by Cloudflare with the site). */
export default async function AppPage() {
  const hi = (await getLang()) === 'hi'
  return (
    <div className="wrap" style={{ padding: '26px 16px 44px', maxWidth: 720 }}>
      <h1 style={{ fontSize: 30, color: 'var(--blue-deep-t)' }}>📱 {hi ? 'टुकूर टुकुर का Android ऐप' : 'Tukoor Tukur Android app'}</h1>
      <p className="dek" style={{ color: 'var(--ink-soft)' }}>
        {hi ? 'ताज़ा खबरें, रील्स, नौकरी-रिज़ल्ट, आज का पंचांग — और बिना इंटरनेट के भी पढ़ने की सुविधा।' : 'Latest news, reels, jobs and results, panchang — and reading without internet.'}
      </p>
      <div className="box" style={{ marginTop: 18 }}>
        <a className="btn" href="/app/tukoor-tukur.apk" download>
          ⬇️ {hi ? 'ऐप डाउनलोड करें (14 MB)' : 'Download the app (14 MB)'}
        </a>
        <ol style={{ margin: '16px 0 0', paddingLeft: 20, lineHeight: 1.8 }}>
          <li>{hi ? 'ऊपर का बटन दबाइए और फ़ाइल डाउनलोड होने दीजिए।' : 'Tap the button and let the file download.'}</li>
          <li>{hi ? 'फ़ाइल खोलिए। फ़ोन पूछे तो "इस स्रोत से इंस्टॉल की अनुमति" दीजिए।' : 'Open the file. If the phone asks, allow installing from this source.'}</li>
          <li>{hi ? '"इंस्टॉल" दबाइए — ऐप तैयार है।' : 'Tap "Install" — the app is ready.'}</li>
        </ol>
        <p className="note" style={{ marginTop: 14 }}>{hi ? 'Android 7.0 या नया फ़ोन चाहिए। यह परीक्षण संस्करण है; Play Store वाला संस्करण जल्द आएगा।' : 'Needs Android 7.0 or newer. This is a test build; the Play Store version is coming.'}</p>
      </div>
    </div>
  )
}
