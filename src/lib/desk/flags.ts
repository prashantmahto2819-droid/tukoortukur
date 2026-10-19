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

const CG = /छत्तीसगढ़|रायपुर|बिलासपुर|दुर्ग|भिलाई|बस्तर|जगदलपुर|कोरबा|राजनांदगांव|रायगढ़|अंबिकापुर|धमतरी|महासमुंद|कांकेर|दंतेवाड़ा|सुकमा|बीजापुर|जांजगीर|कवर्धा|chhattisgarh|raipur|bilaspur|bhilai|bastar|jagdalpur|korba|raigarh|ambikapur/i

const CATS: [string, RegExp][] = [
  ['cricket', /क्रिकेट|cricket|\bipl\b|टी20|\bt20|वनडे|\bodi\b|बीसीसीआई|\bbcci\b|\bicc\b/i],
  ['football', /फुटबॉल|football|\bfifa\b|फीफा|\bisl\b/i],
  ['sports', /हॉकी|hockey|ओलंपिक|olympic|खिलाड़ी|athlet|बैडमिंटन|badminton|शतरंज|chess|कबड्डी|kabaddi|कुश्ती|wrestl|टेनिस|tennis|पदक|medal/i],
  ['jobs-education', /भर्ती|recruitment|vacanc|परीक्षा|\bexam|एडमिट कार्ड|admit card|रिजल्ट|\bresult|परिणाम|\bcgpsc\b|व्यापम|vyapam|\bupsc\b|\bssc\b|\bneet\b|\bjee\b|बोर्ड परीक्षा|छात्रवृत्ति|scholarship|विश्वविद्यालय|university/i],
  ['weather', /मौसम|बारिश|वर्षा|मानसून|\bimd\b|weather|rainfall|monsoon|चक्रवात|cyclone|लू |heatwave|शीतलहर|cold wave|ओलावृष्टि/i],
  ['business', /आरबीआई|\brbi\b|रेपो|\brepo\b|सेबी|\bsebi\b|शेयर|sensex|nifty|जीडीपी|\bgdp\b|महंगाई|inflation|बजट|budget|जीएसटी|\bgst\b|बैंक|\bbank|निर्यात|export|आयकर|income tax/i],
  ['science', /नासा|\bnasa\b|अंतरिक्ष|space|वैज्ञानिक|scientist|शोध|research|\besa\b/i],
  ['tech', /इसरो|\bisro\b|साइबर|cyber|स्मार्टफोन|smartphone|\b5g\b|आर्टिफिशियल|artificial intelligence|डिजिटल|digital|इंटरनेट|internet/i],
  ['health', /\bwho\b|स्वास्थ्य|health|अस्पताल|hospital|वैक्सीन|vaccin|बीमारी|disease|एम्स|\baiims\b|डेंगू|मलेरिया|कैंसर|cancer/i],
  ['crime', /हत्या|murder|गिरफ्तार|arrest|अपराध|crime|ठगी|fraud|लूट|robbery|नक्सल|naxal|तस्करी|smuggl/i],
  ['politics', /चुनाव|election|मुख्यमंत्री|chief minister|विधानसभा|assembly|लोकसभा|राज्यसभा|संसद|parliament|भाजपा|\bbjp\b|कांग्रेस|congress|सांसद|विधायक|\bmla\b/i],
  ['world', /संयुक्त राष्ट्र|united nations|\bun\b|अमेरिका|america|\bus\b|चीन|china|पाकिस्तान|pakistan|रूस|russia|यूक्रेन|ukraine|इज़राइल|इजराइल|israel|गाजा|gaza|बांग्लादेश|bangladesh|नेपाल|nepal|ईरान|iran/i],
]

/** Category slug guess from words; Chhattisgarh local news goes to "chhattisgarh". */
export function guessCategory(text: string, region?: string | null): string {
  const found = CATS.find(([, re]) => re.test(text))?.[0]
  const cg = CG.test(text)
  if (cg && (!found || ['crime', 'politics', 'weather', 'business', 'health'].includes(found))) return 'chhattisgarh'
  if (found) return found
  if (region === 'world') return 'world'
  if (region === 'sports') return 'sports'
  if (region === 'cg') return 'chhattisgarh'
  return 'india'
}

export const isCG = (text: string) => CG.test(text)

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
