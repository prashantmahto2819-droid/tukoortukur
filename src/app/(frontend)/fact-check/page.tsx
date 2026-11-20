import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { RowCard } from '@/components/Cards'
import { Sidebar } from '@/components/Sidebar'
import { VERDICTS } from '@/lib/fact'
import { alternatesFor, getLang, lp } from '@/lib/i18n'
import { getPayload } from '@/lib/payload'
import { CARD_SELECT, memo } from '@/lib/queries'
import { ROBOTS_FULL } from '@/lib/utils'

type Props = { searchParams: Promise<{ page?: string }> }

const load = (lang: string, page: number) =>
  memo(`fact:${lang}:${page}`, 60, async () => {
    const payload = await getPayload()
    return payload.find({
      collection: 'articles',
      where: { and: [{ _status: { equals: 'published' } }, { factVerdict: { exists: true } }, { factClaim: { exists: true } }] } as any,
      select: { ...CARD_SELECT, factClaim: true, factVerdict: true } as any,
      sort: '-publishedAt',
      limit: 20,
      page,
      depth: 1,
      locale: lang as any,
      overrideAccess: false,
    })
  })

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  const hi = lang === 'hi'
  return {
    title: hi ? 'फ़ैक्ट चेक — वायरल दावों की पड़ताल, सच या झूठ' : 'Fact check — viral claims verified',
    description: hi
      ? 'सोशल मीडिया और व्हाट्सऐप पर वायरल दावों, तस्वीरों और वीडियो की पड़ताल — क्या सही है, क्या ग़लत, सबूत के साथ।'
      : 'We check viral claims, photos and videos from social media and WhatsApp — what is true and what is not, with evidence.',
    alternates: alternatesFor(lang, '/fact-check'),
    robots: ROBOTS_FULL,
  }
}

/** ✅ Fact check: stories where the desk filled in a claim and a verdict. */
export default async function FactCheckPage({ searchParams }: Props) {
  const page = Math.max(1, Number((await searchParams).page) || 1)
  const lang = await getLang()
  const hi = lang === 'hi'
  const list = await load(lang, page)
  if (page > 1 && !list.docs.length) notFound()
  return (
    <div className="wrap grid-main">
      <div>
        <header className="page-head">
          <h1>✅ {hi ? 'फ़ैक्ट चेक' : 'Fact check'}</h1>
          <p>{hi ? 'वायरल दावों की पड़ताल — सबूत के साथ। कोई संदिग्ध मैसेज, फ़ोटो या वीडियो मिला है? हमें भेजिए, हम जाँचेंगे।' : 'Viral claims, checked with evidence. Got a doubtful message, photo or video? Send it to us.'}</p>
          <p>
            <Link className="city-send" href={lp(lang, '/send-news')}>
              📨 {hi ? 'जाँच के लिए भेजें' : 'Send for checking'}
            </Link>
          </p>
        </header>
        {(list.docs as any[]).map((a) => {
          const v = VERDICTS[a.factVerdict]
          return (
            <div key={a.id} className="fact-row">
              {v && (
                <p className={`fact-chip ${v.cls}`}>
                  <b>
                    {v.icon} {hi ? v.hi : v.en}
                  </b>
                  <span>{a.factClaim}</span>
                </p>
              )}
              <RowCard a={a} />
            </div>
          )
        })}
        {!list.docs.length && <p className="empty">{hi ? 'अभी कोई फ़ैक्ट चेक प्रकाशित नहीं हुआ है।' : 'No fact checks published yet.'}</p>}
        <nav className="pager" aria-label={hi ? 'पेज' : 'Page'}>
          {list.hasPrevPage ? (
            <Link className="btn btn-ghost" href={lp(lang, `/fact-check${page - 1 > 1 ? `?page=${page - 1}` : ''}`)}>
              ← {hi ? 'पिछला' : 'Previous'}
            </Link>
          ) : (
            <span />
          )}
          {list.hasNextPage ? (
            <Link className="btn btn-ghost" href={lp(lang, `/fact-check?page=${page + 1}`)}>
              {hi ? 'अगला' : 'Next'} →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      </div>
      <Sidebar />
    </div>
  )
}
