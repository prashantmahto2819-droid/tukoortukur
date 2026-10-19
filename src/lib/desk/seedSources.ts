/**
 * Default source list ("Default list load karein" button). Feeds that move or break show their
 * error on the Sources tab and pause themselves after repeated failures — fix the URL there.
 * Newspapers are "signal" only: headline + link as a tip, their text is never used.
 */
export type SeedSource = {
  name: string
  kind: 'govt' | 'agency' | 'intl' | 'sports' | 'signal' | 'factcheck' | 'trends'
  region: 'cg' | 'national' | 'world' | 'sports'
  rights: 'open' | 'press' | 'licensed' | 'signal'
  url: string
  feedType?: 'rss' | 'page'
  linkPattern?: string
  skipPattern?: string
  lang: 'hi' | 'en'
  creditLine?: string
  category?: string
  intervalMin?: number
  /** false = added switched off (site blocks automated readers today; try "Test" later) */
  active?: boolean
}

// Checked from a data centre on 19 Oct 2026. Some Indian government sites block foreign /
// data-centre addresses; their error shows on the Sources tab ("Test" button) — not a code bug.
export const SEED_SOURCES: SeedSource[] = [
  // ---------- Government of India (open, credit) ----------
  { name: 'PIB — हिंदी विज्ञप्तियाँ', kind: 'govt', region: 'national', rights: 'open', url: 'https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=2&Regid=3', lang: 'hi', creditLine: 'स्रोत: पत्र सूचना कार्यालय (PIB)' },
  { name: 'PIB — English releases', kind: 'govt', region: 'national', rights: 'open', url: 'https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3', lang: 'en', creditLine: 'स्रोत: पत्र सूचना कार्यालय (PIB)' },
  {
    name: 'RBI — Press releases', kind: 'govt', region: 'national', rights: 'open', url: 'https://www.rbi.org.in/pressreleases_rss.xml', lang: 'en', creditLine: 'स्रोत: भारतीय रिज़र्व बैंक', category: 'business',
    skipPattern: 'Money Market Operations|Auction|Treasury Bill|Reserve Money|Variable Rate|Underwriting|State Government Securities|Weekly Statistical|Lending and Deposit Rates|Sale of|Cut-off|Directions under Section|Penalty|Cancels? (the )?Certificate|Monetary Penalty',
  },
  {
    name: 'SEBI — Press releases', kind: 'govt', region: 'national', rights: 'open', url: 'https://www.sebi.gov.in/sebirss.xml', lang: 'en', creditLine: 'स्रोत: सेबी', category: 'business',
    skipPattern: 'Appeal No|Recovery|Prohibitory Order|Release Order|Release of attachment|in the matter of|Settlement Order|Adjudicat|Order in respect|Notice of demand|Attachment|Summons|Exemption order|Corrigendum|Informal Guidance|Order dated',
  },
  { name: 'ISRO — Updates', kind: 'govt', region: 'national', rights: 'open', url: 'https://www.isro.gov.in/Updates.html', feedType: 'page', linkPattern: 'updates_', lang: 'en', creditLine: 'स्रोत: इसरो', category: 'science', intervalMin: 120 },
  { name: 'MEA — Press releases', kind: 'govt', region: 'world', rights: 'open', url: 'https://www.mea.gov.in/press-releases.htm', feedType: 'page', linkPattern: 'press-releases\\.htm\\?dtl', lang: 'en', creditLine: 'स्रोत: विदेश मंत्रालय', category: 'world', active: false },
  { name: 'Election Commission — Press notes', kind: 'govt', region: 'national', rights: 'open', url: 'https://www.eci.gov.in/press-releases/', feedType: 'page', linkPattern: 'press|notification', lang: 'en', creditLine: 'स्रोत: भारत निर्वाचन आयोग', category: 'politics', intervalMin: 60, active: false },

  // ---------- Chhattisgarh (open) ----------
  { name: 'छत्तीसगढ़ जनसंपर्क (DPR)', kind: 'govt', region: 'cg', rights: 'open', url: 'https://dprcg.gov.in/', lang: 'hi', creditLine: 'स्रोत: जनसंपर्क विभाग, छत्तीसगढ़', category: 'chhattisgarh' },
  { name: 'CGPSC — सूचनाएँ', kind: 'govt', region: 'cg', rights: 'open', url: 'https://psc.cg.gov.in/', feedType: 'page', linkPattern: '\\.pdf|notification|advertisement', lang: 'hi', creditLine: 'स्रोत: छत्तीसगढ़ लोक सेवा आयोग', category: 'jobs-education', intervalMin: 60 },
  { name: 'व्यापम छत्तीसगढ़ — सूचनाएँ', kind: 'govt', region: 'cg', rights: 'open', url: 'https://vyapamcg.cgstate.gov.in/', feedType: 'page', linkPattern: '\\.pdf|notice|exam', lang: 'hi', creditLine: 'स्रोत: छत्तीसगढ़ व्यावसायिक परीक्षा मंडल', category: 'jobs-education', intervalMin: 60 },

  // ---------- International (open / press) ----------
  { name: 'UN News — हिंदी', kind: 'intl', region: 'world', rights: 'open', url: 'https://news.un.org/feed/subscribe/hi/news/all/rss.xml', lang: 'hi', creditLine: 'स्रोत: UN News', category: 'world' },
  { name: 'WHO — News', kind: 'intl', region: 'world', rights: 'press', url: 'https://www.who.int/rss-feeds/news-english.xml', lang: 'en', creditLine: 'स्रोत: विश्व स्वास्थ्य संगठन (WHO)', category: 'health' },
  { name: 'NASA — News releases', kind: 'intl', region: 'world', rights: 'open', url: 'https://www.nasa.gov/news-release/feed/', lang: 'en', creditLine: 'स्रोत: NASA', category: 'science' },

  // ---------- Research: what India is searching (keywords only) ----------
  { name: 'Google Trends — India', kind: 'trends', region: 'national', rights: 'signal', url: 'https://trends.google.com/trending/rss?geo=IN', lang: 'en', intervalMin: 30 },

  // ---------- Newspapers & channels: headline + link only (tips) ----------
  { name: 'The Times of India', kind: 'signal', region: 'national', rights: 'signal', url: 'https://timesofindia.indiatimes.com/rssfeedstopstories.cms', lang: 'en' },
  { name: 'The Times of India — Raipur', kind: 'signal', region: 'cg', rights: 'signal', url: 'https://timesofindia.indiatimes.com/rssfeeds/7098551.cms', lang: 'en' },
  { name: 'Hindustan Times — India', kind: 'signal', region: 'national', rights: 'signal', url: 'https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml', lang: 'en' },
  { name: 'The Hindu — National', kind: 'signal', region: 'national', rights: 'signal', url: 'https://www.thehindu.com/news/national/feeder/default.rss', lang: 'en' },
  { name: 'The Economic Times', kind: 'signal', region: 'national', rights: 'signal', url: 'https://economictimes.indiatimes.com/rssfeedstopstories.cms', lang: 'en', category: 'business' },
  { name: 'दैनिक भास्कर — देश', kind: 'signal', region: 'national', rights: 'signal', url: 'https://www.bhaskar.com/rss-v1--category-1061.xml', lang: 'hi' },
  { name: 'हिंदुस्तान — देश', kind: 'signal', region: 'national', rights: 'signal', url: 'https://api.livehindustan.com/feeds/rss/national/rssfeed.xml', lang: 'hi' },
  { name: 'अमर उजाला', kind: 'signal', region: 'national', rights: 'signal', url: 'https://www.amarujala.com/rss/breaking-news.xml', lang: 'hi' },
  { name: 'हरिभूमि', kind: 'signal', region: 'cg', rights: 'signal', url: 'https://www.haribhoomi.com/feed', lang: 'hi' },
  { name: 'नवभारत (छत्तीसगढ़)', kind: 'signal', region: 'cg', rights: 'signal', url: 'https://navabharat.news/feed/', lang: 'hi' },
  { name: 'News on AIR — National', kind: 'signal', region: 'national', rights: 'signal', url: 'https://newsonair.gov.in/category/national/feed/', lang: 'en' },
  { name: 'BBC हिंदी', kind: 'signal', region: 'world', rights: 'signal', url: 'https://feeds.bbci.co.uk/hindi/rss.xml', lang: 'hi' },
  { name: 'Al Jazeera', kind: 'signal', region: 'world', rights: 'signal', url: 'https://www.aljazeera.com/xml/rss/all.xml', lang: 'en', category: 'world' },
  { name: 'ESPNcricinfo', kind: 'signal', region: 'sports', rights: 'signal', url: 'https://www.espncricinfo.com/rss/content/story/feeds/0.xml', lang: 'en', category: 'cricket' },
  { name: 'Sportstar', kind: 'signal', region: 'sports', rights: 'signal', url: 'https://sportstar.thehindu.com/feeder/default.rss', lang: 'en', category: 'sports' },
  // these block automated readers from data centres today — kept switched off; "Test" to retry
  { name: 'The Indian Express — India', kind: 'signal', region: 'national', rights: 'signal', url: 'https://indianexpress.com/section/india/feed/', lang: 'en', active: false },
  { name: 'The Tribune', kind: 'signal', region: 'national', rights: 'signal', url: 'https://www.tribuneindia.com/rss/feed?catId=7', lang: 'en', active: false },
  { name: 'The Telegraph', kind: 'signal', region: 'national', rights: 'signal', url: 'https://www.telegraphindia.com/feeds/rss.jsp?id=3', lang: 'en', active: false },
  { name: 'जनसत्ता', kind: 'signal', region: 'national', rights: 'signal', url: 'https://www.jansatta.com/feed/', lang: 'hi', active: false },
]
