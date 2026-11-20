/**
 * Rules that run on every suggestion without AI (free): risk flags, category guess, region,
 * and the "numbers not found in the source" check for AI drafts.
 */
const CRIME = /हत्या|अपराध|गिरफ्तार|पुलिस|अपहरण|मारपीट|crime|murder|arrest|police|kidnap|assault/i

const RULES: { re: RegExp; reason: string; needsCrime?: boolean }[] = [
  {
    re: /बलात्कार|दुष्कर्म|रेप|यौन|पॉक्सो|छेड़छाड़|अश्लील|\bpocso\b|\brape|sexual|molest/i,
    reason: 'यौन अपराध — पीड़ित की पहचान गुप्त (BNS 72, POCSO 23)',
  },
  { re: /नाबालिग|किशोरी|बच्ची|बच्चे|मासूम|\bminor\b|juvenile|\bchild/i, reason: 'नाबालिग — पहचान गुप्त (JJ Act 74)', needsCrime: true },
  { re: /आत्महत्या|खुदकुशी|फांसी लगा|suicide/i, reason: 'आत्महत्या — तरीका न लिखें, हेल्पलाइन दें' },
  { re: /सांप्रदायिक|दंगा|मॉब लिंचिंग|धर्मांतरण|communal|\briot|lynch/i, reason: 'सांप्रदायिक तनाव — संयम (IT Rules आचार संहिता)' },
  { re: /जातिगत|अत्याचार अधिनियम|caste|atrocit/i, reason: 'जाति से जुड़ा — संयम' },
  { re: /मानहानि|अवमानना|विचाराधीन|defamation|contempt|sub judice/i, reason: 'कानूनी जोखिम — आरोप को आरोप ही लिखें' },
]

export function sensitivity(text: string) {
  const reasons: string[] = []
  const crime = CRIME.test(text)
  for (const r of RULES) if (r.re.test(text) && (!r.needsCrime || crime)) reasons.push(r.reason)
  return { sensitive: reasons.length > 0, reasons }
}

/** Places shown on cards and used for the city filter: all Chhattisgarh districts + big cities. */
const PLACES: [string, RegExp, boolean][] = [
  // [name, pattern, is Chhattisgarh]
  ['रायपुर', /रायपुर|raipur/i, true],
  ['बिलासपुर', /बिलासपुर|bilaspur/i, true],
  ['दुर्ग-भिलाई', /दुर्ग(?!ा)|भिलाई|\bdurg\b|bhilai/i, true],
  ['राजनांदगांव', /राजनांदगांव|rajnandgaon/i, true],
  ['कोरबा', /कोरबा|korba/i, true],
  ['रायगढ़', /रायगढ़|raigarh/i, true],
  ['जांजगीर-चांपा', /जांजगीर|चांपा|janjgir|champa/i, true],
  ['जशपुर', /जशपुर|jashpur/i, true],
  ['सरगुजा-अंबिकापुर', /सरगुजा|अंबिकापुर|surguja|ambikapur/i, true],
  ['कोरिया', /कोरिया जिले|बैकुंठपुर|baikunthpur/i, true],
  ['सूरजपुर', /सूरजपुर|surajpur/i, true],
  ['बलरामपुर', /बलरामपुर|balrampur/i, true],
  ['बस्तर-जगदलपुर', /बस्तर|जगदलपुर|bastar|jagdalpur/i, true],
  ['कांकेर', /कांकेर|kanker/i, true],
  ['कोंडागांव', /कोंडागांव|kondagaon/i, true],
  ['नारायणपुर', /नारायणपुर|narayanpur/i, true],
  ['दंतेवाड़ा', /दंतेवाड़ा|dantewada/i, true],
  ['सुकमा', /सुकमा|sukma/i, true],
  ['बीजापुर', /बीजापुर|bijapur/i, true],
  ['धमतरी', /धमतरी|dhamtari/i, true],
  ['महासमुंद', /महासमुंद|mahasamund/i, true],
  ['गरियाबंद', /गरियाबंद|gariaband/i, true],
  ['बलौदाबाजार', /बलौदाबाजार|बलौदा बाजार|baloda bazar/i, true],
  ['बेमेतरा', /बेमेतरा|bemetara/i, true],
  ['बालोद', /बालोद|balod/i, true],
  ['कबीरधाम-कवर्धा', /कबीरधाम|कवर्धा|kabirdham|kawardha/i, true],
  ['मुंगेली', /मुंगेली|mungeli/i, true],
  ['गौरेला-पेंड्रा-मरवाही', /गौरेला|पेंड्रा|मरवाही|gaurela|pendra/i, true],
  ['खैरागढ़', /खैरागढ़|khairagarh/i, true],
  ['मोहला-मानपुर', /मोहला|मानपुर|mohla/i, true],
  ['सारंगढ़', /सारंगढ़|sarangarh/i, true],
  ['सक्ती', /सक्ती|sakti/i, true],
  ['मनेंद्रगढ़', /मनेंद्रगढ़|manendragarh/i, true],
  ['छत्तीसगढ़', /छत्तीसगढ़|chhattisgarh/i, true],
  ['दिल्ली', /दिल्ली|delhi/i, false],
  ['मुंबई', /मुंबई|mumbai/i, false],
  ['कोलकाता', /कोलकाता|kolkata/i, false],
  ['चेन्नई', /चेन्नई|chennai/i, false],
  ['बेंगलुरु', /बेंगलुरु|बेंगलूरु|bengaluru|bangalore/i, false],
  ['हैदराबाद', /हैदराबाद|hyderabad/i, false],
  ['लखनऊ', /लखनऊ|lucknow/i, false],
  ['पटना', /पटना|patna/i, false],
  ['भोपाल', /भोपाल|bhopal/i, false],
  ['इंदौर', /इंदौर|indore/i, false],
  ['जयपुर', /जयपुर|jaipur/i, false],
  ['रांची', /रांची|ranchi/i, false],
  ['नागपुर', /नागपुर|nagpur/i, false],
  ['अहमदाबाद', /अहमदाबाद|ahmedabad/i, false],
  ['पुणे', /पुणे|\bpune\b/i, false],
  ['वाराणसी', /वाराणसी|varanasi/i, false],
  ['प्रयागराज', /प्रयागराज|prayagraj/i, false],
  ['कानपुर', /कानपुर|kanpur/i, false],
  ['चंडीगढ़', /चंडीगढ़|chandigarh/i, false],
  ['भुवनेश्वर', /भुवनेश्वर|bhubaneswar/i, false],
  ['गुवाहाटी', /गुवाहाटी|guwahati/i, false],
  ['श्रीनगर', /श्रीनगर|srinagar/i, false],
  ['देहरादून', /देहरादून|dehradun/i, false],
]

/** First place named in a headline (Chhattisgarh districts first). */
export function detectPlace(title: string): string | null {
  return PLACES.find(([, re]) => re.test(title))?.[0] || null
}
const CG_PLACES = PLACES.filter((p) => p[2])

/** Plain search words of a place, taken from its pattern ("रायपुर|raipur" → ["रायपुर", "raipur"]). */
const termsOf = (re: RegExp) =>
  re.source
    .replace(/\\b|\(\?![^)]*\)/g, '')
    .split('|')
    .map((x) => x.trim())
    .filter((x) => x.length > 2)

const titleCase = (x: string) => x.replace(/(^|[\s-])([a-z])/g, (_, a, b) => a + b.toUpperCase())

/** For readers ("आपके शहर की खबरें"): every place with its Hindi name, English name and search words. */
export const PLACE_LIST = PLACES.map(([name, re, cg]) => {
  const terms = termsOf(re)
  const latin = terms.filter((x) => /^[a-z\s-]+$/i.test(x))
  const en = titleCase(latin.join('-') || name)
  return { name, en, slug: en.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), terms, cg }
})


const STATES: [string, RegExp][] = [
  ['bihar', /बिहार|पटना|मुजफ्फरपुर|भागलपुर|दरभंगा|\bbihar|patna/i],
  ['uttar-pradesh', /उत्तर प्रदेश|यूपी|लखनऊ|कानपुर|वाराणसी|प्रयागराज|आगरा|मेरठ|गोरखपुर|नोएडा|गाजियाबाद|अयोध्या|uttar pradesh|lucknow|varanasi|noida|ayodhya/i],
  ['jharkhand', /झारखंड|रांची|धनबाद|जमशेदपुर|बोकारो|jharkhand|ranchi|dhanbad/i],
  ['delhi-ncr', /दिल्ली|गुरुग्राम|गुड़गांव|फरीदाबाद|delhi|gurugram|gurgaon/i],
  ['madhya-pradesh', /मध्य प्रदेश|मप्र|भोपाल|इंदौर|जबलपुर|ग्वालियर|उज्जैन|madhya pradesh|bhopal|indore|jabalpur|gwalior/i],
  ['rajasthan', /राजस्थान|जयपुर|जोधपुर|उदयपुर|अजमेर|बीकानेर|rajasthan|jaipur|jodhpur|udaipur/i],
]

const CATS: [string, RegExp][] = [
  ['cricket', /क्रिकेट|cricket|\bipl\b|टी20|\bt20|वनडे|\bodi\b|बीसीसीआई|\bbcci\b|\bicc\b|रणजी|ranji/i],
  ['football', /फुटबॉल|football|\bfifa\b|फीफा|\bisl\b/i],
  ['sports', /हॉकी|hockey|ओलंपिक|olympic|खिलाड़ी|athlet|बैडमिंटन|badminton|शतरंज|chess|कबड्डी|kabaddi|कुश्ती|wrestl|टेनिस|tennis|पदक|medal|पैरा गेम्स|para games/i],
  ['jobs-education', /भर्ती|recruitment|vacanc|परीक्षा|\bexam|एडमिट कार्ड|admit card|रिजल्ट|\bresult|परिणाम|\bcgpsc\b|व्यापम|vyapam|\bupsc\b|\bssc\b|\bneet\b|\bjee\b|बोर्ड परीक्षा|छात्रवृत्ति|scholarship|विश्वविद्यालय|university|नौकरी|सरकारी नौकरी|\bjobs?\b/i],
  ['weather', /मौसम|बारिश|वर्षा|मानसून|\bimd\b|weather|rainfall|monsoon|चक्रवात|cyclone|लू |heatwave|शीतलहर|cold wave|ओलावृष्टि|कोहरा|fog/i],
  ['entertainment', /बॉलीवुड|bollywood|फिल्म|film|movie|अभिनेता|अभिनेत्री|actor|actress|ओटीटी|\bott\b|वेब सीरीज|web series|बॉक्स ऑफिस|box office|बिग बॉस|bigg boss|गायक|singer|टीवी शो|tv show|सलमान|शाहरुख|आमिर|अक्षय|कपिल शर्मा/i],
  ['religion', /मंदिर|पूजा|त्योहार|व्रत|नवरात्रि|दिवाली|दीपावली|छठ|होली|ईद|राशिफल|ज्योतिष|horoscope|festival|puja|कथा|आरती|मुहूर्त|विसर्जन|दशहरा|एकादशी|तीज|धनतेरस|गणेश|शिव|हनुमान|रामलला/i],
  ['business', /आरबीआई|\brbi\b|रेपो|\brepo\b|सेबी|\bsebi\b|शेयर|sensex|nifty|जीडीपी|\bgdp\b|महंगाई|inflation|बजट|budget|जीएसटी|\bgst\b|बैंक|\bbank|निर्यात|export|आयकर|income tax|सोना-चांदी|सोने का भाव|gold price|पेट्रोल-डीजल|आईपीओ|\bipo\b/i],
  ['science', /नासा|\bnasa\b|अंतरिक्ष|space|वैज्ञानिक|scientist|शोध|research|\besa\b/i],
  ['tech', /इसरो|\bisro\b|साइबर|cyber|स्मार्टफोन|smartphone|\b5g\b|आर्टिफिशियल|artificial intelligence|\bai\b|डिजिटल|digital|इंटरनेट|internet|ऐप|\bapp\b|गूगल|google|व्हाट्सऐप|whatsapp|आईफोन|iphone/i],
  ['health', /\bwho\b|स्वास्थ्य|health|अस्पताल|hospital|वैक्सीन|vaccin|बीमारी|disease|एम्स|\baiims\b|डेंगू|मलेरिया|कैंसर|cancer|डॉक्टर|doctor/i],
  ['crime', /हत्या|murder|गिरफ्तार|arrest|अपराध|crime|ठगी|fraud|लूट|robbery|नक्सल|naxal|तस्करी|smuggl|चोरी|theft|हादसा|accident|दुर्घटना|भगदड़/i],
  ['politics', /चुनाव|election|मुख्यमंत्री|chief minister|विधानसभा|assembly|लोकसभा|राज्यसभा|संसद|parliament|भाजपा|\bbjp\b|कांग्रेस|congress|सांसद|विधायक|\bmla\b|मंत्री|minister/i],
  ['lifestyle', /रेसिपी|recipe|फैशन|fashion|ब्यूटी|beauty|फिटनेस|fitness|डाइट|diet|लाइफस्टाइल|lifestyle|रिलेशनशिप|relationship|घूमने|travel tips/i],
  ['viral', /वायरल|viral|सोशल मीडिया पर|इंटरनेट पर छाया|मजेदार वीडियो/i],
  ['world', /संयुक्त राष्ट्र|united nations|\bun\b|अमेरिका|america|\bus\b|चीन|china|पाकिस्तान|pakistan|रूस|russia|यूक्रेन|ukraine|इज़राइल|इजराइल|israel|गाजा|gaza|बांग्लादेश|bangladesh|नेपाल|nepal|ईरान|iran|ट्रंप|trump/i],
]
// topics that a state's own news usually goes under (state page instead)
const LOCAL_TOPICS = new Set(['crime', 'politics', 'weather', 'business', 'health', 'religion', 'viral', 'lifestyle'])

/**
 * Category slug guess from words. Local news of a state goes to that state's page
 * (Chhattisgarh first); states are judged from the headline only, so a "नई दिल्ली" dateline in
 * a press release doesn't make it Delhi news.
 */
export function guessCategory(text: string, region?: string | null, title?: string): string {
  const head = title ?? text
  const topic = CATS.find(([, re]) => re.test(text))?.[0]
  const state = isCG(head) ? 'chhattisgarh' : STATES.find(([, re]) => re.test(head.replace(/नई दिल्ली|new delhi/gi, '')))?.[0]
  if (state && (!topic || LOCAL_TOPICS.has(topic))) return state
  if (topic) return topic
  if (region === 'world') return 'world'
  if (region === 'sports') return 'sports'
  if (region === 'cg') return 'chhattisgarh'
  return 'india'
}

export const isCG = (text: string) => CG_PLACES.some(([, re]) => re.test(text))

const DEVA = '०१२३४५६७८९'
const normDigits = (s: string) => s.replace(/[०-९]/g, (d) => String(DEVA.indexOf(d)))

/** Numbers in the draft that do not appear anywhere in the source text (likely made up). */
export function unmatchedNumbers(draft: string, source: string): string[] {
  const src = normDigits(source).replace(/(\d),(?=\d)/g, '$1')
  const nums = new Set<string>()
  for (const m of normDigits(draft).replace(/(\d),(?=\d)/g, '$1').matchAll(/\d+(?:\.\d+)?/g)) {
    const v = m[0]
    if (Number(v) <= 10) continue
    if (!new RegExp(`(^|[^\\d.])${v.replace('.', '\\.')}($|[^\\d])`).test(src)) nums.add(v)
  }
  return [...nums].slice(0, 20)
}
