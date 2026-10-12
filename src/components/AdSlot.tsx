import { getSettings } from '@/lib/queries'
import { getLang, t } from '@/lib/i18n'
import { AdPush } from './client/AdPush'

type Pos = 'header' | 'inArticle' | 'sidebar' | 'feed' | 'footer'

const HEIGHT: Record<Pos, number> = { header: 100, inArticle: 280, sidebar: 600, feed: 250, footer: 100 }

/**
 * Space for ads is always reserved, so turning ads on later never shifts the layout (good CLS score).
 * Before AdSense approval it renders nothing in production (empty reserved space looks bad), and a
 * dashed placeholder in development.
 */
export async function AdSlot({ pos }: { pos: Pos }) {
  const [s, lang] = await Promise.all([getSettings(), getLang()])
  const slot = s?.adSlots?.[pos]
  const on = s?.adsEnabled && s?.adsenseClient && slot
  const style = { ['--ad-h' as any]: `${HEIGHT[pos]}px` } as any

  if (!on) {
    if (process.env.NODE_ENV !== 'production') {
      return (
        <div className="ad" style={style}>
          <div className="ad-ph">Ad space: {pos}</div>
        </div>
      )
    }
    return null
  }

  return (
    <div className="ad" style={style}>
      <div className="ad-label">{t(lang, 'ad')}</div>
      <ins
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={s.adsenseClient}
        data-ad-slot={slot}
        data-ad-format={pos === 'inArticle' ? 'fluid' : 'auto'}
        data-ad-layout={pos === 'inArticle' ? 'in-article' : undefined}
        data-full-width-responsive="true"
      />
      <AdPush />
    </div>
  )
}
