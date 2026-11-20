import type { Metadata } from 'next'
import Link from 'next/link'
import { alternatesFor, getLang, lp } from '@/lib/i18n'
import { getKundali, KUNDALI_SITE, type KRashifal, type KSign } from '@/lib/kundali'
import { getPayload } from '@/lib/payload'
import { memo } from '@/lib/queries'
import { ROBOTS_FULL } from '@/lib/utils'

const ICON = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓']
const WEST = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces']
const LETTERS = ['चू, चे, चो, ला, ली, लू, ले, लो, अ', 'ई, उ, ए, ओ, वा, वी, वू, वे, वो', 'का, की, कू, घ, ङ, छ, के, को, हा', 'ही, हू, हे, हो, डा, डी, डू, डे, डो', 'मा, मी, मू, मे, मो, टा, टी, टू, टे', 'टो, पा, पी, पू, ष, ण, ठ, पे, पो', 'रा, री, रू, रे, रो, ता, ती, तू, ते', 'तो, ना, नी, नू, ने, नो, या, यी, यू', 'ये, यो, भा, भी, भू, धा, फा, ढा, भे', 'भो, जा, जी, खी, खू, खे, खो, गा, गी', 'गू, गे, गो, सा, सी, सू, से, सो, दा', 'दी, दू, थ, झ, ञ, दे, दो, चा, ची']

const load = () =>
  memo('rashifal', 120, async () => {
    const payload = await getPayload()
    return getKundali(payload).catch(() => null)
  })

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  const hi = lang === 'hi'
  return {
    title: hi ? 'आज का राशिफल — मेष से मीन, 12 राशियों का दैनिक और साप्ताहिक राशिफल' : "Today's rashifal — daily and weekly horoscope for all 12 signs",
    description: hi
      ? 'मेष, वृषभ, मिथुन, कर्क, सिंह, कन्या, तुला, वृश्चिक, धनु, मकर, कुंभ, मीन — चंद्र राशि के अनुसार आज और इस हफ़्ते का राशिफल, शुभ रंग और शुभ अंक।'
      : 'Daily and weekly rashifal by Moon sign for all twelve rashis, with lucky colour and number.',
    alternates: alternatesFor(lang, '/rashifal'),
    robots: ROBOTS_FULL,
  }
}

function Card({ s, hi, id, flat }: { s: KSign; hi: boolean; id?: string; flat?: boolean }) {
  const i = ((s.sign % 12) + 12) % 12
  const stars = !flat && typeof s.score === 'number' ? Math.max(1, Math.min(5, s.score + 1)) : 0
  const text = hi ? s.text_hi || s.summary_hi : s.text_en || s.summary_en
  const colour = hi ? s.lucky_colour_hi : s.lucky_colour
  const remedy = hi ? s.remedy_hi : s.remedy_en
  return (
    <article className="rashi" id={id}>
      <header>
        <span className="rashi-ic" aria-hidden>
          {ICON[i]}
        </span>
        <div>
          <h3>{hi ? s.sign_name_hi : `${s.sign_name} (${WEST[i]})`}</h3>
          <small>{hi ? `${WEST[i]} · नाम अक्षर: ${LETTERS[i]}` : s.sign_name_hi}</small>
        </div>
        {!flat && (hi ? s.grade_hi : s.grade_en) ? <em className={`rashi-grade g${Math.min(4, Math.max(0, s.score ?? 2))}`}>{hi ? s.grade_hi : s.grade_en}</em> : null}
      </header>
      {stars > 0 && (
        <p className="rashi-stars" aria-label={hi ? `5 में से ${stars}` : `${stars} of 5`}>
          {'★'.repeat(stars)}
          <span>{'★'.repeat(5 - stars)}</span>
        </p>
      )}
      {text ? <p>{text}</p> : null}
      {s.areas?.length ? (
        <dl className="rashi-areas">
          {s.areas
            .filter((a) => (hi ? a.hi : a.en))
            .map((a) => (
              <div key={a.key}>
                <dt>{(hi ? a.label_hi : a.label_en) || a.key}</dt>
                <dd>{hi ? a.hi : a.en}</dd>
              </div>
            ))}
        </dl>
      ) : null}
      {colour || s.lucky_number != null ? (
        <p className="rashi-luck">
          {colour ? `🎨 ${colour}` : ''} {s.lucky_number != null ? `🔢 ${s.lucky_number}` : ''}
        </p>
      ) : null}
      {remedy ? <p className="rashi-luck">🪔 {remedy}</p> : null}
    </article>
  )
}

function Block({ r, hi, title, anchor }: { r: KRashifal; hi: boolean; title: string; anchor: string }) {
  const colour = hi ? r.lucky_colour_hi : r.lucky_colour
  // every sign with the same score says nothing: no stars / grade then
  const flat = new Set(r.signs.map((x) => x.score)).size < 2
  const perSign = r.signs.some((s) => s.lucky_number != null || s.lucky_colour_hi)
  return (
    <section className="aaj-box" id={anchor}>
      <h2>{title}</h2>
      {!perSign && (colour || r.lucky_number != null) ? (
        <p className="rashi-day">
          {r.day_lord_hi && hi ? `वार के स्वामी: ${r.day_lord_hi} · ` : ''}
          {colour ? `🎨 ${hi ? 'शुभ रंग' : 'Lucky colour'}: ${colour} ` : ''}
          {r.lucky_number != null ? `· 🔢 ${hi ? 'शुभ अंक' : 'Lucky number'}: ${r.lucky_number}` : ''}
        </p>
      ) : null}
      <div className="rashi-list">
        {r.signs.map((s) => (
          <Card key={s.sign} s={s} hi={hi} flat={flat} id={anchor === 'daily' ? s.sign_name.toLowerCase() : undefined} />
        ))}
      </div>
      {(hi ? r.note_hi : r.note_en) ? <p className="aaj-note">{hi ? r.note_hi : r.note_en}</p> : null}
    </section>
  )
}

/** 🔮 Rashifal: daily + weekly, from our own Kundali engine (read by the cron, shown from the cache). */
export default async function RashifalPage() {
  const lang = await getLang()
  const hi = lang === 'hi'
  const raw = await load()
  // twelve identical lines are not a rashifal: such a block is held back until the engine sends real text
  const usable = (r: KRashifal | null | undefined) => (r && new Set(r.signs.map((x) => x.text_hi || x.summary_hi || '')).size >= 6 ? r : null)
  const d = raw ? { ...raw, daily: usable(raw.daily), weekly: usable(raw.weekly) } : null
  const dFmt = (iso: string, long = false) => new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { day: 'numeric', month: long ? 'long' : 'short', ...(long ? { weekday: 'long', year: 'numeric' } : {}), timeZone: 'UTC' }).format(new Date(iso))
  const any = d?.daily || d?.weekly
  return (
    <div className="wrap" style={{ padding: '22px 16px 44px', maxWidth: 1080 }}>
      <header className="page-head">
        <h1>🔮 {hi ? 'राशिफल' : 'Rashifal'}</h1>
        <p>{d ? dFmt(d.date, true) : ''}</p>
      </header>
      {any && (
        <nav className="rashi-jump" aria-label={hi ? 'राशि चुनें' : 'Pick a sign'}>
          {(d!.daily || d!.weekly)!.signs.map((s) => (
            <a key={s.sign} href={d!.daily ? `#${s.sign_name.toLowerCase()}` : '#weekly'}>
              {ICON[((s.sign % 12) + 12) % 12]} {hi ? s.sign_name_hi : s.sign_name}
            </a>
          ))}
          {d!.daily && d!.weekly ? <a href="#weekly">📅 {hi ? 'साप्ताहिक' : 'Weekly'}</a> : null}
        </nav>
      )}
      {!any ? (
        <section className="aaj-box">
          <p className="city-note">{hi ? 'आज का राशिफल अभी तैयार नहीं है। थोड़ी देर में दोबारा देखें।' : "Today's rashifal is not ready yet. Please check again in a while."}</p>
        </section>
      ) : (
        <>
          {d!.daily && <Block r={d!.daily} hi={hi} anchor="daily" title={hi ? 'आज का राशिफल' : "Today's rashifal"} />}
          {d!.weekly && (
            <Block
              r={d!.weekly}
              hi={hi}
              anchor="weekly"
              title={`${hi ? 'साप्ताहिक राशिफल' : 'Weekly rashifal'}${d!.weekly.span ? ` (${dFmt(d!.weekly.span.from)} – ${dFmt(d!.weekly.span.to)})` : ''}`}
            />
          )}
          <p className="aaj-note" style={{ marginTop: 16 }}>
            {hi ? 'राशिफल चंद्र राशि (जन्म के समय चंद्रमा की राशि) के अनुसार है। गणना: ' : 'Rashifal is by Moon sign. Calculated by: '}
            <a href={KUNDALI_SITE} target="_blank" rel="noopener">
              kundali.vividbrandify.com
            </a>
            {hi
              ? ' — वहाँ अपनी जन्म कुंडली भी बना सकते हैं। यह ज्योतिषीय गणना पर आधारित सामान्य संकेत है, कोई पक्की भविष्यवाणी या सलाह नहीं; सेहत, पैसे और क़ानूनी फ़ैसले इसके भरोसे न लें।'
              : ' — you can also make your birth chart there. This is a general astrological indication, not a prediction or advice; do not base health, money or legal decisions on it.'}
          </p>
        </>
      )}
      <p className="aaj-more">
        <Link href={lp(lang, '/aaj')}>🗓️ {hi ? 'आज का पंचांग, मौसम और भाव →' : "Today's panchang, weather and rates →"}</Link>
      </p>
    </div>
  )
}
