import { headers } from 'next/headers'
import { cache } from 'react'

export type Lang = 'hi' | 'en'
export const LANGS: Lang[] = ['hi', 'en']

/** Set by src/middleware.ts: /en/... → "en", everything else → "hi". */
export const getLang = cache(async (): Promise<Lang> => {
  const h = await headers()
  return h.get('x-lang') === 'en' ? 'en' : 'hi'
})

/** Current path without the /en prefix (for the language switch). */
export const getPath = cache(async (): Promise<string> => {
  const h = await headers()
  return h.get('x-path') || '/'
})

/** Prefix an internal path for the language. */
export const lp = (lang: Lang, path = '/') => {
  if (lang === 'hi') return path
  return path === '/' ? '/en' : `/en${path.startsWith('/') ? '' : '/'}${path}`
}

const dict = {
  home: { hi: 'होम', en: 'Home' },
  webStories: { hi: 'वेब स्टोरी', en: 'Web Stories' },
  webStoriesTitle: { hi: 'वेब स्टोरीज़', en: 'Web Stories' },
  reels: { hi: 'रील्स', en: 'Reels' },
  breaking: { hi: 'ब्रेकिंग', en: 'Breaking' },
  trending: { hi: 'ट्रेंडिंग', en: 'Trending' },
  latest: { hi: 'ताज़ा ख़बरें', en: 'Latest News' },
  topStories: { hi: 'मुख्य ख़बरें', en: 'Top Stories' },
  seeMore: { hi: 'और देखें', en: 'See all' },
  readFull: { hi: 'पूरी ख़बर पढ़ें', en: 'Read full story' },
  alsoRead: { hi: 'ये भी पढ़ें', en: 'Also read' },
  share: { hi: 'शेयर करें', en: 'Share' },
  copyLink: { hi: 'लिंक कॉपी करें', en: 'Copy link' },
  copied: { hi: 'लिंक कॉपी हो गया', en: 'Link copied' },
  search: { hi: 'खोजें', en: 'Search' },
  searchTitle: { hi: 'ख़बर खोजें', en: 'Search news' },
  searchPlaceholder: { hi: 'जैसे: IPL, मौसम, बजट…', en: 'e.g. IPL, weather, budget…' },
  results: { hi: 'नतीजे', en: 'results' },
  resultsFor: { hi: 'के लिए', en: 'for' },
  noResults: { hi: 'कुछ नहीं मिला। दूसरे शब्द से खोजें।', en: 'Nothing found. Try another word.' },
  prev: { hi: 'पिछला पेज', en: 'Previous' },
  next: { hi: 'अगला पेज', en: 'Next' },
  page: { hi: 'पेज', en: 'Page' },
  followTitle: { hi: 'हर ख़बर सबसे पहले', en: 'Get every story first' },
  followText: {
    hi: 'टुकूर टुकुर को फॉलो करें और ब्रेकिंग न्यूज़ सीधे फ़ोन पर पाएँ।',
    en: 'Follow Tukoor Tukur for breaking news straight to your phone.',
  },
  whatsapp: { hi: 'WhatsApp चैनल', en: 'WhatsApp Channel' },
  live: { hi: 'LIVE', en: 'LIVE' },
  lastUpdate: { hi: 'आख़िरी अपडेट', en: 'Last updated' },
  autoRefresh: { hi: 'पेज अपने आप रिफ्रेश होता है', en: 'This page refreshes automatically' },
  firstUpdate: { hi: 'पहला अपडेट जल्द आ रहा है…', en: 'First update coming soon…' },
  minRead: { hi: 'मिनट में पढ़ें', en: 'min read' },
  source: { hi: 'स्रोत', en: 'Source' },
  photo: { hi: 'फ़ोटो', en: 'Photo' },
  aiImage: { hi: 'AI चित्रण', en: 'AI image' },
  aiImageNote: { hi: 'प्रतीकात्मक चित्र — AI से बना', en: 'Representative image — AI generated' },
  aiAssisted: { hi: 'इस खबर को लिखने में AI की सहायता ली गई है। प्रकाशन से पहले हमारे संपादक ने इसे जाँचा है।', en: 'AI assistance was used in writing this story. Our editor checked it before publishing.' },
  updated: { hi: 'अपडेट', en: 'Updated' },
  desk: { hi: 'डेस्क', en: 'Desk' },
  categories: { hi: 'श्रेणियाँ', en: 'Categories' },
  info: { hi: 'जानकारी', en: 'Information' },
  rights: { hi: 'सर्वाधिकार सुरक्षित।', en: 'All rights reserved.' },
  ad: { hi: 'विज्ञापन', en: 'Advertisement' },
  emptyCat: { hi: 'इस श्रेणी में अभी कोई ख़बर नहीं है।', en: 'No stories in this category yet.' },
  emptyTag: { hi: 'इस टैग में अभी कोई ख़बर नहीं।', en: 'No stories with this tag yet.' },
  emptyAuthor: { hi: 'अभी कोई ख़बर नहीं।', en: 'No stories yet.' },
  noStories: { hi: 'अभी कोई स्टोरी नहीं है।', en: 'No stories yet.' },
  noReels: { hi: 'अभी कोई रील नहीं है।', en: 'No reels yet.' },
  welcome: { hi: 'टुकूर टुकुर में आपका स्वागत है!', en: 'Welcome to Tukoor Tukur!' },
  welcomeText: {
    hi: 'ताज़ा ख़बरें बस आने ही वाली हैं। तब तक हमारे स्तंभ पढ़िए या सोशल मीडिया पर जुड़िए।',
    en: 'Fresh stories are on their way. Meanwhile, read our columns or follow us on social media.',
  },
  openAdmin: { hi: 'Admin panel खोलें', en: 'Open admin panel' },
  notFound: { hi: 'यह पेज नहीं मिला', en: 'Page not found' },
  notFoundText: {
    hi: 'हो सकता है लिंक बदल गया हो या ख़बर हटा दी गई हो।',
    en: 'The link may have changed or the story was removed.',
  },
  goHome: { hi: 'होमपेज पर जाएँ', en: 'Go to homepage' },
  or: { hi: 'या', en: 'or' },
  play: { hi: 'चलाएँ', en: 'Play' },
  video: { hi: 'वीडियो', en: 'Video' },
  skip: { hi: 'मुख्य सामग्री पर जाएँ', en: 'Skip to content' },
  author: { hi: 'लेखक', en: 'Author' },
  latestNewsIn: { hi: 'से जुड़ी ताज़ा ख़बरें, अपडेट और वायरल न्यूज़ हिंदी में।', en: 'latest news, updates and viral stories.' },
  newsSuffix: { hi: 'समाचार', en: 'News' },
  swipeUp: { hi: 'पूरी ख़बर पढ़ने के लिए नीचे टैप करें', en: 'Tap below to read the full story' },
  preview: { hi: 'Preview — ये draft है, अभी publish नहीं हुआ', en: 'Preview — this is a draft, not published yet' },
  cookieText: {
    hi: 'हम साइट को बेहतर बनाने और विज्ञापन दिखाने के लिए कुकीज़ का इस्तेमाल करते हैं। आपकी अनुमति के बिना विश्लेषण/निजी विज्ञापन कुकीज़ बंद रहेंगी।',
    en: 'We use cookies to improve the site and show ads. Analytics and personalised-ad cookies stay off unless you allow them.',
  },
  privacyPolicy: { hi: 'प्राइवेसी पॉलिसी', en: 'Privacy Policy' },
  accept: { hi: 'स्वीकार करें', en: 'Accept' },
  reject: { hi: 'सिर्फ़ ज़रूरी', en: 'Essential only' },
  grievance: { hi: 'शिकायत निवारण', en: 'Grievance Redressal' },
  sendNews: { hi: '📨 आप भी खबर भेजें', en: '📨 Send us news' },
  galleryTitle: { hi: 'तस्वीरों में', en: 'In pictures' },
  photosTitle: { hi: 'फोटो गैलरी', en: 'Photo gallery' },
  photosIntro: { hi: 'तस्वीरों में देखिए बड़ी खबरें।', en: 'The big stories in pictures.' },
  jobsTitle: { hi: 'नौकरी, रिज़ल्ट और एडमिट कार्ड', en: 'Jobs, results & admit cards' },
  jobsIntro: { hi: 'छत्तीसगढ़ और केंद्र की भर्तियाँ, रिज़ल्ट, एडमिट कार्ड और परीक्षा की तारीख़ें — हर एंट्री के साथ आधिकारिक लिंक।', en: 'Recruitment, results, admit cards and exam dates for Chhattisgarh and central bodies — each with the official link.' },
  themeDark: { hi: 'डार्क मोड चालू करें', en: 'Turn on dark mode' },
  themeLight: { hi: 'लाइट मोड चालू करें', en: 'Turn on light mode' },
  saveStory: { hi: 'बाद में पढ़ें', en: 'Read later' },
  savedStory: { hi: 'सेव हो गई', en: 'Saved' },
  savedList: { hi: 'सेव की गई खबरें', en: 'Saved stories' },
  savedTitle: { hi: 'सेव की गई खबरें', en: 'Saved stories' },
  savedIntro: { hi: 'जो खबरें आपने “बाद में पढ़ें” से सेव कीं, वे यहाँ हैं। ये सिर्फ़ इसी फ़ोन/ब्राउज़र में रहती हैं।', en: 'Stories you saved with “Read later”. They are kept only in this browser.' },
  savedEmpty: { hi: 'अभी कोई खबर सेव नहीं है। किसी खबर में “📑 बाद में पढ़ें” दबाएँ।', en: 'Nothing saved yet. Tap “📑 Read later” on any story.' },
  savedRemove: { hi: 'हटाएँ', en: 'Remove' },
  savedClear: { hi: 'सब हटाएँ', en: 'Clear all' },
  scoresTitle: { hi: 'लाइव स्कोर और नतीजे', en: 'Live scores & results' },
  scoresIntro: { hi: 'चुनाव नतीजों के रुझान और क्रिकेट मैचों का लाइव स्कोर — हर मिनट अपने-आप ताज़ा।', en: 'Election trends and live cricket scores — refreshed automatically every minute.' },
  sbWon: { hi: 'जीते', en: 'Won' },
  sbLeading: { hi: 'आगे', en: 'Leading' },
  sbTotal: { hi: 'कुल', en: 'Total' },
  sbMajority: { hi: 'बहुमत', en: 'Majority' },
  sbSeats: { hi: 'सीटें', en: 'seats' },
  sbUpdated: { hi: 'अपडेट:', en: 'Updated' },
  sbSourceEci: { hi: 'स्रोत: भारत निर्वाचन आयोग', en: 'Source: Election Commission of India' },
  sbSourceDesk: { hi: 'स्रोत: टुकूर टुकुर डेस्क', en: 'Source: Tukoor Tukur desk' },
  sbProvisional: { hi: 'रुझान/नतीजे अंतिम नहीं', en: 'trends, not final' },
  sbLive: { hi: 'लाइव', en: 'LIVE' },
  sbResult: { hi: 'नतीजा', en: 'Result' },
  sbUpcoming: { hi: 'आने वाला', en: 'Upcoming' },
  sbAll: { hi: 'पूरा स्कोरकार्ड देखें', en: 'Full scorecard' },
  sbNone: { hi: 'अभी कोई लाइव स्कोर या नतीजा नहीं चल रहा है।', en: 'Nothing live right now.' },
  sbUpdates: { hi: 'स्कोर के अपडेट', en: 'Score updates' },
  sbCricket: { hi: 'क्रिकेट लाइव स्कोर', en: 'Cricket live scores' },
  seatFind: { hi: 'अपनी सीट का नतीजा खोजें', en: 'Find your seat' },
  seatHint: { hi: 'सीट, उम्मीदवार या पार्टी का नाम (English में) लिखें…', en: 'Type a seat, candidate or party…' },
  seatWon: { hi: 'जीते', en: 'Won' },
  seatLeading: { hi: 'आगे', en: 'Leading' },
  seatSecond: { hi: 'दूसरे नंबर पर', en: 'Runner-up' },
  seatRound: { hi: 'राउंड', en: 'round' },
  seatAll: { hi: 'सभी सीटें देखें', en: 'Show all seats' },
  sendNewsCity: { hi: 'आपके शहर में कुछ हुआ है? हमें खबर भेजें', en: 'Something happened in your city? Send us the news' },
  grievanceOfficer: { hi: 'शिकायत अधिकारी', en: 'Grievance Officer' },
  editor: { hi: 'संपादक', en: 'Editor' },
  publisher: { hi: 'प्रकाशक', en: 'Publisher' },
  sponsored: { hi: 'प्रायोजित', en: 'Sponsored' },
  sponsoredBy: { hi: 'प्रायोजक', en: 'Sponsored by' },
  correction: { hi: 'सुधार', en: 'Correction' },
  advertiseCta: { hi: 'यहाँ अपना विज्ञापन दें', en: 'Advertise with us' },
  advertise: { hi: 'विज्ञापन दें', en: 'Advertise' },
  autoTranslated: { hi: 'यह ख़बर अंग्रेज़ी से अनुवादित है', en: 'This story was translated from Hindi' },
  columns: { hi: 'स्तंभ', en: 'Columns' },
  columnsTitle: { hi: 'स्तंभ और विचार', en: 'Columns & Opinion' },
  columnsIntro: {
    hi: 'हमारे स्तंभकारों और लेखकों की नियमित कलम — गाँव से शहर तक, खेल से राजनीति तक।',
    en: 'Regular columns and views from our writers — from villages to cities, sport to politics.',
  },
  column: { hi: 'स्तंभ', en: 'Column' },
  opinion: { hi: 'विचार', en: 'Opinion' },
  allColumns: { hi: 'सभी स्तंभ', en: 'All columns' },
  latestColumns: { hi: 'ताज़ा लेख', en: 'Latest pieces' },
  opinionNote: {
    hi: 'ये लेखक के निजी विचार हैं। टुकूर टुकुर का इनसे सहमत होना ज़रूरी नहीं।',
    en: 'These are the personal views of the writer and do not necessarily reflect those of Tukoor Tukur.',
  },
  writes: { hi: 'लिखते हैं', en: 'Writes on' },
  writeForUs: { hi: 'हमारे लिए लिखें', en: 'Write for us' },
  writeForUsText: {
    hi: 'आपके पास अपने इलाक़े की ख़बर, ज़मीनी अनुभव या किसी विषय की गहरी समझ है? टुकूर टुकुर पर स्तंभकार या गेस्ट लेखक बनिए।',
    en: 'Have local news, lived experience or deep knowledge of a subject? Become a columnist or guest writer on Tukoor Tukur.',
  },
  team: { hi: 'हमारी टीम', en: 'Our team' },
  more: { hi: 'और', en: 'More' },
  login: { hi: 'लॉगिन', en: 'Login' },
  pushOn: { hi: 'नई ख़बरों की सूचना चालू करें', en: 'Turn on news alerts' },
  pushOff: { hi: 'सूचना बंद करें', en: 'Turn off news alerts' },
  pushAsk: { hi: 'बड़ी ख़बरें सबसे पहले पाएँ — सूचना (notification) चालू करें?', en: 'Get big stories first — turn on notifications?' },
  pushYes: { hi: 'हाँ, चालू करें', en: 'Yes, turn on' },
  pushLater: { hi: 'अभी नहीं', en: 'Not now' },
  pushBlocked: { hi: 'आपके ब्राउज़र में सूचना बंद है। ब्राउज़र की साइट सेटिंग में जाकर Notifications को Allow करें।', en: 'Notifications are blocked in your browser. Allow them in the site settings.' },
  pushDone: { hi: 'सूचना चालू हो गई!', en: 'Alerts are on!' },
  subTitle: { hi: 'ख़बरें सीधे आपके पास', en: 'News straight to you' },
  subText: {
    hi: 'ईमेल या WhatsApp पर दिन की बड़ी ख़बरें पाएँ। कभी भी बंद कर सकते हैं।',
    en: 'Get the day’s top stories on email or WhatsApp. Stop anytime.',
  },
  subName: { hi: 'नाम (optional)', en: 'Name (optional)' },
  subEmail: { hi: 'ईमेल', en: 'Email' },
  subWhatsapp: { hi: 'WhatsApp नंबर', en: 'WhatsApp number' },
  subConsent: {
    hi: 'मैं टुकूर टुकुर से ईमेल/WhatsApp पर ख़बरें पाने की सहमति देता/देती हूँ (प्राइवेसी पॉलिसी के अनुसार)।',
    en: 'I agree to receive news from Tukoor Tukur by email/WhatsApp (as per the Privacy Policy).',
  },
  subButton: { hi: 'जुड़ें', en: 'Subscribe' },
  subOk: { hi: 'धन्यवाद! आप जुड़ गए।', en: 'Thank you! You are subscribed.' },
  subAgain: { hi: 'आप पहले से जुड़े हैं — जानकारी अपडेट कर दी।', en: 'You were already subscribed — details updated.' },
  subInvalid: { hi: 'सही ईमेल या 10 अंकों का भारतीय मोबाइल नंबर लिखें।', en: 'Enter a valid email or a 10-digit Indian mobile number.' },
  subNeedConsent: { hi: 'आगे बढ़ने के लिए सहमति वाला बॉक्स चुनें।', en: 'Please tick the consent box.' },
  subServer: { hi: 'अभी नहीं हो पाया, थोड़ी देर बाद कोशिश करें।', en: 'Could not save right now, please try again.' },
  googleNews: { hi: 'Google News पर फ़ॉलो करें', en: 'Follow on Google News' },
  subscribe: { hi: 'ख़बरें पाएँ', en: 'Get news' },
  homeH1: { hi: 'टुकूर टुकुर — ताज़ा हिंदी ख़बरें, ब्रेकिंग न्यूज़ और वायरल वीडियो', en: 'Tukoor Tukur — latest news, breaking stories and viral videos' },
  latestTitle: { hi: 'ताज़ा ख़बरें — हर पल की अपडेट', en: 'Latest News — every update' },
  latestIntro: { hi: 'देश, राज्य, खेल, मनोरंजन — सभी ख़बरें सबसे नई पहले।', en: 'India, states, sports, entertainment — all stories, newest first.' },
  liveTitle: { hi: 'लाइव अपडेट', en: 'Live Updates' },
  liveIntro: { hi: 'बड़ी घटनाओं की पल-पल की जानकारी।', en: 'Minute-by-minute coverage of big events.' },
  ended: { hi: 'समाप्त', en: 'Ended' },
  allLive: { hi: 'सभी लाइव', en: 'All live' },
  teamIntro: { hi: 'टुकूर टुकुर की संपादकीय टीम — जो हर ख़बर को जाँचकर आप तक पहुँचाती है।', en: 'The Tukoor Tukur newsroom — the people who check every story before it reaches you.' },
  nextStory: { hi: 'अगली ख़बर', en: 'Next story' },
  smaller: { hi: 'अक्षर छोटे करें', en: 'Smaller text' },
  bigger: { hi: 'अक्षर बड़े करें', en: 'Bigger text' },
  listen: { hi: 'खबर सुनें', en: 'Listen' },
  listenPause: { hi: 'रोकें', en: 'Pause' },
  listenResume: { hi: 'आगे सुनें', en: 'Resume' },
  listenStop: { hi: 'बंद करें', en: 'Stop' },
  listenSpeed: { hi: 'रफ़्तार बदलें', en: 'Change speed' },
  listenNoVoice: { hi: 'इस फ़ोन/ब्राउज़र में हिंदी आवाज़ नहीं मिली — फ़ोन की Settings → Text-to-speech में हिंदी जोड़ें।', en: 'No voice for this language was found on this device.' },
  myCity: { hi: 'आपके शहर की खबरें', en: 'News from your city' },
  myCityChoose: { hi: 'अपना शहर / ज़िला चुनें:', en: 'Choose your city / district:' },
  myCityPick: { hi: '— चुनें —', en: '— Select —' },
  myCityChange: { hi: 'शहर बदलें', en: 'Change city' },
  myCityEmpty: { hi: 'अभी इस शहर की कोई ताज़ा खबर नहीं है। जल्द ही यहाँ दिखेगी।', en: 'No recent stories from this city yet.' },
  myCityMore: { hi: 'इस शहर की और खबरें', en: 'More from this city' },
  myCityCg: { hi: 'छत्तीसगढ़', en: 'Chhattisgarh' },
  myCityOther: { hi: 'देश के बड़े शहर', en: 'Other cities' },
  loading: { hi: 'खबरें आ रही हैं…', en: 'Loading…' },
  cTitle: { hi: 'आपकी टिप्पणी', en: 'Comments' },
  cNone: { hi: 'अभी कोई टिप्पणी नहीं है। पहली टिप्पणी आप लिखें।', en: 'No comments yet. Be the first.' },
  cName: { hi: 'आपका नाम', en: 'Your name' },
  cText: { hi: 'अपनी बात लिखें…', en: 'Write your comment…' },
  cSend: { hi: 'टिप्पणी भेजें', en: 'Post comment' },
  cSending: { hi: 'भेज रहे हैं…', en: 'Sending…' },
  cThanks: { hi: '✅ धन्यवाद! आपकी टिप्पणी संपादक की मंज़ूरी के बाद यहाँ दिखेगी।', en: '✅ Thank you! Your comment will appear after our editor approves it.' },
  cRules: { hi: 'शालीन भाषा रखें। गाली, नफ़रत, निजी जानकारी या लिंक वाली टिप्पणी नहीं छपेगी।', en: 'Be civil. Abuse, hate, personal details or links will not be published.' },
  cShort: { hi: 'नाम और टिप्पणी पूरी लिखें।', en: 'Please fill in your name and comment.' },
  cLink: { hi: 'टिप्पणी में लिंक / वेबसाइट का नाम न डालें।', en: 'Please do not include links.' },
  cSlow: { hi: 'आपने अभी कई टिप्पणियाँ भेजी हैं — थोड़ी देर बाद कोशिश करें।', en: 'You have posted several comments — please try again later.' },
  cError: { hi: 'टिप्पणी नहीं भेजी जा सकी। दोबारा कोशिश करें।', en: 'Could not post. Please try again.' },
  cReply: { hi: 'टुकूर टुकुर का जवाब', en: 'Tukoor Tukur replies' },
  pollTitle: { hi: 'आपकी राय', en: 'Your opinion' },
  pollVote: { hi: 'वोट दें', en: 'Vote' },
  pollVotes: { hi: 'वोट', en: 'votes' },
  pollThanks: { hi: '✅ आपका वोट दर्ज हो गया।', en: '✅ Your vote is in.' },
  pollAlready: { hi: 'आप पहले ही वोट दे चुके हैं।', en: 'You have already voted.' },
  pollError: { hi: 'वोट दर्ज नहीं हुआ। दोबारा कोशिश करें।', en: 'Could not record your vote.' },
  backToTop: { hi: 'ऊपर जाएँ', en: 'Back to top' },
  staffLogin: { hi: 'टीम लॉगिन (Admin)', en: 'Team login (Admin)' },
} as const

export type Key = keyof typeof dict
export const t = (lang: Lang, key: Key): string => dict[key][lang]

const LOCALE: Record<Lang, string> = { hi: 'hi-IN', en: 'en-IN' }
const IST = 'Asia/Kolkata'

export const formatDate = (iso: string | null | undefined, lang: Lang) =>
  iso
    ? new Intl.DateTimeFormat(LOCALE[lang], {
        timeZone: IST,
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }).format(new Date(iso))
    : ''

export const formatTime = (iso: string | null | undefined, lang: Lang) =>
  iso ? new Intl.DateTimeFormat(LOCALE[lang], { timeZone: IST, hour: 'numeric', minute: '2-digit' }).format(new Date(iso)) : ''

export const timeAgo = (iso: string | null | undefined, lang: Lang) => {
  if (!iso) return ''
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  const hi = lang === 'hi'
  if (s < 60) return hi ? 'अभी' : 'just now'
  if (s < 3600) return hi ? `${Math.floor(s / 60)} मिनट पहले` : `${Math.floor(s / 60)} min ago`
  if (s < 86400) return hi ? `${Math.floor(s / 3600)} घंटे पहले` : `${Math.floor(s / 3600)} hr ago`
  if (s < 86400 * 7) return hi ? `${Math.floor(s / 86400)} दिन पहले` : `${Math.floor(s / 86400)} days ago`
  return formatDate(iso, lang).split(',')[0]
}

/** Metadata `alternates` for a page that exists in both languages (path without /en). */
/** True when a text is mostly Devanagari (an English page still showing the Hindi fallback). */
export const looksHindi = (s?: string | null) => {
  if (!s) return false
  const deva = (s.match(/[\u0900-\u097F]/g) || []).length
  const letters = (s.match(/[A-Za-z\u0900-\u097F]/g) || []).length || 1
  return deva / letters > 0.3
}

export const alternatesFor = (lang: Lang, path: string) => ({
  canonical: lp(lang, path),
  languages: { 'hi-IN': lp('hi', path), 'en-IN': lp('en', path), 'x-default': lp('hi', path) },
})

/** Labels for the subscribe form. */
export const subLabels = (lang: Lang) => ({
  title: t(lang, 'subTitle'),
  text: t(lang, 'subText'),
  name: t(lang, 'subName'),
  email: t(lang, 'subEmail'),
  whatsapp: t(lang, 'subWhatsapp'),
  consent: t(lang, 'subConsent'),
  button: t(lang, 'subButton'),
  ok: t(lang, 'subOk'),
  again: t(lang, 'subAgain'),
  invalid: t(lang, 'subInvalid'),
  needConsent: t(lang, 'subNeedConsent'),
  server: t(lang, 'subServer'),
})
