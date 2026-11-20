import type { Metadata } from 'next'
import { GrievanceForm } from '@/components/client/GrievanceForm'
import { alternatesFor, getLang } from '@/lib/i18n'
import { getSettings } from '@/lib/queries'
import { submitGrievance } from './actions'

const TXT = {
  hi: {
    title: 'शिकायत निवारण (Grievance Redressal)',
    intro:
      'सूचना प्रौद्योगिकी (मध्यवर्ती दिशानिर्देश और डिजिटल मीडिया आचार संहिता) नियम, 2021 के अनुसार किसी भी ख़बर या सामग्री से जुड़ी शिकायत नीचे दिए गए शिकायत अधिकारी से या इस फ़ॉर्म से करें।',
    officer: 'शिकायत अधिकारी',
    process: 'प्रक्रिया',
    steps: [
      'शिकायत मिलते ही आपको एक शिकायत संख्या मिलती है (24 घंटे के भीतर स्वीकृति)।',
      'हम 15 दिन के भीतर शिकायत पर निर्णय लेकर आपको ईमेल से सूचित करते हैं।',
      'ग़लत जानकारी पाए जाने पर ख़बर में सुधार किया जाता है और "सुधार" नोट जोड़ा जाता है।',
      'निर्णय से संतुष्ट न होने पर आप स्व-नियामक संस्था के पास अपील कर सकते हैं।',
    ],
    publisher: 'प्रकाशक',
    editor: 'संपादक',
    address: 'पता',
    formTitle: 'शिकायत दर्ज करें',
    notSet: 'शिकायत अधिकारी की जानकारी जल्द जोड़ी जाएगी।',
    labels: {
      type: 'शिकायत का प्रकार', name: 'नाम', email: 'ईमेल', phone: 'फ़ोन', url: 'ख़बर का लिंक',
      message: 'आपकी शिकायत', submit: 'शिकायत भेजें', sending: 'भेजा जा रहा है…',
      done: 'आपकी शिकायत दर्ज हो गई है। 15 दिन के भीतर जवाब दिया जाएगा।', ticket: 'शिकायत संख्या',
      invalid: 'कृपया नाम, सही ईमेल और कम से कम 10 अक्षर की शिकायत लिखें।', server: 'कुछ गड़बड़ हुई, कृपया दोबारा कोशिश करें।',
      consent: 'आपकी जानकारी केवल इस शिकायत के निपटारे के लिए इस्तेमाल होगी।',
      types: { correction: 'ग़लत जानकारी / सुधार', defamation: 'मानहानि', privacy: 'निजता / पहचान उजागर', copyright: 'कॉपीराइट', objectionable: 'आपत्तिजनक सामग्री', other: 'अन्य' },
    },
  },
  en: {
    title: 'Grievance Redressal',
    intro:
      'Under the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, you can raise a complaint about any story or content with our Grievance Officer below, or through this form.',
    officer: 'Grievance Officer',
    process: 'How it works',
    steps: [
      'You get a complaint number as soon as you submit (acknowledged within 24 hours).',
      'We decide on the complaint within 15 days and inform you by email.',
      'If information is found to be wrong, the story is corrected and a "Correction" note is added.',
      'If you are not satisfied, you can appeal to the self-regulatory body.',
    ],
    publisher: 'Publisher',
    editor: 'Editor',
    address: 'Address',
    formTitle: 'File a complaint',
    notSet: 'Grievance Officer details will be added soon.',
    labels: {
      type: 'Type of complaint', name: 'Name', email: 'Email', phone: 'Phone', url: 'Link to the story',
      message: 'Your complaint', submit: 'Submit complaint', sending: 'Sending…',
      done: 'Your complaint has been registered. We will respond within 15 days.', ticket: 'Complaint number',
      invalid: 'Please enter your name, a valid email and at least 10 characters.', server: 'Something went wrong, please try again.',
      consent: 'Your details are used only to resolve this complaint.',
      types: { correction: 'Wrong information / correction', defamation: 'Defamation', privacy: 'Privacy / identity revealed', copyright: 'Copyright', objectionable: 'Objectionable content', other: 'Other' },
    },
  },
} as const

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  return { title: TXT[lang].title, alternates: alternatesFor(lang, '/grievance') }
}

export default async function GrievancePage() {
  const [lang, s] = await Promise.all([getLang(), getSettings()])
  const x = TXT[lang]
  const g = s?.grievance || {}

  return (
    <div className="wrap article" style={{ padding: '26px 16px 44px', maxWidth: 860 }}>
      <h1>{x.title}</h1>
      <p className="dek">{x.intro}</p>

      <div className="box" style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 20, color: 'var(--blue-deep-t)', marginBottom: 8 }}>{x.officer}</h2>
        {g.name ? (
          <p style={{ margin: 0, lineHeight: 1.8 }}>
            <strong>{g.name}</strong>
            {g.designation && <>, {g.designation}</>}
            <br />
            {g.email && (
              <>
                ✉️ <a href={`mailto:${g.email}`} style={{ color: 'var(--blue-t)' }}>{g.email}</a>
                <br />
              </>
            )}
            {g.phone && (
              <>
                📞 {g.phone}
                <br />
              </>
            )}
            {g.address && <>📍 {g.address}</>}
          </p>
        ) : (
          <p className="meta">{x.notSet}</p>
        )}
        {(s?.publisherName || s?.editorName || s?.registeredAddress) && (
          <p className="meta" style={{ marginTop: 12 }}>
            {s?.publisherName && <span>{x.publisher}: {s.publisherName}</span>}
            {s?.editorName && <span>{x.editor}: {s.editorName}</span>}
            {s?.registeredAddress && <span>{x.address}: {s.registeredAddress}</span>}
          </p>
        )}
      </div>

      <h2 style={{ fontSize: 22, color: 'var(--blue-deep-t)', marginBottom: 8 }}>{x.process}</h2>
      <ol style={{ paddingLeft: 22, marginTop: 0 }}>
        {x.steps.map((st) => (
          <li key={st} style={{ margin: '4px 0' }}>{st}</li>
        ))}
      </ol>

      <h2 style={{ fontSize: 22, color: 'var(--blue-deep-t)', margin: '26px 0 12px' }}>{x.formTitle}</h2>
      <GrievanceForm action={submitGrievance} labels={x.labels as any} />
    </div>
  )
}
