import type { Metadata } from 'next'
import Link from 'next/link'
import { PLACE_LIST } from '@/lib/desk/flags'
import { alternatesFor, getLang, lp } from '@/lib/i18n'

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  return {
    title: lang === 'hi' ? 'अपने शहर की खबरें — छत्तीसगढ़ के सभी ज़िले' : 'News by city — all Chhattisgarh districts',
    description: lang === 'hi' ? 'छत्तीसगढ़ के सभी 33 ज़िलों और देश के बड़े शहरों की ताज़ा खबरें — अपना शहर चुनें।' : 'Latest news from all 33 districts of Chhattisgarh and major Indian cities — pick your city.',
    alternates: alternatesFor(lang, '/city'),
  }
}

/** 📍 Index of all city / district pages. */
export default async function CitiesPage() {
  const lang = await getLang()
  const hi = lang === 'hi'
  const group = (cg: boolean) => (
    <div className="city-chips">
      {PLACE_LIST.filter((p) => p.cg === cg).map((p) => (
        <Link key={p.slug} href={lp(lang, `/city/${p.slug}`)}>
          {hi ? p.name : p.en}
        </Link>
      ))}
    </div>
  )
  return (
    <div className="wrap" style={{ padding: '22px 16px 44px', maxWidth: 980 }}>
      <header className="page-head">
        <h1>📍 {hi ? 'अपने शहर की खबरें' : 'News by city'}</h1>
        <p>{hi ? 'अपना ज़िला या शहर चुनें।' : 'Pick your district or city.'}</p>
      </header>
      <h2 style={{ fontSize: 20 }}>{hi ? 'छत्तीसगढ़ के ज़िले' : 'Chhattisgarh districts'}</h2>
      {group(true)}
      <h2 style={{ fontSize: 20, marginTop: 24 }}>{hi ? 'देश के बड़े शहर' : 'Major cities'}</h2>
      {group(false)}
    </div>
  )
}
