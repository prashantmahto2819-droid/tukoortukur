import Link from 'next/link'
import { getSettings, getTrending } from '@/lib/queries'
import { articlePath } from '@/lib/utils'
import { AdSlot } from './AdSlot'
import { SectionHead } from './Cards'

export async function Sidebar() {
  const [trending, s] = await Promise.all([getTrending(8), getSettings()])
  return (
    <aside className="aside">
      {trending.length > 0 && (
        <section className="trend">
          <SectionHead title="ट्रेंडिंग" icon="🔥" />
          <ol>
            {trending.map((a: any) => (
              <li key={a.id}>
                <Link href={articlePath(a)}>{a.title}</Link>
              </li>
            ))}
          </ol>
        </section>
      )}
      {(s?.whatsappChannel || s?.instagram || s?.youtube) && (
        <div className="follow">
          <h3>हर ख़बर सबसे पहले</h3>
          <p>टुकूर टुकुर को फॉलो करें और ब्रेकिंग न्यूज़ सीधे फ़ोन पर पाएँ।</p>
          <div className="links">
            {s.whatsappChannel && (
              <a href={s.whatsappChannel} target="_blank" rel="noopener noreferrer">
                WhatsApp चैनल
              </a>
            )}
            {s.instagram && (
              <a href={s.instagram} target="_blank" rel="noopener noreferrer">
                Instagram
              </a>
            )}
            {s.youtube && (
              <a href={s.youtube} target="_blank" rel="noopener noreferrer">
                YouTube
              </a>
            )}
          </div>
        </div>
      )}
      <div className="aside-sticky">
        <AdSlot pos="sidebar" />
      </div>
    </aside>
  )
}
