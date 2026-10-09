/**
 * One-time setup: default categories + legal pages.
 * Run once after the first deploy:  pnpm seed
 * Safe to re-run — existing slugs are skipped.
 */
import { getPayload } from 'payload'
import config from '@payload-config'
import { textToLexical } from './lib/lexical'

type Cat = { name: string; nameEn: string; slug: string; icon: string; color: string; parent?: string }

const CATEGORIES: Cat[] = [
  { name: 'देश', nameEn: 'India', slug: 'india', icon: '🇮🇳', color: '#F97316' },
  { name: 'विदेश', nameEn: 'World', slug: 'world', icon: '🌍', color: '#0EA5E9' },
  { name: 'खेल', nameEn: 'Sports', slug: 'sports', icon: '🏏', color: '#16A34A' },
  { name: 'क्रिकेट', nameEn: 'Cricket', slug: 'cricket', icon: '🏏', color: '#16A34A', parent: 'sports' },
  { name: 'फुटबॉल', nameEn: 'Football', slug: 'football', icon: '⚽', color: '#16A34A', parent: 'sports' },
  { name: 'हेल्थ', nameEn: 'Health', slug: 'health', icon: '🩺', color: '#14B8A6' },
  { name: 'साइंस', nameEn: 'Science', slug: 'science', icon: '🔬', color: '#6366F1' },
  { name: 'टेक', nameEn: 'Tech', slug: 'tech', icon: '📱', color: '#8B5CF6' },
  { name: 'क्राइम', nameEn: 'Crime', slug: 'crime', icon: '🚨', color: '#B91C1C' },
  { name: 'मनोरंजन', nameEn: 'Entertainment', slug: 'entertainment', icon: '🎬', color: '#DB2777' },
  { name: 'बिज़नेस', nameEn: 'Business', slug: 'business', icon: '💹', color: '#CA8A04' },
  { name: 'वायरल', nameEn: 'Viral', slug: 'viral', icon: '🔥', color: '#E11D2E' },
  { name: 'नौकरी-शिक्षा', nameEn: 'Jobs & Education', slug: 'jobs-education', icon: '🎓', color: '#2563EB' },
  { name: 'लाइफस्टाइल', nameEn: 'Lifestyle', slug: 'lifestyle', icon: '✨', color: '#EA580C' },
  { name: 'धर्म', nameEn: 'Religion', slug: 'religion', icon: '🪔', color: '#D97706' },
]

const SITE = process.env.SITE_URL || 'https://tukoortukur.com'

const PAGES = [
  {
    title: 'हमारे बारे में (About Us)',
    slug: 'about',
    content: [
      'Tukoor Tukur एक डिजिटल न्यूज़ प्लेटफ़ॉर्म है जो देश-विदेश, खेल, हेल्थ, साइंस, क्राइम, मनोरंजन और वायरल ख़बरें आसान भाषा में आप तक पहुँचाता है।',
      { h2: 'हमारा मिशन' },
      'सही, तेज़ और भरोसेमंद ख़बर — बिना सनसनी के। हर ख़बर को प्रकाशित करने से पहले विश्वसनीय स्रोतों से जाँचा जाता है।',
      { h2: 'हमारी टीम' },
      'यहाँ अपनी टीम, संपादक और संस्थापक का नाम व परिचय लिखें। (Admin → Pages में बदलें)',
    ],
  },
  {
    title: 'संपर्क करें (Contact Us)',
    slug: 'contact',
    content: [
      'किसी ख़बर, सुधार (correction), विज्ञापन या शिकायत के लिए हमसे संपर्क करें।',
      'ईमेल: (अपना ईमेल लिखें)',
      'पता: (अपना पता लिखें)',
    ],
  },
  {
    title: 'Privacy Policy',
    slug: 'privacy-policy',
    content: [
      `This Privacy Policy explains how ${SITE} ("Tukoor Tukur") collects and uses information.`,
      { h2: 'Information we collect' },
      'We do not require registration to read news. We collect anonymous usage data (pages visited, device and browser type) through analytics tools such as Google Analytics and Cloudflare Web Analytics.',
      { h2: 'Cookies and advertising' },
      'Third-party vendors, including Google, use cookies to serve ads based on a user’s prior visits to this website or other websites. Google’s use of advertising cookies enables it and its partners to serve ads to users based on their visit to this site and/or other sites on the Internet. Users may opt out of personalised advertising by visiting Google Ads Settings (https://adssettings.google.com).',
      { h2: 'Contact' },
      'For any privacy question, contact us through the Contact Us page.',
      'NOTE: Have this policy reviewed before launch and update it whenever you add new tools.',
    ],
  },
  {
    title: 'Disclaimer',
    slug: 'disclaimer',
    content: [
      'The information on Tukoor Tukur is published in good faith for general information only. Health-related articles are not a substitute for professional medical advice — always consult a qualified doctor.',
      'We are not responsible for the content of external websites linked from our articles.',
    ],
  },
  {
    title: 'Terms & Conditions',
    slug: 'terms',
    content: [
      'By using this website you agree to these terms. All original content (text, photos, videos) is the property of Tukoor Tukur unless credited otherwise and may not be copied without permission.',
    ],
  },
  {
    title: 'Corrections & Editorial Policy',
    slug: 'editorial-policy',
    content: [
      'हम हर ख़बर को कम से कम एक विश्वसनीय स्रोत से जाँचकर प्रकाशित करते हैं। ग़लती मिलने पर हम उसे जल्द से जल्द ठीक करते हैं और लेख में "Updated" लिखते हैं।',
      'यौन अपराध पीड़ितों और नाबालिगों की पहचान (नाम, फ़ोटो, पता, स्कूल) हम कभी प्रकाशित नहीं करते।',
      'ग़लती की सूचना देने के लिए Contact Us पेज का उपयोग करें।',
    ],
  },
]

const run = async () => {
  const payload = await getPayload({ config })
  const ids: Record<string, number | string> = {}

  for (const [i, c] of CATEGORIES.entries()) {
    const existing = await payload.find({ collection: 'categories', where: { slug: { equals: c.slug } }, limit: 1 })
    if (existing.docs[0]) {
      ids[c.slug] = existing.docs[0].id
      continue
    }
    const doc = await payload.create({
      collection: 'categories',
      data: {
        name: c.name,
        nameEn: c.nameEn,
        slug: c.slug,
        icon: c.icon,
        color: c.color,
        order: (i + 1) * 10,
        parent: c.parent ? ids[c.parent] : undefined,
        showInMenu: !c.parent,
        showOnHome: !c.parent,
      } as any,
    })
    ids[c.slug] = doc.id
    payload.logger.info(`Category: ${c.nameEn}`)
  }

  for (const p of PAGES) {
    const existing = await payload.find({ collection: 'pages', where: { slug: { equals: p.slug } }, limit: 1 })
    if (existing.docs[0]) continue
    await payload.create({
      collection: 'pages',
      data: { title: p.title, slug: p.slug, content: textToLexical(p.content), showInFooter: true } as any,
    })
    payload.logger.info(`Page: ${p.title}`)
  }

  payload.logger.info('✅ Seed complete')
  process.exit(0)
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
