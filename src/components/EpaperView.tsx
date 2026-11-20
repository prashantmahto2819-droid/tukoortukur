import Link from 'next/link'
import { PrintButton } from './client/PrintButton'
import { getEdition, istDate, isOut, latestEdition, releaseHour } from '@/lib/epaper'
import { lp, type Lang } from '@/lib/i18n'
import { absUrl, articlePath, imgSrc, mediaOf } from '@/lib/utils'

const longDate = (date: string, hi: boolean) => new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))
const hourLabel = (h: number, hi: boolean) => (hi ? `${h < 12 ? 'सुबह' : h < 16 ? 'दोपहर' : h < 20 ? 'शाम' : 'रात'} ${((h + 11) % 12) + 1} बजे` : `${((h + 11) % 12) + 1} ${h < 12 ? 'AM' : 'PM'}`)

/** 📰 One day's e-paper: masthead, lead story, then stories by section. Prints as a clean 2-column paper. */
export async function EpaperView({ date, lang }: { date: string; lang: Lang }) {
  const hi = lang === 'hi'
  const out = isOut(date)
  const ed = out ? await getEdition(date, lang) : null
  const latest = latestEdition()
  const days = Array.from({ length: 7 }, (_, i) => istDate(Date.parse(`${latest}T12:00:00Z`) - i * 86400_000))
  const h = releaseHour()
  return (
    <div className="wrap epaper" style={{ padding: '22px 16px 44px', maxWidth: 1000 }}>
      <div className="ep-tools no-print">
        <div className="city-chips" style={{ margin: 0 }}>
          {days.map((d) => (
            <Link key={d} href={lp(lang, `/epaper/${d}`)} aria-current={d === date ? 'page' : undefined}>
              {new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`))}
            </Link>
          ))}
        </div>
        {ed && ed.total > 0 && <PrintButton label={hi ? 'PDF सेव / प्रिंट करें' : 'Save as PDF / print'} />}
      </div>

      <header className="ep-mast">
        <img src="/logo.png" alt="Tukoor Tukur" width={150} height={62} />
        <div>
          <h1>{hi ? 'टुकूर टुकुर — ई-पेपर' : 'Tukoor Tukur — e-paper'}</h1>
          <p>
            {longDate(date, hi)} · {hi ? `${hourLabel(h, hi)} का अंक` : `${hourLabel(h, hi)} edition`} · tukoortukur.com
          </p>
        </div>
      </header>

      {!out && (
        <p className="city-note">
          {hi ? `इस दिन का अंक ${hourLabel(h, hi)} जारी होगा। ` : `This day's edition comes out at ${hourLabel(h, hi)}. `}
          <Link href={lp(lang, `/epaper/${latest}`)}>{hi ? 'पिछला अंक पढ़ें →' : 'Read the latest edition →'}</Link>
        </p>
      )}
      {ed && ed.total === 0 && <p className="city-note">{hi ? 'इस अंक में कोई खबर नहीं है।' : 'No stories in this edition.'}</p>}

      {ed?.lead && (
        <article className="ep-lead">
          {imgSrc(ed.lead.heroImage, 1200) && <img src={imgSrc(ed.lead.heroImage, 1200) as string} alt={mediaOf(ed.lead.heroImage)?.alt || ed.lead.title} />}
          <div>
            <h2>
              <Link href={articlePath(ed.lead, lang)}>{ed.lead.title}</Link>
            </h2>
            {ed.lead.location && <b className="ep-place">{ed.lead.location}</b>}
            {ed.lead.excerpt && <p>{ed.lead.excerpt}</p>}
            <small className="ep-url">{absUrl(articlePath(ed.lead, lang))}</small>
          </div>
        </article>
      )}

      {ed?.sections.map((s) => (
        <section key={s.slug} className="ep-sec">
          <h2>{s.name}</h2>
          <div className="ep-cols">
            {s.items.map((a: any) => (
              <article key={a.id} className="ep-item">
                {imgSrc(a.heroImage, 480) && <img src={imgSrc(a.heroImage, 480) as string} alt="" loading="lazy" />}
                <h3>
                  <Link href={articlePath(a, lang)}>{a.title}</Link>
                </h3>
                {a.excerpt && (
                  <p>
                    {a.location && <b>{a.location}: </b>}
                    {a.excerpt}
                  </p>
                )}
                <small className="ep-url">{absUrl(articlePath(a, lang))}</small>
              </article>
            ))}
          </div>
        </section>
      ))}

      {ed && ed.total > 0 && (
        <footer className="ep-foot">
          {hi ? `इस अंक में ${ed.total} खबरें · पूरी खबर के लिए शीर्षक पर क्लिक करें या दिया गया पता खोलें · © टुकूर टुकुर` : `${ed.total} stories in this edition · click a headline or open the address for the full story · © Tukoor Tukur`}
        </footer>
      )}
    </div>
  )
}
