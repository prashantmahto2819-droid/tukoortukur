import type { Metadata } from 'next'
import Link from 'next/link'
import { alternatesFor, getLang, lp, t } from '@/lib/i18n'
import { getSettings } from '@/lib/queries'

const TXT = {
  hi: {
    intro:
      'टुकूर टुकुर हर उस व्यक्ति को मंच देता है जिसके पास सच्ची ख़बर, ज़मीनी अनुभव या किसी विषय की गहरी समझ है। आप नियमित स्तंभकार (हफ़्ते/महीने में एक लेख) या गेस्ट लेखक बन सकते हैं।',
    who: 'कौन लिख सकता है',
    whoList: [
      'अपने गाँव, क़स्बे या शहर के स्थानीय पत्रकार और संवाददाता',
      'डॉक्टर, शिक्षक, वकील, किसान, खिलाड़ी — अपने क्षेत्र के जानकार',
      'खेल, सिनेमा, राजनीति, विज्ञान या करियर पर नियमित लिखने वाले',
    ],
    how: 'कैसे जुड़ें',
    howList: [
      'अपना नाम, शहर, मोबाइल, किस विषय पर लिखेंगे और 1–2 पुराने लेख/लिंक भेजें।',
      'संपादक टीम बात करके आपकी पहचान जाँचेगी और आपका लॉगिन बनाएगी।',
      'आप एडमिन पैनल में लिखेंगे; संपादक जाँचकर प्रकाशित करेंगे। आपका नाम, फ़ोटो और परिचय लेख के साथ दिखेगा।',
    ],
    rules: 'नियम',
    rulesList: [
      'लेख मौलिक हो — कहीं से कॉपी नहीं। दूसरों की फ़ोटो बिना अनुमति नहीं।',
      'तथ्य सही हों, स्रोत बताएँ। अफ़वाह, नफ़रत या किसी की निजता का उल्लंघन नहीं।',
      'यौन अपराध / नाबालिग से जुड़े मामलों में पीड़ित की पहचान कभी नहीं (BNS धारा 72, POCSO)।',
      'स्तंभ लेखक के निजी विचार माने जाते हैं।',
    ],
    contact: 'संपर्क करें',
  },
  en: {
    intro:
      'Tukoor Tukur gives a platform to anyone with true local news, lived experience or deep knowledge of a subject. Become a regular columnist (one piece a week/month) or a guest writer.',
    who: 'Who can write',
    whoList: [
      'Local journalists and stringers from villages, towns and cities',
      'Doctors, teachers, lawyers, farmers, athletes — experts in their field',
      'Regular writers on sport, cinema, politics, science or careers',
    ],
    how: 'How to join',
    howList: [
      'Send your name, city, mobile, the topics you will cover and 1–2 sample pieces/links.',
      'Our editors will talk to you, verify your identity and create your login.',
      'You write in the admin panel; editors review and publish. Your name, photo and bio appear with the piece.',
    ],
    rules: 'Rules',
    rulesList: [
      'Original work only — no copying. No one else’s photos without permission.',
      'Facts must be correct with sources. No rumours, hate or privacy violations.',
      'Never reveal the identity of victims of sexual offences or minors (BNS Sec 72, POCSO).',
      'Columns are treated as the writer’s personal views.',
    ],
    contact: 'Contact',
  },
} as const

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  return { title: t(lang, 'writeForUs'), description: t(lang, 'writeForUsText'), alternates: alternatesFor(lang, '/write-for-us') }
}

export default async function WriteForUsPage() {
  const [lang, s] = await Promise.all([getLang(), getSettings()])
  const x = TXT[lang]
  const email = s?.contactEmail
  const wa = s?.whatsappChannel
  return (
    <div className="wrap article" style={{ padding: '26px 16px 44px', maxWidth: 860 }}>
      <h1>✍️ {t(lang, 'writeForUs')}</h1>
      <p className="dek">{x.intro}</p>
      <h2>{x.who}</h2>
      <ul>{x.whoList.map((i) => <li key={i}>{i}</li>)}</ul>
      <h2>{x.how}</h2>
      <ol>{x.howList.map((i) => <li key={i}>{i}</li>)}</ol>
      <h2>{x.rules}</h2>
      <ul>{x.rulesList.map((i) => <li key={i}>{i}</li>)}</ul>
      <div className="box" style={{ marginTop: 24 }}>
        <h3 style={{ marginBottom: 10 }}>{x.contact}</h3>
        <p style={{ display: 'flex', gap: 10, flexWrap: 'wrap', margin: 0 }}>
          {email && (
            <a className="btn" href={`mailto:${email}?subject=${encodeURIComponent(t(lang, 'writeForUs'))}`}>
              ✉️ {email}
            </a>
          )}
          {wa && (
            <a className="btn btn-wa" href={wa} target="_blank" rel="noopener noreferrer">
              WhatsApp
            </a>
          )}
          <Link className="btn btn-ghost" href={lp(lang, '/columns')}>
            {t(lang, 'columnsTitle')}
          </Link>
        </p>
      </div>
    </div>
  )
}
