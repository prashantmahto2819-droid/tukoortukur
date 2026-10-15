import { headers } from 'next/headers'
import { SliderLive } from '@/components/client/SliderLive'
import { getPayload } from '@/lib/payload'
import { resolveSlider } from '@/lib/sliderResolve'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ locale?: string }> }

export default async function SliderPreviewPage({ params, searchParams }: Props) {
  const [{ id }, { locale }] = await Promise.all([params, searchParams])
  const lang = locale === 'en' ? 'en' : 'hi'
  const payload = await getPayload()
  const { user } = await payload.auth({ headers: await headers() })
  const active = user && ((user as any).status ?? 'active') === 'active'
  if (!active) {
    return (
      <div className="studio-empty" style={{ margin: 40 }}>
        <strong>Login zaroori hai</strong>
        <p>Slider preview sirf team ke liye hai.</p>
      </div>
    )
  }
  let initial = null
  if (id !== 'new') {
    try {
      const doc = await payload.findByID({ collection: 'sliders', id, draft: true, depth: 0, locale: lang, overrideAccess: true })
      initial = await resolveSlider(payload, doc, lang, undefined, { preview: true })
    } catch {
      initial = null
    }
  }
  return <SliderLive initial={initial} />
}
