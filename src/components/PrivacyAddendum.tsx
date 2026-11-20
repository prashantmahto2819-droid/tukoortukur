import Link from 'next/link'
import { lp, type Lang } from '@/lib/i18n'

/**
 * Shown under the Privacy Policy page (always, whatever the editor wrote above): what the reader
 * features built into the site collect, why, who sees it and how to get it removed (DPDP Act, 2023).
 * Keep this in step with the code: comments, reader tips, polls, city choice, saved stories, dark mode, listen.
 */
export function PrivacyAddendum({ lang }: { lang: Lang }) {
  const hi = lang === 'hi'
  const rows = hi
    ? [
        ['टिप्पणी (Comment)', 'आपका लिखा नाम और टिप्पणी', 'खबर के नीचे दिखाने के लिए — संपादक की मंज़ूरी के बाद ही', 'मंज़ूर टिप्पणी और नाम सबको; बाकी सिर्फ़ हमारे संपादकों को'],
        ['“आप भी खबर भेजें”', 'नाम, मोबाइल नंबर (आप दें तो), शहर और आपकी भेजी जानकारी', 'जानकारी की पुष्टि करके खबर बनाने के लिए', 'सिर्फ़ हमारे संपादकों को — नंबर कभी छापा या किसी को दिया नहीं जाता'],
        ['Poll (आपकी राय)', 'आपने कौन-सा विकल्प चुना (नाम के बिना)', 'नतीजे दिखाने और एक व्यक्ति का एक ही वोट रखने के लिए', 'सिर्फ़ कुल गिनती सबको दिखती है'],
        ['स्पैम से बचाव', 'आपके नेटवर्क पते (IP) का एक गुप्त कोड (hash) — असली पता हम नहीं रखते', 'एक ही जगह से बार-बार टिप्पणी / वोट / संदेश रोकने के लिए', 'किसी को नहीं'],
      ]
    : [
        ['Comments', 'The name you type and your comment', 'To show it under the story — only after an editor approves it', 'Approved comment and name: everyone; the rest: our editors only'],
        ['“Send us news”', 'Name, mobile number (if you give it), city and the information you send', 'To verify the information and report on it', 'Our editors only — the number is never published or shared'],
        ['Polls', 'Which option you chose (without your name)', 'To show results and keep one vote per person', 'Only the totals are public'],
        ['Spam protection', 'A one-way code (hash) of your network address (IP) — we do not keep the address itself', 'To stop repeated comments / votes / messages from one place', 'No one'],
      ]
  const head = hi ? ['सुविधा', 'हम क्या लेते हैं', 'क्यों', 'किसे दिखता है'] : ['Feature', 'What we collect', 'Why', 'Who can see it']
  return (
    <section className="privacy-add" aria-label={hi ? 'पाठकों की जानकारी' : 'Reader information'}>
      <h2>{hi ? 'आपकी भेजी जानकारी का हम क्या करते हैं' : 'What we do with information you send us'}</h2>
      <div className="privacy-table">
        <table>
          <thead>
            <tr>
              {head.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]}>
                {r.map((c, i) => (
                  <td key={i} data-label={head[i]}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>{hi ? 'जो सिर्फ़ आपके फ़ोन / ब्राउज़र में रहता है' : 'What stays only in your phone / browser'}</h3>
      <p>
        {hi
          ? 'आपका चुना शहर (“आपके शहर की खबरें”), “बाद में पढ़ें” में सेव की गई खबरें, डार्क मोड की पसंद, टिप्पणी के लिए लिखा नाम और यह कि आपने किस poll में वोट दिया — ये सब सिर्फ़ आपके अपने ब्राउज़र में रखे जाते हैं, हमारे सर्वर पर नहीं। ब्राउज़र का डेटा साफ़ करने पर ये मिट जाते हैं। “खबर सुनें” आपके फ़ोन की अपनी आवाज़ से चलता है; खबर का पाठ कहीं नहीं भेजा जाता।'
          : 'Your chosen city, stories saved with “Read later”, your dark-mode choice, the name you typed for comments and which polls you voted in are kept only in your own browser, not on our servers. Clearing your browser data removes them. “Listen” uses your device’s own voice; the story text is not sent anywhere.'}
      </p>
      <h3>{hi ? 'आपके अधिकार' : 'Your rights'}</h3>
      <ul>
        <li>{hi ? 'आप अपनी टिप्पणी या भेजी हुई जानकारी हटवा सकते हैं या उसमें सुधार करवा सकते हैं।' : 'You can ask us to delete or correct your comment or the information you sent.'}</li>
        <li>{hi ? 'आप पूछ सकते हैं कि आपकी कौन-सी जानकारी हमारे पास है।' : 'You can ask what information of yours we hold.'}</li>
        <li>{hi ? 'हम आपकी जानकारी किसी को बेचते नहीं हैं और विज्ञापन के लिए इस्तेमाल नहीं करते।' : 'We do not sell this information or use it for advertising.'}</li>
        <li>{hi ? '18 साल से कम उम्र के पाठक अपने माता-पिता / अभिभावक की अनुमति से ही जानकारी भेजें।' : 'Readers under 18 should send information only with a parent’s or guardian’s permission.'}</li>
      </ul>
      <p>
        {hi ? 'इनमें से किसी भी बात के लिए हमारे शिकायत अधिकारी को लिखें: ' : 'For any of these, write to our Grievance Officer: '}
        <Link href={lp(lang, '/grievance')}>{hi ? 'शिकायत निवारण पेज' : 'Grievance Redressal page'}</Link>
        {hi ? '। हम 15 दिन के भीतर जवाब देने की कोशिश करते हैं।' : '. We try to respond within 15 days.'}
      </p>
    </section>
  )
}
