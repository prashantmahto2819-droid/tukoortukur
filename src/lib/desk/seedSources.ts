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
  lang: 'hi' | 'en'
  creditLine?: string
  category?: string
  intervalMin?: number
}

export const SEED_SOURCES: SeedSource[] = [
  // ---------- Government of India (open, credit) ----------
  { name: 'PIB — हिंदी विज्ञप्तियाँ', kind: 'govt', region: 'national', rights: 'open', url: 'https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=2&Regid=3', lang: 'hi', creditLine: 'स्रोत: पत्र सूचना कार्यालय (PIB)' },
  { name: 'PIB — English releases', kind: 'govt', region: 'national', rights: 'open', url: 'https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3', lang: 'en', creditLine: 'स्रोत: पत्र सूचना कार्यालय (PIB)' },
  { name: 'RBI — Press releases', kind: 'govt', region: 'national', rights: 'open', url: 'https://www.rbi.org.in/pressreleases_rss.xml', lang: 'en', creditLine: 'स्रोत: भारतीय रिज़र्व बैंक', category: 'business' },
  { name: 'SEBI — Press releases', kind: 'govt', region: 'national', rights: 'open', url: 'https://www.sebi.gov.in/sebirss.xml', lang: 'en', creditLine: 'स्रोत: सेबी', category: 'business' },
  { name: 'MEA — Press releases', kind: 'govt', region: 'world', rights: 'open', url: 'https://www.mea.gov.in/press-releases.htm', feedType: 'page', linkPattern: 'press-releases\\.htm\\?dtl', lang: 'en', creditLine: 'स्रोत: विदेश मंत्रालय', category: 'world' },
  { name: 'ISRO — Updates', kind: 'govt', region: 'national', rights: 'open', url: 'https://www.isro.gov.in/', lang: 'en', creditLine: 'स्रोत: इसरो', category: 'science', intervalMin: 60 },
  { name: 'Election Commission — Press notes', kind: 'govt', region: 'national', rights: 'open', url: 'https://www.eci.gov.in/', lang: 'en', creditLine: 'स्रोत: भारत निर्वाचन आयोग', category: 'politics', intervalMin: 60 },

  // ---------- Chhattisgarh (open) ----------
  { name: 'छत्तीसगढ़ जनसंपर्क (DPR)', kind: 'govt', region: 'cg', rights: 'open', url: 'https://dprcg.gov.in/', lang: 'hi', creditLine: 'स्रोत: जनसंपर्क विभाग, छत्तीसगढ़', category: 'chhattisgarh' },
  { name: 'CGPSC — सूचनाएँ', kind: 'govt', region: 'cg', rights: 'open', url: 'https://psc.cg.gov.in/', feedType: 'page', linkPattern: '\\.pdf|notification|advertisement', lang: 'hi', creditLine: 'स्रोत: छत्तीसगढ़ लोक सेवा आयोग', category: 'jobs-education', intervalMin: 60 },
  { name: 'व्यापम छत्तीसगढ़ — सूचनाएँ', kind: 'govt', region: 'cg', rights: 'open', url: 'https://vyapamcg.cgstate.gov.in/', feedType: 'page', linkPattern: '\\.pdf|notice|exam', lang: 'hi', creditLine: 'स्रोत: छत्तीसगढ़ व्यावसायिक परीक्षा मंडल', category: 'jobs-education', intervalMin: 60 },

  // ---------- International (open / press) ----------
  { name: 'UN News — हिंदी', kind: 'intl', region: 'world', rights: 'open', url: 'https://news.un.org/feed/subscribe/hi/news/all/rss.xml', lang: 'hi', creditLine: 'स्रोत: UN News', category: 'world' },
  { name: 'UN News — English', kind: 'intl', region: 'world', rights: 'open', url: 'https://news.un.org/feed/subscribe/en/news/all/rss.xml', lang: 'en', creditLine: 'स्रोत: UN News', category: 'world' },
  { name: 'WHO — News', kind: 'intl', region: 'world', rights: 'press', url: 'https://www.who.int/rss-feeds/news-english.xml', lang: 'en', creditLine: 'स्रोत: विश्व स्वास्थ्य संगठन (WHO)', category: 'health' },
  { name: 'NASA — News releases', kind: 'intl', region: 'world', rights: 'open', url: 'https://www.nasa.gov/news-release/feed/', lang: 'en', creditLine: 'स्रोत: NASA', category: 'science' },

  // ---------- Sports bodies (press releases) ----------
  { name: 'ICC — News', kind: 'sports', region: 'sports', rights: 'press', url: 'https://www.icc-cricket.com/', lang: 'en', creditLine: 'स्रोत: ICC', category: 'cricket' },
  { name: 'Olympics — News', kind: 'sports', region: 'sports', rights: 'press', url: 'https://www.olympics.com/en/news', lang: 'en', creditLine: 'स्रोत: Olympics.com', category: 'sports' },

  // ---------- Research: what India is searching (keywords only) ----------
  { name: 'Google Trends — India', kind: 'trends', region: 'national', rights: 'signal', url: 'https://trends.google.com/trending/rss?geo=IN', lang: 'en', intervalMin: 30 },

  // ---------- Newspapers & channels: headline + link only (tips) ----------
  { name: 'The Times of India', kind: 'signal', region: 'national', rights: 'signal', url: 'https://timesofindia.indiatimes.com/rssfeedstopstories.cms', lang: 'en' },
  { name: 'Hindustan Times — India', kind: 'signal', region: 'national', rights: 'signal', url: 'https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml', lang: 'en' },
  { name: 'The Hindu — National', kind: 'signal', region: 'national', rights: 'signal', url: 'https://www.thehindu.com/news/national/feeder/default.rss', lang: 'en' },
  { name: 'The Indian Express — India', kind: 'signal', region: 'national', rights: 'signal', url: 'https://indianexpress.com/section/india/feed/', lang: 'en' },
  { name: 'The Economic Times', kind: 'signal', region: 'national', rights: 'signal', url: 'https://economictimes.indiatimes.com/rssfeedstopstories.cms', lang: 'en', category: 'business' },
  { name: 'The Tribune', kind: 'signal', region: 'national', rights: 'signal', url: 'https://www.tribuneindia.com/', lang: 'en' },
  { name: 'The Telegraph', kind: 'signal', region: 'national', rights: 'signal', url: 'https://www.telegraphindia.com/', lang: 'en' },
  { name: 'The Hitavada', kind: 'signal', region: 'cg', rights: 'signal', url: 'https://www.thehitavada.com/', lang: 'en' },
  { name: 'दैनिक जागरण', kind: 'signal', region: 'national', rights: 'signal', url: 'https://www.jagran.com/rss/news/national.xml', lang: 'hi' },
  { name: 'दैनिक भास्कर', kind: 'signal', region: 'national', rights: 'signal', url: 'https://www.bhaskar.com/', lang: 'hi' },
  { name: 'अमर उजाला', kind: 'signal', region: 'national', rights: 'signal', url: 'https://www.amarujala.com/rss/breaking-news.xml', lang: 'hi' },
  { name: 'हिंदुस्तान', kind: 'signal', region: 'national', rights: 'signal', url: 'https://www.livehindustan.com/', lang: 'hi' },
  { name: 'नवभारत टाइम्स', kind: 'signal', region: 'national', rights: 'signal', url: 'https://navbharattimes.indiatimes.com/rssfeedsdefault.cms', lang: 'hi' },
  { name: 'जनसत्ता', kind: 'signal', region: 'national', rights: 'signal', url: 'https://www.jansatta.com/feed/', lang: 'hi' },
  { name: 'पत्रिका', kind: 'signal', region: 'national', rights: 'signal', url: 'https://www.patrika.com/', lang: 'hi' },
  { name: 'हरिभूमि', kind: 'signal', region: 'cg', rights: 'signal', url: 'https://www.haribhoomi.com/', lang: 'hi' },
  { name: 'नवभारत (छत्तीसगढ़)', kind: 'signal', region: 'cg', rights: 'signal', url: 'https://navabharat.news/', lang: 'hi' },
  { name: 'DD News', kind: 'signal', region: 'national', rights: 'signal', url: 'https://ddnews.gov.in/', lang: 'hi' },
  { name: 'News on AIR', kind: 'signal', region: 'national', rights: 'signal', url: 'https://www.newsonair.gov.in/', lang: 'en' },
]
