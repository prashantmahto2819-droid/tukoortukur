import type { Metadata } from 'next'
import { alternatesFor, getLang } from '@/lib/i18n'
import Link from 'next/link'
import { lp } from '@/lib/i18n'
import { KUNDALI_SITE, type Span } from '@/lib/kundali'
import { clock, dayName, getToday, hm, rupee } from '@/lib/today'
import { ROBOTS_FULL } from '@/lib/utils'
import { symbol } from '@/lib/weather'

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  const hi = lang === 'hi'
  return {
    title: hi ? 'आज का पंचांग, मौसम और भाव — तिथि, नक्षत्र, राहुकाल, सोना-चाँदी' : "Today's panchang, weather & rates — tithi, nakshatra, Rahu kaal, gold",
    description: hi
      ? 'आज की तिथि, नक्षत्र, योग, करण, सूर्योदय-सूर्यास्त, राहुकाल; छत्तीसगढ़ के शहरों का मौसम और सोना-चाँदी, पेट्रोल-डीज़ल के भाव।'
      : "Today's tithi, nakshatra, yoga, karana, sunrise-sunset, Rahu kaal; weather for Chhattisgarh cities and gold, silver, fuel rates.",
    alternates: alternatesFor(lang, '/aaj'),
    robots: ROBOTS_FULL,
  }
}

/** 🗓️ "आज": panchang (computed for Raipur), weather for 8 Chhattisgarh cities, the desk's daily rates. */
export default async function TodayPage() {
  const lang = await getLang()
  const hi = lang === 'hi'
  const d = await getToday()
  const p = d.panchang
  const k = d.kundali?.panchang || null
  const span = (x?: Span) => (x?.start && x?.end ? `${hm(x.start, hi)} – ${hm(x.end, hi)}` : '')
  const spans = (x?: Span[]) => (x || []).map(span).filter(Boolean).join(', ')
  const till = (name: string | undefined, ends: string | undefined, nextDay?: boolean) =>
    !name ? '' : !ends ? name : hi ? `${name} — ${hm(ends, hi)} तक${nextDay ? ' (अगले दिन)' : ''}` : `${name} — till ${hm(ends, hi)}${nextDay ? ' (next day)' : ''}`
  // the API gives the tithi at sunrise and when it ends; what comes after is taken from our own calculation,
  // only when both agree on the end time (within 20 minutes)
  const then = (ends: string | undefined, ownEnds: number, next: string) => {
    const m = /^(\d{1,2}):(\d{2})/.exec(ends || '')
    if (!m) return ''
    const own = new Date(ownEnds + 19800000)
    const diff = Math.abs(Number(m[1]) * 60 + Number(m[2]) - (own.getUTCHours() * 60 + own.getUTCMinutes()))
    return Math.min(diff, 1440 - diff) <= 20 ? (hi ? `, फिर ${next}` : `, then ${next}`) : ''
  }
  // the fuller panchang from our Kundali engine; the in-house calculation below is the fallback
  const kRows: [string, string][] = !k
    ? []
    : (
        [
          [hi ? 'वार' : 'Day', hi ? k.vara_hi : k.vara],
          [hi ? 'मास' : 'Month', hi ? k.masa_purnimanta_hi : k.masa_purnimanta],
          [hi ? 'पक्ष' : 'Paksha', hi ? k.paksha_hi : k.paksha],
          [hi ? 'तिथि' : 'Tithi', till(hi ? k.tithi_hi : k.tithi, k.tithi_ends, k.tithi_ends_next_day) + then(k.tithi_ends, p.tithiEnds, hi ? p.tithiNext : p.tithiNextEn)],
          [hi ? 'नक्षत्र' : 'Nakshatra', till(hi ? k.nakshatra_hi : k.nakshatra, k.nakshatra_ends, k.nakshatra_ends_next_day) + then(k.nakshatra_ends, p.nakshatraEnds, hi ? p.nakshatraNext : p.nakshatraNextEn)],
          [hi ? 'योग' : 'Yoga', till(hi ? k.yoga_hi : k.yoga, k.yoga_ends, k.yoga_ends_next_day)],
          [hi ? 'करण' : 'Karana', till(hi ? k.karana_hi : k.karana, k.karana_ends)],
          [hi ? 'चंद्र राशि' : 'Moon sign', hi ? k.moon_sign_hi : k.moon_sign],
          [hi ? 'सूर्य राशि' : 'Sun sign', hi ? k.sun_sign_hi : k.sun_sign],
          [hi ? 'विक्रम संवत' : 'Vikram Samvat', k.vikram_samvat ? String(k.vikram_samvat) : ''],
          [hi ? 'शक संवत' : 'Shaka Samvat', k.shaka_samvat ? String(k.shaka_samvat) : ''],
          [hi ? 'सूर्योदय' : 'Sunrise', hm(k.sunrise, hi)],
          [hi ? 'सूर्यास्त' : 'Sunset', hm(k.sunset, hi)],
          [hi ? 'चंद्रोदय' : 'Moonrise', hm(k.moonrise, hi)],
          [hi ? 'चंद्रास्त' : 'Moonset', hm(k.moonset, hi)],
          [hi ? 'दिशा शूल' : 'Disha shool', hi ? k.disha_shool_hi : k.disha_shool],
          [hi ? 'विशेष योग' : 'Special', (k.special || []).map((x) => (hi ? x.hi : x.en)).filter(Boolean).join(', ')],
        ] as [string, string | undefined][]
      ).filter((x): x is [string, string] => !!x[1])
  const good: [string, string][] = !k
    ? []
    : (
        [
          [hi ? 'अभिजीत मुहूर्त' : 'Abhijit muhurat', span(k.abhijit)],
          [hi ? 'अमृत काल' : 'Amrit kalam', span(k.amrit_kalam)],
          ...(k.good_choghadiya || []).map((c) => [hi ? `चौघड़िया: ${c.name_hi}` : `Choghadiya: ${c.name}`, span(c)] as [string, string]),
        ] as [string, string][]
      ).filter((x) => x[1])
  const bad: [string, string][] = !k
    ? []
    : (
        [
          [hi ? 'राहुकाल' : 'Rahu kaal', span(k.rahu_kaal)],
          [hi ? 'यमगंड' : 'Yamaganda', span(k.yamaganda)],
          [hi ? 'गुलिक काल' : 'Gulika', span(k.gulika)],
          [hi ? 'दुर्मुहूर्त' : 'Dur muhurtam', spans(k.dur_muhurtam)],
          [hi ? 'वर्ज्य' : 'Varjyam', spans(k.varjyam)],
        ] as [string, string][]
      ).filter((x) => x[1])
  const fests = d.kundali?.festivals || []
  const fDate = (iso: string) => new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(iso))
  const ownRows: [string, string][] = hi
    ? [
        ['वार', p.vara],
        ['पक्ष', p.paksha],
        ['तिथि', `${p.tithi} — ${clock(p.tithiEnds, hi)} तक${new Date(p.tithiEnds + 19800000).getUTCDate() !== new Date(p.sunrise + 19800000).getUTCDate() ? ' (अगले दिन)' : ''}, फिर ${p.tithiNext}`],
        ['नक्षत्र', `${p.nakshatra} — ${clock(p.nakshatraEnds, hi)} तक${new Date(p.nakshatraEnds + 19800000).getUTCDate() !== new Date(p.sunrise + 19800000).getUTCDate() ? ' (अगले दिन)' : ''}, फिर ${p.nakshatraNext}`],
        ['योग', p.yoga],
        ['करण', p.karana],
        ['चंद्र राशि', p.moonRashi],
        ['सूर्य राशि', p.sunRashi],
        ['सूर्योदय', clock(p.sunrise, hi)],
        ['सूर्यास्त', clock(p.sunset, hi)],
        ['राहुकाल', `${clock(p.rahuStart, hi)} – ${clock(p.rahuEnd, hi)}`],
        ['अभिजीत मुहूर्त', `${clock(p.abhijitStart, hi)} – ${clock(p.abhijitEnd, hi)}`],
      ]
    : [
        ['Day', p.varaEn],
        ['Paksha', p.pakshaEn],
        ['Tithi', `${p.tithiEn} — till ${clock(p.tithiEnds, hi)}, then ${p.tithiNextEn}`],
        ['Nakshatra', `${p.nakshatraEn} — till ${clock(p.nakshatraEnds, hi)}, then ${p.nakshatraNextEn}`],
        ['Yoga', p.yoga],
        ['Karana', p.karana],
        ['Moon sign', p.moonRashi],
        ['Sun sign', p.sunRashi],
        ['Sunrise', clock(p.sunrise, hi)],
        ['Sunset', clock(p.sunset, hi)],
        ['Rahu kaal', `${clock(p.rahuStart, hi)} – ${clock(p.rahuEnd, hi)}`],
        ['Abhijit muhurat', `${clock(p.abhijitStart, hi)} – ${clock(p.abhijitEnd, hi)}`],
      ]
  const rows = kRows.length >= 8 ? kRows : ownRows
  const r = d.rates
  const rateRows: [string, number | undefined, string][] = r
    ? [
        [hi ? 'सोना 24 कैरेट' : 'Gold 24K', r.gold24, hi ? '10 ग्राम' : '10 g'],
        [hi ? 'सोना 22 कैरेट' : 'Gold 22K', r.gold22, hi ? '10 ग्राम' : '10 g'],
        [hi ? 'चाँदी' : 'Silver', r.silver, hi ? '1 किलो' : '1 kg'],
        [hi ? 'पेट्रोल' : 'Petrol', r.petrol, hi ? '1 लीटर' : '1 litre'],
        [hi ? 'डीज़ल' : 'Diesel', r.diesel, hi ? '1 लीटर' : '1 litre'],
        [hi ? 'रसोई गैस' : 'LPG cylinder', r.lpg, '14.2 kg'],
      ]
    : []
  const todayIst = new Date(Date.now() + 19800000).toISOString().slice(0, 10)
  const tomorrowIst = new Date(Date.now() + 19800000 + 86400000).toISOString().slice(0, 10)
  const dLabel = (iso: string) =>
    iso === todayIst ? (hi ? 'आज' : 'Today') : iso === tomorrowIst ? (hi ? 'कल' : 'Tomorrow') : new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(iso))
  return (
    <div className="wrap" style={{ padding: '22px 16px 44px', maxWidth: 980 }}>
      <header className="page-head">
        <h1>🗓️ {hi ? 'आज का दिन' : 'Today'}</h1>
        <p>{dayName(p.sunrise, hi)}</p>
      </header>

      <section className="aaj-box">
        <h2>🕉️ {hi ? `आज का पंचांग (${p.place.name})` : `Panchang (${p.place.nameEn})`}</h2>
        {k?.events?.length ? (
          <p className="aaj-fest">
            🪔 {hi ? 'आज: ' : 'Today: '}
            <b>{k.events.map((x) => (hi ? x.name_hi : x.name_en)).join(' · ')}</b>
          </p>
        ) : null}
        <dl className="aaj-grid">
          {rows.map(([a, v]) => (
            <div key={a}>
              <dt>{a}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        {good.length > 0 && (
          <>
            <h3 className="aaj-sub ok">✅ {hi ? 'शुभ समय' : 'Good times'}</h3>
            <dl className="aaj-grid">
              {good.map(([a, v]) => (
                <div key={a + v}>
                  <dt>{a}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
        {bad.length > 0 && (
          <>
            <h3 className="aaj-sub no">⛔ {hi ? 'अशुभ समय' : 'Times to avoid'}</h3>
            <dl className="aaj-grid">
              {bad.map(([a, v]) => (
                <div key={a + v}>
                  <dt>{a}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
        <p className="aaj-note">
          {k ? (
            <>
              {hi ? 'गणना: ' : 'Calculated by: '}
              <a href={KUNDALI_SITE} target="_blank" rel="noopener">
                kundali.vividbrandify.com
              </a>{' '}
              {hi ? '(सूर्योदय के समय, लाहिड़ी अयनांश, रायपुर)। ' : '(at sunrise, Lahiri ayanamsa, Raipur). '}
            </>
          ) : null}
          {k
            ? hi
              ? 'व्रत, त्योहार और मुहूर्त के लिए अपने पंडित / छपे पंचांग से पुष्टि करें।'
              : 'Confirm fasts, festivals and muhurat with a printed panchang.'
            : hi
            ? 'गणना सूर्योदय के समय की है (लाहिड़ी अयनांश, रायपुर)। समय में कुछ मिनट का अंतर संभव है — व्रत, त्योहार और मुहूर्त के लिए अपने पंडित / छपे पंचांग से पुष्टि करें।'
            : 'Calculated for the moment of sunrise (Lahiri ayanamsa, Raipur). Times may differ by a few minutes — confirm fasts, festivals and muhurat with a printed panchang.'}
        </p>
        <p className="aaj-more">
          <Link href={lp(lang, '/rashifal')}>🔮 {hi ? 'आज का राशिफल देखें →' : "See today's rashifal →"}</Link>
        </p>
      </section>

      {fests.length > 0 && (
        <section className="aaj-box">
          <h2>🪔 {hi ? 'आने वाले व्रत और त्योहार' : 'Upcoming fasts & festivals'}</h2>
          <ul className="fest-list">
            {fests.slice(0, 14).map((f) => (
              <li key={(f.key || f.name_en) + f.date}>
                <span>{fDate(f.date)}</span>
                <b>{hi ? f.name_hi : f.name_en}</b>
                {f.region ? <small>{f.region}</small> : null}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="aaj-box">
        <h2>🌦️ {hi ? 'छत्तीसगढ़ का मौसम' : 'Chhattisgarh weather'}</h2>
        {!d.weather ? (
          <p className="city-note">{hi ? 'मौसम की जानकारी अभी उपलब्ध नहीं है। थोड़ी देर में देखें।' : 'Weather is not available right now.'}</p>
        ) : (
          <>
            <div className="wx-list">
              {d.weather.cities.map((c) => {
                const s = symbol(c.now.code)
                return (
                  <article key={c.slug} className="wx">
                    <div className="wx-top">
                      <b>{hi ? c.name : c.en}</b>
                      <span className="wx-now">
                        {s.icon} {c.now.temp}°C
                      </span>
                    </div>
                    <small>
                      {hi ? s.hi : s.en}
                      {s.hi ? ' · ' : ''}
                      {hi ? `नमी ${c.now.humidity}% · हवा ${c.now.wind} किमी/घं` : `Humidity ${c.now.humidity}% · Wind ${c.now.wind} km/h`}
                    </small>
                    <ul>
                      {c.days.map((x) => (
                        <li key={x.date}>
                          <span>{dLabel(x.date)}</span>
                          <span>{symbol(x.code || c.now.code).icon}</span>
                          <span>
                            {x.max}° / {x.min}°
                          </span>
                          <span>{x.rain > 0 ? `💧 ${x.rain} mm` : ''}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                )
              })}
            </div>
            <p className="aaj-note">
              {hi ? 'पूर्वानुमान: ' : 'Forecast: '}
              <a href="https://www.met.no/en" target="_blank" rel="noopener nofollow">
                MET Norway
              </a>{' '}
              (CC BY 4.0) · {hi ? 'अपडेट' : 'updated'} {clock(d.weather.at, hi)}. {hi ? 'चेतावनी / अलर्ट के लिए भारत मौसम विभाग (IMD) देखें।' : 'For warnings see the India Meteorological Department (IMD).'}
            </p>
          </>
        )}
      </section>

      <section className="aaj-box">
        <h2>💰 {hi ? `आज के भाव${r?.city ? ` (${r.city})` : ''}` : `Today's rates${r?.city ? ` (${r.city})` : ''}`}</h2>
        {!r ? (
          <p className="city-note">{hi ? 'आज के भाव अभी अपडेट नहीं हुए हैं।' : "Today's rates have not been updated yet."}</p>
        ) : (
          <>
            <dl className="aaj-grid">
              {rateRows
                .filter(([, v]) => v)
                .map(([k, v, unit]) => (
                  <div key={k}>
                    <dt>
                      {k} <small>({unit})</small>
                    </dt>
                    <dd>{rupee(v as number)}</dd>
                  </div>
                ))}
            </dl>
            <p className="aaj-note">
              {hi ? 'तारीख़: ' : 'Date: '}
              {new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(r.rateDate))}
              {r.sourceNote ? ` · ${hi ? 'स्रोत' : 'Source'}: ${r.sourceNote}` : ''}. {hi ? 'दुकान / पंप पर भाव थोड़ा अलग हो सकता है।' : 'Shop / pump prices may differ slightly.'}
            </p>
          </>
        )}
      </section>
    </div>
  )
}
