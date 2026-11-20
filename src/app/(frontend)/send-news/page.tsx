import type { Metadata } from 'next'
import { TipForm } from '@/components/client/TipForm'
import { PLACE_LIST } from '@/lib/desk/flags'
import { alternatesFor, getLang } from '@/lib/i18n'

const TXT = {
  hi: {
    title: 'आप भी खबर भेजें',
    intro: 'आपके मोहल्ले, गाँव या शहर में कुछ ऐसा हुआ है जो खबर है? हमें बताइए। हमारी टीम जानकारी की पुष्टि करेगी और सही पाए जाने पर खबर बनाएगी।',
    how: 'कैसे काम करता है',
    steps: [
      'नीचे फ़ॉर्म में लिखें: क्या हुआ, कहाँ, कब और आपको कैसे पता चला।',
      'हमारा रिपोर्टर ज़रूरत पड़ने पर आपसे फ़ोन पर बात करके पुष्टि करेगा।',
      'पुष्टि के बाद ही खबर छपती है — आपकी भेजी जानकारी जस की तस नहीं छापी जाती।',
      'आप चाहें तो आपका नाम गुप्त रखा जाएगा — संदेश में लिख दें।',
    ],
    warn: 'कृपया किसी पर बिना आधार के आरोप, अफ़वाह या किसी की निजी जानकारी न भेजें। आपात स्थिति में पहले 112 पर कॉल करें।',
    labels: {
      name: 'आपका नाम', phone: 'मोबाइल नंबर', phoneNote: 'सिर्फ़ पुष्टि के लिए — कभी छापा या किसी को दिया नहीं जाएगा।', place: 'शहर / ज़िला', pick: '— चुनें —', other: 'अन्य',
      message: 'क्या हुआ? (पूरी जानकारी)', messageHint: 'क्या हुआ, कहाँ, कब, कौन-कौन शामिल है, आपको कैसे पता चला…',
      send: 'खबर भेजें', sending: 'भेज रहे हैं…', done: 'धन्यवाद! आपकी जानकारी हमारे न्यूज़रूम तक पहुँच गई है।', again: 'एक और खबर भेजें',
      short: 'कृपया नाम और कम से कम 20 अक्षर की जानकारी लिखें।', phoneBad: 'मोबाइल नंबर सही लिखें (10 अंक) या खाली छोड़ दें।', slow: 'आपने अभी कई संदेश भेजे हैं — थोड़ी देर बाद कोशिश करें।', error: 'संदेश नहीं भेजा जा सका। दोबारा कोशिश करें।',
      consent: 'भेजकर आप मानते हैं कि जानकारी आपकी जानकारी में सही है। आपका नाम और नंबर सिर्फ़ हमारे संपादकों को दिखता है।', cg: 'छत्तीसगढ़', cities: 'देश के बड़े शहर',
    },
  },
  en: {
    title: 'Send us news',
    intro: 'Has something newsworthy happened in your neighbourhood, village or city? Tell us. Our team will verify the information and report it if it checks out.',
    how: 'How it works',
    steps: [
      'Write in the form below: what happened, where, when and how you know.',
      'Our reporter may call you to confirm the details.',
      'A story is published only after verification — your message is never published as it is.',
      'If you want your name kept confidential, say so in the message.',
    ],
    warn: 'Please do not send baseless allegations, rumours or anyone’s private details. In an emergency call 112 first.',
    labels: {
      name: 'Your name', phone: 'Mobile number', phoneNote: 'Only for verification — never published or shared.', place: 'City / district', pick: '— Select —', other: 'Other',
      message: 'What happened? (full details)', messageHint: 'What happened, where, when, who is involved, how you know…',
      send: 'Send news', sending: 'Sending…', done: 'Thank you! Your information has reached our newsroom.', again: 'Send another',
      short: 'Please enter your name and at least 20 characters of detail.', phoneBad: 'Enter a valid mobile number (10 digits) or leave it empty.', slow: 'You have sent several messages — please try again later.', error: 'Could not send. Please try again.',
      consent: 'By sending you confirm the information is true to the best of your knowledge. Your name and number are visible only to our editors.', cg: 'Chhattisgarh', cities: 'Other cities',
    },
  },
} as const

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  return { title: TXT[lang].title, description: TXT[lang].intro, alternates: alternatesFor(lang, '/send-news') }
}

export default async function SendNewsPage() {
  const lang = await getLang()
  const x = TXT[lang]
  return (
    <div className="wrap article" style={{ padding: '26px 16px 44px', maxWidth: 860 }}>
      <h1>📨 {x.title}</h1>
      <p className="dek">{x.intro}</p>
      <h2 style={{ fontSize: 22, color: 'var(--blue-deep-t)', marginBottom: 8 }}>{x.how}</h2>
      <ol style={{ paddingLeft: 22, marginTop: 0 }}>
        {x.steps.map((st) => (
          <li key={st} style={{ margin: '4px 0' }}>{st}</li>
        ))}
      </ol>
      <p className="note" style={{ margin: '14px 0 22px' }}>⚠️ {x.warn}</p>
      <TipForm places={PLACE_LIST.map((p) => ({ name: p.name, label: lang === 'hi' ? p.name : p.en, cg: p.cg }))} labels={x.labels as any} />
    </div>
  )
}
