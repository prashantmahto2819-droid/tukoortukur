/**
 * Source packs: groups of sources whose exact address isn't known in advance (district sites,
 * police, election-state offices). "Pack jodein" tries each candidate address from the live
 * server and adds only the ones that actually return headlines.
 */
export type Try = { url: string; feedType: 'rss' | 'page'; linkPattern?: string }
export type Candidate = {
  name: string
  region: 'cg' | 'national' | 'world' | 'sports'
  kind: 'govt' | 'signal'
  rights: 'open' | 'signal'
  lang: 'hi' | 'en'
  creditLine?: string
  category?: string
  intervalMin?: number
  tries: Try[]
}
export type Pack = { id: string; label: string; note: string; candidates: Candidate[] }

const NOTICE = '/notice/|press|news|vigyapti|samachar|release'
const OFFICE = 'press|news|notice|release|samachar|vigyapti|announcement|detail|circular'

/** National district website (S3WaaS): the same layout for every district. */
const district = (hi: string, hosts: string[]): Candidate => ({
  name: `जिला प्रशासन ${hi}`,
  region: 'cg',
  kind: 'govt',
  rights: 'open',
  lang: 'hi',
  creditLine: `स्रोत: जिला प्रशासन ${hi}`,
  category: 'chhattisgarh',
  intervalMin: 30,
  tries: hosts.flatMap((h) => [
    { url: `https://${h}/notice_category/press-release/`, feedType: 'page' as const, linkPattern: NOTICE },
    { url: `https://${h}/en/feed/`, feedType: 'rss' as const },
    { url: `https://${h}/notice_category/announcements/`, feedType: 'page' as const, linkPattern: NOTICE },
  ]),
})

const D: [string, string[]][] = [
  ['रायपुर', ['raipur.gov.in']],
  ['बिलासपुर', ['bilaspur.gov.in']],
  ['दुर्ग', ['durg.gov.in']],
  ['राजनांदगांव', ['rajnandgaon.gov.in']],
  ['कोरबा', ['korba.gov.in']],
  ['रायगढ़', ['raigarh.gov.in']],
  ['जांजगीर-चांपा', ['janjgir-champa.gov.in']],
  ['जशपुर', ['jashpur.nic.in', 'jashpur.gov.in']],
  ['सरगुजा', ['surguja.gov.in']],
  ['कोरिया', ['koriya.gov.in']],
  ['सूरजपुर', ['surajpur.gov.in']],
  ['बलरामपुर', ['balrampur.gov.in']],
  ['बस्तर', ['bastar.gov.in']],
  ['कांकेर', ['kanker.gov.in']],
  ['कोंडागांव', ['kondagaon.gov.in']],
  ['नारायणपुर', ['narayanpur.gov.in']],
  ['दंतेवाड़ा', ['dantewada.nic.in', 'dantewada.gov.in']],
  ['सुकमा', ['sukma.gov.in']],
  ['बीजापुर', ['bijapur.gov.in']],
  ['धमतरी', ['dhamtari.gov.in']],
  ['महासमुंद', ['mahasamund.gov.in']],
  ['गरियाबंद', ['gariaband.gov.in']],
  ['बलौदाबाजार', ['balodabazar.gov.in']],
  ['बेमेतरा', ['bemetara.gov.in']],
  ['बालोद', ['balod.gov.in']],
  ['कबीरधाम', ['kawardha.gov.in', 'kabirdham.gov.in']],
  ['मुंगेली', ['mungeli.gov.in']],
  ['गौरेला-पेंड्रा-मरवाही', ['gaurela-pendra-marwahi.cg.gov.in', 'gpm.cg.gov.in']],
  ['खैरागढ़-छुईखदान-गंडई', ['khairagarh-chhuikhadan-gandai.cg.gov.in', 'kcg.cg.gov.in']],
  ['मोहला-मानपुर-अंबागढ़ चौकी', ['mohla-manpur-ambagarhchowki.cg.gov.in', 'mmac.cg.gov.in']],
  ['सारंगढ़-बिलाईगढ़', ['sarangarh-bilaigarh.cg.gov.in', 'sarangarh.cg.gov.in']],
  ['सक्ती', ['sakti.cg.gov.in', 'sakti.gov.in']],
  ['मनेंद्रगढ़-चिरमिरी-भरतपुर', ['manendragarh-chirmiri-bharatpur.cg.gov.in', 'mcb.cg.gov.in']],
]

const office = (name: string, credit: string, urls: string[], extra: Partial<Candidate> = {}): Candidate => ({
  name,
  region: 'national',
  kind: 'govt',
  rights: 'open',
  lang: 'hi',
  creditLine: `स्रोत: ${credit}`,
  intervalMin: 30,
  ...extra,
  tries: urls.flatMap((u) => [
    { url: u, feedType: 'rss' as const },
    { url: u, feedType: 'page' as const, linkPattern: OFFICE },
  ]),
})

const JOBS = 'advt|advertis|recruit|vacanc|bharti|result|admit|notif|notice|exam|pariksha|selection|merit|counsel|syllabus|answer|\\.pdf'
/** A recruitment / exam body's own site: its notices feed the /jobs page. */
const jobs = (name: string, credit: string, urls: string[], extra: Partial<Candidate> = {}): Candidate => ({
  name,
  region: 'national',
  kind: 'govt',
  rights: 'open',
  lang: 'hi',
  creditLine: `स्रोत: ${credit}`,
  category: 'jobs-education',
  intervalMin: 60,
  ...extra,
  tries: urls.flatMap((u) => [
    { url: u, feedType: 'rss' as const },
    { url: u, feedType: 'page' as const, linkPattern: JOBS },
  ]),
})

const paper = (name: string, url: string, category?: string): Candidate => ({
  name,
  region: 'national',
  kind: 'signal',
  rights: 'signal',
  lang: 'hi',
  category,
  tries: [{ url, feedType: 'rss' }],
})

const papers = (name: string, urls: string[], category?: string): Candidate => ({
  name,
  region: 'national',
  kind: 'signal',
  rights: 'signal',
  lang: 'hi',
  category,
  tries: urls.map((url) => ({ url, feedType: 'rss' as const })),
})

/**
 * Space / science agencies. `open` = the agency's own licence lets the text be reused with credit
 * (Indian govt, US federal agencies, UK Open Government Licence, ESO's CC BY) → AI may read the release.
 * Everything else is a headline tip only (`signal`): the desk sees the headline + link, never the text.
 */
const sci = (name: string, credit: string, tries: Try[], open: boolean, extra: Partial<Candidate> = {}): Candidate => ({
  name,
  region: 'world',
  kind: open ? 'govt' : 'signal',
  rights: open ? 'open' : 'signal',
  lang: 'en',
  creditLine: `स्रोत: ${credit}`,
  category: 'science',
  intervalMin: 60,
  ...extra,
  tries,
})
const rss = (url: string): Try => ({ url, feedType: 'rss' })
const page = (url: string, linkPattern: string): Try => ({ url, feedType: 'page', linkPattern })

export const PACKS: Pack[] = [
  {
    id: 'topic-feeds',
    label: '🗂️ बाकी कैटेगरी — शिक्षा/नौकरी, स्वास्थ्य, अपराध, ज्योतिष, वायरल, ऑटो',
    note: 'अखबारों की विषय-वार feed (सिर्फ़ हेडलाइन-टिप)',
    candidates: [
      papers('अमर उजाला — शिक्षा', ['https://www.amarujala.com/rss/education.xml'], 'jobs-education'),
      papers('अमर उजाला — नौकरी', ['https://www.amarujala.com/rss/jobs.xml', 'https://www.amarujala.com/rss/naukri.xml'], 'jobs-education'),
      papers('अमर उजाला — अपराध', ['https://www.amarujala.com/rss/crime.xml'], 'crime'),
      papers('अमर उजाला — सेहत', ['https://www.amarujala.com/rss/health-fitness.xml', 'https://www.amarujala.com/rss/health.xml'], 'health'),
      papers('अमर उजाला — ज्योतिष', ['https://www.amarujala.com/rss/astrology.xml', 'https://www.amarujala.com/rss/jyotish.xml'], 'religion'),
      papers('अमर उजाला — अजब-गजब', ['https://www.amarujala.com/rss/bizarre-news.xml', 'https://www.amarujala.com/rss/ajab-gajab.xml'], 'viral'),
      papers('अमर उजाला — ऑटो', ['https://www.amarujala.com/rss/automobiles.xml', 'https://www.amarujala.com/rss/auto.xml'], 'tech'),
      papers('अमर उजाला — क्रिकेट', ['https://www.amarujala.com/rss/cricket.xml'], 'cricket'),
      { ...papers('Hindustan Times — Education', ['https://www.hindustantimes.com/feeds/rss/education/rssfeed.xml'], 'jobs-education'), lang: 'en' },
      { ...papers('Hindustan Times — Health', ['https://www.hindustantimes.com/feeds/rss/lifestyle/health/rssfeed.xml', 'https://www.hindustantimes.com/feeds/rss/health/rssfeed.xml'], 'health'), lang: 'en' },
      { ...papers('Hindustan Times — Trending', ['https://www.hindustantimes.com/feeds/rss/trending/rssfeed.xml'], 'viral'), lang: 'en' },
      { ...papers('Hindustan Times — Tech', ['https://www.hindustantimes.com/feeds/rss/technology/rssfeed.xml'], 'tech'), lang: 'en' },
      { ...papers('Hindustan Times — Science', ['https://www.hindustantimes.com/feeds/rss/science/rssfeed.xml'], 'science'), lang: 'en' },
      { ...papers('Hindustan Times — Lifestyle', ['https://www.hindustantimes.com/feeds/rss/lifestyle/rssfeed.xml'], 'lifestyle'), lang: 'en' },
    ],
  },
  {
    id: 'cg-districts',
    label: '🏛️ छत्तीसगढ़ — सभी 33 ज़िला प्रशासन',
    note: 'हर ज़िले की सरकारी वेबसाइट की प्रेस विज्ञप्ति / सूचनाएँ',
    candidates: D.map(([hi, hosts]) => district(hi, hosts)),
  },
  {
    id: 'cg-police',
    label: '👮 छत्तीसगढ़ पुलिस और जनसंपर्क',
    note: 'राज्य पुलिस, जनसंपर्क विभाग और मुख्यमंत्री कार्यालय की विज्ञप्तियाँ',
    candidates: [
      office('छत्तीसगढ़ पुलिस', 'छत्तीसगढ़ पुलिस', ['https://cgpolice.gov.in/', 'https://police.cg.gov.in/'], { region: 'cg', category: 'chhattisgarh' }),
      office('छत्तीसगढ़ जनसंपर्क — समाचार', 'जनसंपर्क विभाग, छत्तीसगढ़', ['https://dprcg.gov.in/', 'https://www.dprcg.gov.in/'], { region: 'cg', category: 'chhattisgarh', intervalMin: 15 }),
      office('मुख्यमंत्री छत्तीसगढ़', 'मुख्यमंत्री कार्यालय, छत्तीसगढ़', ['https://cmo.cg.gov.in/', 'https://cgstate.gov.in/'], { region: 'cg', category: 'chhattisgarh' }),
      office('छत्तीसगढ़ राज्य निर्वाचन आयोग', 'राज्य निर्वाचन आयोग, छत्तीसगढ़', ['https://sec.cg.gov.in/', 'https://cgsec.gov.in/'], { region: 'cg', category: 'politics' }),
      office('मुख्य निर्वाचन पदाधिकारी, छत्तीसगढ़', 'मुख्य निर्वाचन पदाधिकारी, छत्तीसगढ़', ['https://ceochhattisgarh.nic.in/'], { region: 'cg', category: 'politics' }),
    ],
  },
  {
    id: 'govt-jobs',
    label: '🎓 सरकारी नौकरी, रिज़ल्ट और परीक्षा — आधिकारिक साइटें',
    note: 'CGPSC, व्यापम, MPPSC, UPSC, SSC, बोर्ड आदि की अपनी साइटों की सूचनाएँ। जो भर्ती / रिज़ल्ट / एडमिट कार्ड / परीक्षा की हों, वे अपने-आप “नौकरी-रिज़ल्ट” पेज पर आधिकारिक लिंक के साथ जुड़ती हैं।',
    candidates: [
      jobs('CGPSC — छत्तीसगढ़ लोक सेवा आयोग', 'CGPSC', ['https://psc.cg.gov.in/Advertisement.php', 'https://psc.cg.gov.in/Notifications.php'], { region: 'cg' }),
      jobs('CG व्यापम', 'छत्तीसगढ़ व्यावसायिक परीक्षा मंडल', ['https://vyapamcg.cgstate.gov.in/', 'https://vyapam.cgstate.gov.in/'], { region: 'cg' }),
      jobs('छत्तीसगढ़ रोजगार', 'रोजगार एवं प्रशिक्षण संचालनालय, छत्तीसगढ़', ['https://erojgar.cg.gov.in/'], { region: 'cg' }),
      jobs('CG बोर्ड (CGBSE)', 'छत्तीसगढ़ माध्यमिक शिक्षा मंडल', ['https://cgbse.nic.in/'], { region: 'cg' }),
      jobs('CG उच्च न्यायालय — भर्ती', 'छत्तीसगढ़ उच्च न्यायालय', ['https://highcourt.cg.gov.in/'], { region: 'cg' }),
      jobs('MPPSC — मध्य प्रदेश लोक सेवा आयोग', 'MPPSC', ['https://mppsc.mp.gov.in/']),
      jobs('MP कर्मचारी चयन मंडल (ESB)', 'मध्य प्रदेश कर्मचारी चयन मंडल', ['https://esb.mp.gov.in/']),
      jobs('MP बोर्ड (MPBSE)', 'माध्यमिक शिक्षा मंडल, मध्य प्रदेश', ['https://mpbse.nic.in/']),
      jobs('UPSC', 'संघ लोक सेवा आयोग', ['https://upsc.gov.in/'], { lang: 'en' }),
      jobs('SSC — कर्मचारी चयन आयोग', 'कर्मचारी चयन आयोग', ['https://ssc.gov.in/'], { lang: 'en' }),
      jobs('IBPS', 'IBPS', ['https://www.ibps.in/'], { lang: 'en' }),
      jobs('NTA — राष्ट्रीय परीक्षा एजेंसी', 'राष्ट्रीय परीक्षा एजेंसी', ['https://nta.ac.in/', 'https://www.nta.ac.in/'], { lang: 'en' }),
      jobs('CBSE', 'केंद्रीय माध्यमिक शिक्षा बोर्ड', ['https://www.cbse.gov.in/'], { lang: 'en' }),
      jobs('रेलवे भर्ती बोर्ड (RRB) बिलासपुर', 'रेलवे भर्ती बोर्ड, बिलासपुर', ['https://rrbbilaspur.gov.in/'], { region: 'cg', lang: 'en' }),
    ],
  },
  {
    id: 'central-govt',
    label: '🏛️ केंद्र सरकार — PMO, मंत्रालय, RBI, मौसम विभाग और अन्य संस्थाएँ',
    note: 'PIB के अलावा केंद्र की अपनी साइटें: प्रधानमंत्री कार्यालय, विदेश, स्वास्थ्य, दूरसंचार, श्रम, कृषि मंत्रालय, नीति आयोग, RBI, TRAI, आयकर, GST, मौसम विभाग, UGC। सरकारी विज्ञप्ति AI पढ़ सकता है (स्रोत के नाम के साथ); DD News से सिर्फ़ हेडलाइन-टिप आती है। कई साइटें सिर्फ़ भारत के अंदर से खुलती हैं — वे India reader चालू रहने पर ही जुड़ेंगी।',
    candidates: [
      sci('प्रधानमंत्री कार्यालय (PMO)', 'प्रधानमंत्री कार्यालय', [rss('https://www.pmindia.gov.in/hi/feed/'), rss('https://www.pmindia.gov.in/en/feed/'), page('https://www.pmindia.gov.in/hi/news-updates/', 'news_updates|news-updates')], true, { region: 'national', lang: 'hi', category: 'politics', intervalMin: 30 }),
      sci('विदेश मंत्रालय (MEA)', 'विदेश मंत्रालय, भारत सरकार', [rss('https://www.mea.gov.in/rss/press-releases.xml'), page('https://www.mea.gov.in/press-releases.htm', 'press-releases')], true, { region: 'national', category: 'world', intervalMin: 30 }),
      sci('स्वास्थ्य मंत्रालय', 'स्वास्थ्य एवं परिवार कल्याण मंत्रालय', [page('https://www.mohfw.gov.in/', OFFICE + '|\\.pdf')], true, { region: 'national', category: 'health' }),
      sci('RBI — प्रेस विज्ञप्ति', 'भारतीय रिज़र्व बैंक', [rss('https://www.rbi.org.in/pressreleases_rss.xml')], true, { region: 'national', category: 'business', intervalMin: 30 }),
      sci('RBI — अधिसूचनाएँ', 'भारतीय रिज़र्व बैंक', [rss('https://www.rbi.org.in/notifications_rss.xml')], true, { region: 'national', category: 'business' }),
      sci('TRAI', 'भारतीय दूरसंचार विनियामक प्राधिकरण (TRAI)', [page('https://www.trai.gov.in/notifications/press-release', 'press-release|notifications')], true, { region: 'national', category: 'tech' }),
      sci('दूरसंचार विभाग (DoT)', 'दूरसंचार विभाग', [page('https://www.dot.gov.in/press-release', OFFICE)], true, { region: 'national', category: 'tech', intervalMin: 120 }),
      sci('आयकर विभाग — ताज़ा सूचनाएँ', 'आयकर विभाग', [page('https://www.incometax.gov.in/iec/foportal/latest-news', 'latest-news|news|press|notification')], true, { region: 'national', category: 'business', intervalMin: 120 }),
      sci('CBIC — GST', 'केंद्रीय अप्रत्यक्ष कर एवं सीमा शुल्क बोर्ड', [page('https://cbic-gst.gov.in/', 'press|notification|circular|news|\\.pdf')], true, { region: 'national', category: 'business', intervalMin: 120 }),
      sci('मौसम विभाग (IMD) — प्रेस विज्ञप्ति', 'भारत मौसम विज्ञान विभाग', [page('https://internal.imd.gov.in/pages/press_release_mausam.php', 'press_release|\\.pdf'), page('https://mausam.imd.gov.in/', 'press|warning|bulletin|\\.pdf')], true, { region: 'national', lang: 'en', intervalMin: 60 }),
      sci('नीति आयोग', 'नीति आयोग', [page('https://www.niti.gov.in/whats-new', OFFICE + '|whats-new')], true, { region: 'national', category: 'business', intervalMin: 120 }),
      sci('श्रम मंत्रालय', 'श्रम एवं रोज़गार मंत्रालय', [page('https://www.labour.gov.in/whatsnew', OFFICE + '|whatsnew|\\.pdf')], true, { region: 'national', category: 'jobs-education', intervalMin: 120 }),
      sci('कृषि मंत्रालय', 'कृषि एवं किसान कल्याण मंत्रालय', [page('https://agriwelfare.gov.in/en/WhatsNew', OFFICE + '|WhatsNew|\\.pdf')], true, { region: 'national', intervalMin: 120 }),
      sci('UGC — सूचनाएँ', 'विश्वविद्यालय अनुदान आयोग (UGC)', [page('https://www.ugc.gov.in/Notices', 'notice|\\.pdf|circular')], true, { region: 'national', category: 'jobs-education', intervalMin: 120 }),
      sci('DD News — देश', 'DD News', [rss('https://ddnews.gov.in/en/category/national/feed/')], false, { region: 'national', intervalMin: 30 }),
    ],
  },
  {
    id: 'space-science',
    label: '🚀 अंतरिक्ष और विज्ञान — ISRO, NASA, ESA, JAXA और बड़े देशों के केंद्र',
    note: 'भारत, अमेरिका, यूरोप, जापान, ब्रिटेन, कनाडा, जर्मनी, इटली, चीन की अंतरिक्ष / विज्ञान एजेंसियों की अपनी साइटें। ISRO, NASA, NOAA, NSF, UK Space Agency, ESO की प्रेस विज्ञप्ति AI पढ़ सकता है (खुला लाइसेंस, स्रोत के नाम के साथ); ESA, JAXA, DLR, ASI, CSA, CNSA से सिर्फ़ हेडलाइन-टिप आती है। सब “साइंस” में जाती हैं।',
    candidates: [
      sci('ISRO — Press releases', 'ISRO', [page('https://www.isro.gov.in/Press.html', 'press|update|mission|launch'), page('https://www.isro.gov.in/Updates.html', 'updates_')], true, { region: 'national', intervalMin: 30 }),
      sci('विज्ञान एवं प्रौद्योगिकी विभाग (DST)', 'विज्ञान एवं प्रौद्योगिकी विभाग, भारत सरकार', [rss('https://www.dst.gov.in/rss.xml'), page('https://www.dst.gov.in/whatsnew', OFFICE)], true, { region: 'national' }),
      sci('ICMR — Press releases', 'ICMR', [page('https://www.icmr.gov.in/press-releases', 'press|release|pdf')], true, { region: 'national', category: 'health' }),
      sci('NASA — सभी खबरें', 'NASA', [rss('https://www.nasa.gov/feed/')], true),
      sci('NASA Science', 'NASA', [rss('https://science.nasa.gov/feed/')], true),
      sci('NASA JPL', 'NASA/JPL-Caltech', [rss('https://www.jpl.nasa.gov/feeds/news/')], true),
      sci('NOAA (अमेरिका — मौसम, समुद्र)', 'NOAA', [rss('https://www.noaa.gov/rss.xml')], true, { intervalMin: 120 }),
      sci('NSF (अमेरिका — विज्ञान शोध)', 'U.S. National Science Foundation', [rss('https://www.nsf.gov/rss/rss_www_news.xml')], true, { intervalMin: 120 }),
      sci('UK Space Agency', 'UK Space Agency', [rss('https://www.gov.uk/government/organisations/uk-space-agency.atom')], true, { intervalMin: 120 }),
      sci('ESO — European Southern Observatory', 'ESO', [rss('https://www.eso.org/public/news/feed/')], true, { intervalMin: 120 }),
      sci('ESA — European Space Agency', 'ESA', [rss('https://www.esa.int/rss/latest-news-homepage.rss'), rss('https://www.esa.int/rssfeed/TopNews')], false),
      sci('JAXA — जापान', 'JAXA', [rss('https://global.jaxa.jp/rss/press.rdf')], false, { intervalMin: 120 }),
      sci('DLR — जर्मनी', 'DLR', [page('https://www.dlr.de/en/latest/news', '/latest/news/')], false, { intervalMin: 120 }),
      sci('ASI — इटली', 'ASI', [rss('https://www.asi.it/en/feed/')], false, { intervalMin: 120 }),
      sci('CSA — कनाडा', 'Canadian Space Agency', [rss('https://www.asc-csa.gc.ca/eng/rss/news.xml'), page('https://www.asc-csa.gc.ca/eng/news/', '/eng/news/articles/')], false, { intervalMin: 120 }),
      sci('CNSA — चीन', 'CNSA', [page('https://www.cnsa.gov.cn/english/n6465652/n6465653/index.html', '/english/n6465652/')], false, { intervalMin: 120 }),
    ],
  },
  {
    id: 'election-2027',
    label: '🗳️ चुनावी राज्य 2027 — UP, पंजाब, उत्तराखंड, गोवा, मणिपुर',
    note: 'चुनाव आयोग, राज्यों के मुख्य निर्वाचन अधिकारी और सूचना विभाग + अखबारों की राज्य feed',
    candidates: [
      office('भारत निर्वाचन आयोग — प्रेस नोट', 'भारत निर्वाचन आयोग', ['https://www.eci.gov.in/press-releases/', 'https://eci.gov.in/'], { category: 'politics', lang: 'en' }),
      office('CEO उत्तर प्रदेश', 'मुख्य निर्वाचन अधिकारी, उत्तर प्रदेश', ['https://ceouttarpradesh.nic.in/'], { category: 'uttar-pradesh' }),
      office('सूचना विभाग उत्तर प्रदेश', 'सूचना एवं जनसंपर्क विभाग, उत्तर प्रदेश', ['https://information.up.gov.in/'], { category: 'uttar-pradesh' }),
      office('CEO पंजाब', 'मुख्य निर्वाचन अधिकारी, पंजाब', ['https://ceopunjab.gov.in/'], { category: 'politics', lang: 'en' }),
      office('सूचना विभाग पंजाब', 'सूचना एवं जनसंपर्क विभाग, पंजाब', ['https://diprpunjab.gov.in/', 'https://punjab.gov.in/'], { category: 'politics', lang: 'en' }),
      office('CEO उत्तराखंड', 'मुख्य निर्वाचन अधिकारी, उत्तराखंड', ['https://ceo.uk.gov.in/'], { category: 'politics' }),
      office('सूचना विभाग उत्तराखंड', 'सूचना एवं लोक संपर्क विभाग, उत्तराखंड', ['https://uttarainformation.gov.in/'], { category: 'politics' }),
      office('CEO गोवा', 'मुख्य निर्वाचन अधिकारी, गोवा', ['https://ceogoa.gov.in/'], { category: 'politics', lang: 'en' }),
      office('सूचना विभाग गोवा', 'सूचना एवं प्रचार विभाग, गोवा', ['https://dip.goa.gov.in/'], { category: 'politics', lang: 'en' }),
      office('CEO मणिपुर', 'मुख्य निर्वाचन अधिकारी, मणिपुर', ['https://ceomanipur.nic.in/'], { category: 'politics', lang: 'en' }),
      office('सूचना विभाग मणिपुर', 'सूचना एवं जनसंपर्क विभाग, मणिपुर', ['https://dipr.manipur.gov.in/'], { category: 'politics', lang: 'en' }),
      paper('अमर उजाला — पंजाब', 'https://www.amarujala.com/rss/punjab.xml'),
      paper('अमर उजाला — उत्तराखंड', 'https://www.amarujala.com/rss/uttarakhand.xml'),
    ],
  },
]
