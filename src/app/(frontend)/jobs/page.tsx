import type { Metadata } from 'next'
import Link from 'next/link'
import { alternatesFor, getLang, lp, t } from '@/lib/i18n'
import { getPayload } from '@/lib/payload'
import { memo } from '@/lib/queries'
import { absUrl, articlePath, ROBOTS_FULL } from '@/lib/utils'

type Props = { searchParams: Promise<{ type?: string }> }

const KINDS = {
  job: { hi: '💼 भर्ती', en: '💼 Jobs' },
  result: { hi: '📊 रिज़ल्ट', en: '📊 Results' },
  admit: { hi: '🎫 एडमिट कार्ड', en: '🎫 Admit cards' },
  exam: { hi: '🗓️ परीक्षा', en: '🗓️ Exams' },
  admission: { hi: '🎓 प्रवेश', en: '🎓 Admissions' },
} as const
type Kind = keyof typeof KINDS

const IST = 5.5 * 3600_000
const day = (iso: string | null | undefined, hi: boolean) =>
  iso ? new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso)) : ''
/** whole days from today (IST) to the date; negative = passed */
const daysLeft = (iso: string) => Math.floor((Date.parse(iso) + IST) / 86400_000) - Math.floor((Date.now() + IST) / 86400_000)

const load = (lang: string) =>
  memo(`notices:${lang}`, 60, async () => {
    const payload = await getPayload()
    const res = await payload.find({ collection: 'notices' as any, where: { active: { equals: true } }, limit: 300, depth: 1, sort: '-createdAt', locale: lang as any })
    return res.docs as any[]
  })

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  return { title: t(lang, 'jobsTitle'), description: t(lang, 'jobsIntro'), alternates: alternatesFor(lang, '/jobs'), robots: ROBOTS_FULL }
}

/** 🎓 Jobs, results, admit cards, exam dates — open ones first (nearest last date on top), past ones below. */
export default async function JobsPage({ searchParams }: Props) {
  const { type } = await searchParams
  const lang = await getLang()
  const hi = lang === 'hi'
  const kind = (type && type in KINDS ? type : '') as Kind | ''
  const all = await load(lang)
  const list = kind ? all.filter((n) => n.kind === kind) : all
  const open = list
    .filter((n) => !n.lastDate || daysLeft(n.lastDate) >= 0)
    .sort((a, b) => (a.lastDate ? Date.parse(a.lastDate) : Infinity) - (b.lastDate ? Date.parse(b.lastDate) : Infinity) || Date.parse(b.createdAt) - Date.parse(a.createdAt))
  const past = list.filter((n) => n.lastDate && daysLeft(n.lastDate) < 0).sort((a, b) => Date.parse(b.lastDate) - Date.parse(a.lastDate)).slice(0, 30)

  const ld = open
    .filter((n) => n.kind === 'job' && n.lastDate)
    .slice(0, 20)
    .map((n) => ({
      '@context': 'https://schema.org',
      '@type': 'JobPosting',
      title: n.title,
      description: [n.details, n.qualification, n.posts ? `${n.posts} posts` : ''].filter(Boolean).join(' — ') || n.title,
      datePosted: n.startDate || n.createdAt,
      validThrough: n.lastDate,
      hiringOrganization: { '@type': 'Organization', name: n.org },
      jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressRegion: n.scope === 'cg' ? 'Chhattisgarh' : undefined, addressCountry: 'IN' } },
      directApply: false,
      url: absUrl(lp(lang, '/jobs')),
    }))

  const Item = ({ n, old }: { n: any; old?: boolean }) => {
    const left = n.lastDate ? daysLeft(n.lastDate) : null
    const art = n.article && typeof n.article === 'object' ? n.article : null
    return (
      <li className={`nt${old ? ' old' : ''}`}>
        <div className="nt-top">
          <span className="nt-kind">{KINDS[n.kind as Kind]?.[lang] || n.kind}</span>
          <span className="nt-org">{n.org}</span>
          {left !== null && !old && <span className={`nt-left${left <= 3 ? ' soon' : ''}`}>{left === 0 ? (hi ? 'आज आख़िरी दिन' : 'Last day today') : hi ? `${left} दिन बाकी` : `${left} days left`}</span>}
        </div>
        <h3>{n.title}</h3>
        <p className="nt-facts">
          {n.posts ? <span>{hi ? `पद: ${n.posts}` : `Posts: ${n.posts}`}</span> : null}
          {n.qualification ? <span>{hi ? `योग्यता: ${n.qualification}` : `Eligibility: ${n.qualification}`}</span> : null}
          {n.startDate ? <span>{hi ? `शुरू: ${day(n.startDate, hi)}` : `Opens: ${day(n.startDate, hi)}`}</span> : null}
          {n.lastDate ? <span>{n.kind === 'job' || n.kind === 'admission' ? (hi ? 'अंतिम तिथि' : 'Last date') : hi ? 'तारीख़' : 'Date'}: <b>{day(n.lastDate, hi)}</b></span> : null}
        </p>
        {n.details && <p className="nt-details">{n.details}</p>}
        {n.auto && !n.details && !n.lastDate && <p className="nt-auto">{hi ? 'आधिकारिक साइट पर जारी सूचना — तारीख़ और शर्तें नोटिस में देखें।' : 'Notice published on the official site — see it for dates and conditions.'}</p>}
        <div className="nt-links">
          <a className="btn btn-sm" href={n.link} target="_blank" rel="noopener nofollow">
            {hi ? 'आधिकारिक नोटिस / आवेदन' : 'Official notice / apply'} ↗
          </a>
          {art?.slug && (
            <Link className="btn btn-ghost btn-sm" href={articlePath(art, lang)}>
              {hi ? 'पूरी खबर पढ़ें' : 'Read full story'}
            </Link>
          )}
        </div>
      </li>
    )
  }

  return (
    <div className="wrap" style={{ padding: '22px 16px 44px', maxWidth: 920 }}>
      {ld.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />}
      <header className="page-head">
        <h1>🎓 {t(lang, 'jobsTitle')}</h1>
        <p>{t(lang, 'jobsIntro')}</p>
      </header>
      <nav className="city-chips" aria-label={hi ? 'प्रकार' : 'Type'}>
        <Link href={lp(lang, '/jobs')} aria-current={!kind ? 'page' : undefined}>
          {hi ? 'सभी' : 'All'}
        </Link>
        {(Object.keys(KINDS) as Kind[]).map((k) => (
          <Link key={k} href={lp(lang, `/jobs?type=${k}`)} aria-current={kind === k ? 'page' : undefined}>
            {KINDS[k][lang]}
          </Link>
        ))}
      </nav>
      {open.length === 0 && past.length === 0 && <p className="city-note">{hi ? 'अभी यहाँ कोई सूचना नहीं है। जल्द जुड़ेगी।' : 'Nothing here yet.'}</p>}
      {open.length > 0 && (
        <ul className="nt-list">
          {open.map((n) => (
            <Item key={n.id} n={n} />
          ))}
        </ul>
      )}
      {past.length > 0 && (
        <>
          <h2 style={{ fontSize: 20, marginTop: 28 }}>{hi ? 'जिनकी तारीख़ निकल चुकी' : 'Past dates'}</h2>
          <ul className="nt-list">
            {past.map((n) => (
              <Item key={n.id} n={n} old />
            ))}
          </ul>
        </>
      )}
      <p className="note" style={{ marginTop: 22 }}>
        {hi
          ? 'आवेदन से पहले आधिकारिक नोटिस ज़रूर पढ़ें — तारीख़ें और शर्तें वहीं की मान्य हैं। टुकूर टुकुर किसी भर्ती के लिए पैसे नहीं लेता।'
          : 'Always read the official notice before applying — dates and conditions there are final. Tukoor Tukur never charges money for any recruitment.'}
      </p>
    </div>
  )
}
