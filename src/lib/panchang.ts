/**
 * 🕉️ Daily panchang, computed from the positions of the Sun and the Moon (no outside data source).
 * Sun: Meeus ch. 25; Moon: Meeus ch. 47 (main terms, ~0.01°); Lahiri ayanamsa; sunrise/sunset: NOAA method.
 * Values are for the moment of sunrise at the given place (the usual convention). Tithi end-times can be
 * off by a few minutes, so festivals / muhurat must be confirmed from a printed panchang.
 */
const R = Math.PI / 180
const norm = (x: number) => ((x % 360) + 360) % 360
const sin = (d: number) => Math.sin(d * R)
const cos = (d: number) => Math.cos(d * R)

/** Julian centuries (TT≈UT is fine at this accuracy) from J2000 */
const T = (ms: number) => (ms / 86400000 + 2440587.5 - 2451545.0) / 36525

export function sunLongitude(ms: number) {
  const t = T(ms)
  const L0 = 280.46646 + 36000.76983 * t + 0.0003032 * t * t
  const M = 357.52911 + 35999.05029 * t - 0.0001537 * t * t
  const C = (1.914602 - 0.004817 * t - 0.000014 * t * t) * sin(M) + (0.019993 - 0.000101 * t) * sin(2 * M) + 0.000289 * sin(3 * M)
  return norm(L0 + C - 0.00569 - 0.00478 * sin(125.04 - 1934.136 * t))
}

// D, M, M', F, coefficient (1e-6 degrees) — Meeus table 47.A (largest terms)
const LT: number[][] = [
  [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314], [0, 0, 2, 0, 213618], [0, 1, 0, 0, -185116], [0, 0, 0, 2, -114332],
  [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066], [2, 0, 1, 0, 53322], [2, -1, 0, 0, 45758], [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720],
  [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528], [0, 0, 1, -2, 10980], [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034],
  [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888], [2, 1, 0, 0, -6766], [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036],
  [2, 0, 2, 0, 3994], [4, 0, 0, 0, 3861], [2, 0, -3, 0, 3665], [0, 1, -2, 0, -2689], [2, 0, -1, 2, -2602], [2, -1, -2, 0, 2390],
  [1, 0, 1, 0, -2348], [2, -2, 0, 0, 2236], [0, 1, 2, 0, -2120], [0, 2, 0, 0, -2069], [2, -2, -1, 0, 2048], [2, 0, 1, -2, -1773],
  [2, 0, 0, 2, -1595], [4, -1, -1, 0, 1215], [0, 0, 2, 2, -1110], [3, 0, -1, 0, -892], [2, 1, 1, 0, -810], [4, -1, -2, 0, 759],
  [0, 2, -1, 0, -713], [0, 2, 1, 0, -700], [2, 1, -2, 0, 691], [2, -1, 0, -2, 596], [4, 0, 1, 0, 549], [0, 0, 4, 0, 537],
  [4, -1, 0, 0, 520], [1, 0, -2, 0, -487],
]

export function moonLongitude(ms: number) {
  const t = T(ms)
  const Lp = 218.3164477 + 481267.88123421 * t - 0.0015786 * t * t
  const D = 297.8501921 + 445267.1114034 * t - 0.0018819 * t * t
  const M = 357.5291092 + 35999.0502909 * t - 0.0001536 * t * t
  const Mp = 134.9633964 + 477198.8675055 * t + 0.0087414 * t * t
  const F = 93.272095 + 483202.0175233 * t - 0.0036539 * t * t
  const E = 1 - 0.002516 * t - 0.0000074 * t * t
  let sum = 0
  for (const [d, m, mp, f, c] of LT) sum += c * (Math.abs(m) === 1 ? E : Math.abs(m) === 2 ? E * E : 1) * sin(d * D + m * M + mp * Mp + f * F)
  sum += 3958 * sin(119.75 + 131.849 * t) + 1962 * sin(Lp - F) + 318 * sin(53.09 + 479264.29 * t)
  // nutation in longitude (main term) so the value is apparent, like the Sun's
  return norm(Lp + sum / 1e6 - 0.00478 * sin(125.04 - 1934.136 * t))
}

/** Lahiri (Chitrapaksha) ayanamsa in degrees */
export const ayanamsa = (ms: number) => 23.85306 + 1.39722 * T(ms) + 0.00018 * T(ms) * T(ms)

/** Sunrise & sunset (ms, UTC) for the local calendar day that contains `ms` at the given longitude. */
export function sunTimes(ms: number, lat: number, lon: number, tzHours = 5.5) {
  const local = new Date(ms + tzHours * 3600000)
  const dayStart = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - tzHours * 3600000
  const calc = (rise: boolean) => {
    let t = dayStart + 12 * 3600000 // start from local noon, refine twice
    for (let i = 0; i < 3; i++) {
      const c = T(t)
      const L = sunLongitude(t)
      const eps = 23.439291 - 0.0130042 * c
      const dec = Math.asin(sin(eps) * sin(L)) / R
      const ra = norm(Math.atan2(cos(eps) * sin(L), cos(L)) / R)
      const L0 = norm(280.46646 + 36000.76983 * c)
      let eot = L0 - 0.0057183 - ra // equation of time in degrees
      eot = ((eot + 540) % 360) - 180
      const cosH = (sin(-0.833) - sin(lat) * sin(dec)) / (cos(lat) * cos(dec))
      if (Math.abs(cosH) > 1) return NaN
      const H = Math.acos(cosH) / R
      const noonUT = 720 - 4 * lon - 4 * eot // minutes after 00:00 UT
      const mins = noonUT + (rise ? -4 * H : 4 * H)
      const utcDay = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate())
      t = utcDay + mins * 60000
    }
    return t
  }
  return { sunrise: calc(true), sunset: calc(false) }
}

const TITHI = ['प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पंचमी', 'षष्ठी', 'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी', 'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी']
const TITHI_EN = ['Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi']
const NAK = ['अश्विनी', 'भरणी', 'कृत्तिका', 'रोहिणी', 'मृगशिरा', 'आर्द्रा', 'पुनर्वसु', 'पुष्य', 'आश्लेषा', 'मघा', 'पूर्वा फाल्गुनी', 'उत्तरा फाल्गुनी', 'हस्त', 'चित्रा', 'स्वाति', 'विशाखा', 'अनुराधा', 'ज्येष्ठा', 'मूल', 'पूर्वाषाढ़ा', 'उत्तराषाढ़ा', 'श्रवण', 'धनिष्ठा', 'शतभिषा', 'पूर्वा भाद्रपद', 'उत्तरा भाद्रपद', 'रेवती']
const NAK_EN = ['Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishtha', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati']
const YOGA = ['विष्कुम्भ', 'प्रीति', 'आयुष्मान', 'सौभाग्य', 'शोभन', 'अतिगण्ड', 'सुकर्मा', 'धृति', 'शूल', 'गण्ड', 'वृद्धि', 'ध्रुव', 'व्याघात', 'हर्षण', 'वज्र', 'सिद्धि', 'व्यतीपात', 'वरीयान', 'परिघ', 'शिव', 'सिद्ध', 'साध्य', 'शुभ', 'शुक्ल', 'ब्रह्म', 'इन्द्र', 'वैधृति']
const KARANA_MOVE = ['बव', 'बालव', 'कौलव', 'तैतिल', 'गर', 'वणिज', 'विष्टि (भद्रा)']
const VARA = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार']
const VARA_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const RASHI = ['मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या', 'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुंभ', 'मीन']
// Rahu kaal: which eighth of the day (1-8) on Sun..Sat
const RAHU = [8, 2, 7, 5, 6, 4, 3]

const elong = (ms: number) => norm(moonLongitude(ms) - sunLongitude(ms))
/** when does the running value next reach the end of its current step (bisection) */
function endOf(start: number, value: (ms: number) => number, step: number) {
  const target = (Math.floor(value(start) / step) + 1) * step
  const diff = (ms: number) => ((value(ms) - target + 540) % 360) - 180
  let lo = start
  let hi = start + 30 * 3600000
  if (diff(hi) < 0) hi = start + 60 * 3600000
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if (diff(mid) < 0) lo = mid
    else hi = mid
  }
  return hi
}

export type Panchang = ReturnType<typeof panchang>

export function panchang(ms: number, place = { name: 'रायपुर', nameEn: 'Raipur', lat: 21.2514, lon: 81.6296 }) {
  const { sunrise, sunset } = sunTimes(ms, place.lat, place.lon)
  const at = sunrise
  const e = elong(at)
  const tithiNo = Math.floor(e / 12) // 0..29
  const shukla = tithiNo < 15
  const idx = tithiNo % 15
  const tithi = idx === 14 ? (shukla ? 'पूर्णिमा' : 'अमावस्या') : TITHI[idx]
  const tithiEn = idx === 14 ? (shukla ? 'Purnima' : 'Amavasya') : TITHI_EN[idx]
  const ay = ayanamsa(at)
  const moonSid = (t: number) => norm(moonLongitude(t) - ayanamsa(t))
  const sunSid = (t: number) => norm(sunLongitude(t) - ayanamsa(t))
  const nakNo = Math.floor(moonSid(at) / (360 / 27))
  const yogaNo = Math.floor(norm(moonSid(at) + sunSid(at)) / (360 / 27))
  const k = Math.floor(e / 6) // 0..59
  const karana = k === 0 ? 'किंस्तुघ्न' : k >= 57 ? ['शकुनि', 'चतुष्पद', 'नाग'][k - 57] : KARANA_MOVE[(k - 1) % 7]
  const tName = (n: number) => {
    const i = ((n % 30) + 30) % 30
    return { hi: i % 15 === 14 ? (i < 15 ? 'पूर्णिमा' : 'अमावस्या') : TITHI[i % 15], en: i % 15 === 14 ? (i < 15 ? 'Purnima' : 'Amavasya') : TITHI_EN[i % 15], shukla: i < 15 }
  }
  // what is running right now (the strip on the home page shows this, the table shows the sunrise values)
  const nowNo = Math.floor(elong(ms) / 12)
  const now = tName(nowNo)
  const local = new Date(at + 5.5 * 3600000)
  const wd = local.getUTCDay()
  const part = (sunset - sunrise) / 8
  return {
    place,
    date: `${local.getUTCFullYear()}-${String(local.getUTCMonth() + 1).padStart(2, '0')}-${String(local.getUTCDate()).padStart(2, '0')}`,
    vara: VARA[wd],
    varaEn: VARA_EN[wd],
    paksha: shukla ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष',
    pakshaEn: shukla ? 'Shukla Paksha' : 'Krishna Paksha',
    tithi,
    tithiEn,
    tithiEnds: endOf(at, elong, 12),
    tithiNext: tName(tithiNo + 1).hi,
    tithiNextEn: tName(tithiNo + 1).en,
    nowTithi: `${now.shukla ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष'} ${now.hi}`,
    nowTithiEn: `${now.shukla ? 'Shukla Paksha' : 'Krishna Paksha'} ${now.en}`,
    nakshatra: NAK[nakNo],
    nakshatraEn: NAK_EN[nakNo],
    nakshatraEnds: endOf(at, moonSid, 360 / 27),
    nakshatraNext: NAK[(nakNo + 1) % 27],
    nakshatraNextEn: NAK_EN[(nakNo + 1) % 27],
    yoga: YOGA[yogaNo],
    karana,
    moonRashi: RASHI[Math.floor(moonSid(at) / 30)],
    sunRashi: RASHI[Math.floor(sunSid(at) / 30)],
    sunrise,
    sunset,
    rahuStart: sunrise + (RAHU[wd] - 1) * part,
    rahuEnd: sunrise + RAHU[wd] * part,
    abhijitStart: (sunrise + sunset) / 2 - 24 * 60000,
    abhijitEnd: (sunrise + sunset) / 2 + 24 * 60000,
    ayanamsa: ay,
  }
}
