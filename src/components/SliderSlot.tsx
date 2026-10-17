import { cache } from 'react'
import { getPayload } from '@/lib/payload'
import { getLang } from '@/lib/i18n'
import { memo } from '@/lib/queries'
import { resolveSlider } from '@/lib/sliderResolve'
import { Slider } from './client/Slider'

type Place = 'home-top' | 'home-middle' | 'category-top' | 'article-bottom' | 'columns-top'

/** All published sliders that have a site placement — one query per page view. */
const getPlacedSliders = cache(async () => {
  const lang = await getLang()
  try {
    return await memo(`sliders:placed:${lang}`, 60, async () => {
      const payload = await getPayload()
      const res = await payload.find({
        collection: 'sliders',
        where: { and: [{ _status: { equals: 'published' } }, { placements: { exists: true } }] },
        sort: 'order',
        limit: 50,
        depth: 0,
        locale: lang,
      })
      return res.docs as any[]
    })
  } catch {
    return []
  }
})

const live = (s: any, lang: string) => {
  const now = Date.now()
  if (s.startDate && new Date(s.startDate).getTime() > now) return false
  if (s.endDate && new Date(s.endDate).getTime() < now) return false
  if (s.language && s.language !== 'both' && s.language !== lang) return false
  return true
}

/** The ready-to-show slider for a place (null if none) — also used by the homepage to avoid repeating its stories. */
export const resolvePlaced = cache(async (place: Place, categoryId?: number | string) => {
  const [list, lang] = await Promise.all([getPlacedSliders(), getLang()])
  const s = list.find((x) => {
    if (!Array.isArray(x.placements) || !x.placements.includes(place) || !live(x, lang)) return false
    const cats: any[] = Array.isArray(x.categories) ? x.categories : []
    if ((place === 'category-top' || place === 'article-bottom') && cats.length) {
      return categoryId != null && cats.some((c) => String(typeof c === 'object' ? c?.id : c) === String(categoryId))
    }
    return true
  })
  if (!s) return null
  const payload = await getPayload()
  const data = await resolveSlider(payload, s, lang)
  return data?.slides.length ? data : null
})

/** Shows the first matching slider for a place on the site (nothing if none). */
export async function SliderSlot({ place, categoryId, priority = false }: { place: Place; categoryId?: number | string; priority?: boolean }) {
  const data = await resolvePlaced(place, categoryId)
  if (!data) return null
  return (
    <div className={`slider-slot slider-slot--${place}`}>
      <Slider data={data} priority={priority} />
    </div>
  )
}

/** Slider block inside a Page or article (by id). */
export async function SliderById({ id }: { id: number | string }) {
  const payload = await getPayload()
  const lang = await getLang()
  try {
    const s = await payload.findByID({ collection: 'sliders', id, depth: 0, locale: lang })
    if (!s || (s as any)._status !== 'published' || !live(s, lang)) return null
    const data = await resolveSlider(payload, s, lang)
    if (!data?.slides.length) return null
    return (
      <div className="slider-slot slider-slot--block">
        <Slider data={data} />
      </div>
    )
  } catch {
    return null
  }
}
