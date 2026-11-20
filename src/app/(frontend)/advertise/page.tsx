import type { Metadata } from 'next'
import Link from 'next/link'
import { PLACEMENTS, type PlacementKey, type Size } from '@/lib/adSizes'
import { alternatesFor, getLang, lp } from '@/lib/i18n'
import { getSettings } from '@/lib/queries'

const TXT = {
  hi: {
    title: 'टुकूर टुकुर पर विज्ञापन दें',
    intro:
      'अपने ब्रांड, दुकान, कोचिंग, इवेंट या सेवा को हमारे पाठकों तक पहुँचाएँ। नीचे सभी विज्ञापन जगहें और उनके सही साइज़ दिए गए हैं — बैनर इन्हीं साइज़ में बनवाएँ।',
    place: 'जगह', where: 'कहाँ दिखेगा', desktop: 'डेस्कटॉप साइज़', mobile: 'मोबाइल साइज़',
    rules: 'बैनर के नियम',
    list: [
      'फ़ॉर्मेट: JPG, PNG, WebP या GIF — 150 KB से कम।',
      'साइज़ बिल्कुल ऊपर दिए पिक्सेल में हो (या ठीक दोगुना, जैसे 600×500 = 300×250 का 2×)।',
      'हर विज्ञापन पर "विज्ञापन" लिखा दिखेगा (ASCI/CCPA नियम)।',
      'भ्रामक दावे, सट्टा/रियल-मनी गेमिंग, नकली इलाज और अश्लील विज्ञापन स्वीकार नहीं किए जाते।',
      'पेड ख़बर (Sponsored article) पर "प्रायोजित" लेबल लगता है।',
    ],
    contact: 'विज्ञापन के लिए संपर्क करें',
  },
  en: {
    title: 'Advertise on Tukoor Tukur',
    intro:
      'Reach our readers with your brand, shop, coaching, event or service. Below are all ad positions and their exact sizes — please design banners in these sizes.',
    place: 'Position', where: 'Where it shows', desktop: 'Desktop size', mobile: 'Mobile size',
    rules: 'Banner rules',
    list: [
      'Format: JPG, PNG, WebP or GIF — under 150 KB.',
      'Size must match the pixels above exactly (or exactly double, e.g. 600×500 for 300×250).',
      'Every ad is labelled "Advertisement" (ASCI/CCPA rules).',
      'Misleading claims, betting/real-money gaming, fake cures and obscene ads are not accepted.',
      'Paid articles carry a "Sponsored" label.',
    ],
    contact: 'Contact us to advertise',
  },
} as const

const fmt = (s: readonly Size[]) => (s.length ? s.map(([w, h]) => `${w}×${h}`) : ['—'])

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  return { title: TXT[lang].title, alternates: alternatesFor(lang, '/advertise') }
}

export default async function AdvertisePage() {
  const [lang, s] = await Promise.all([getLang(), getSettings()])
  const x = TXT[lang]
  const keys = Object.keys(PLACEMENTS) as PlacementKey[]
  return (
    <div className="wrap article" style={{ padding: '26px 16px 44px', maxWidth: 960 }}>
      <h1>{x.title}</h1>
      <p className="dek">{x.intro}</p>

      <div className="table-wrap">
        <table className="size-table">
          <thead>
            <tr>
              <th>{x.place}</th>
              <th>{x.where}</th>
              <th>{x.desktop}</th>
              <th>{x.mobile}</th>
            </tr>
          </thead>
          <tbody>
            {keys.map((k) => {
              const p = PLACEMENTS[k]
              return (
                <tr key={k}>
                  <td><strong>{p.label}</strong></td>
                  <td>{p.where}</td>
                  <td>{fmt(p.desktop).map((v) => <code key={v} style={{ marginRight: 4 }}>{v}</code>)}</td>
                  <td>{fmt(p.mobile).map((v) => <code key={v} style={{ marginRight: 4 }}>{v}</code>)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <h2 style={{ fontSize: 22, color: 'var(--blue-deep-t)', marginBottom: 8 }}>{x.rules}</h2>
      <ul style={{ paddingLeft: 22, marginTop: 0 }}>
        {x.list.map((r) => (
          <li key={r} style={{ margin: '4px 0' }}>{r}</li>
        ))}
      </ul>

      <div className="box" style={{ marginTop: 24, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <strong style={{ color: 'var(--blue-deep-t)', marginRight: 6 }}>{x.contact}:</strong>
        {s?.contactEmail && (
          <a className="btn btn-sm" href={`mailto:${s.contactEmail}?subject=Advertising%20-%20Tukoor%20Tukur`}>
            ✉️ {s.contactEmail}
          </a>
        )}
        {s?.whatsappChannel && (
          <a className="btn btn-wa btn-sm" href={s.whatsappChannel} target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>
        )}
        <Link className="btn btn-ghost btn-sm" href={lp(lang, '/contact')}>
          Contact
        </Link>
      </div>
    </div>
  )
}
