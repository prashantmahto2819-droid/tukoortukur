import Link from 'next/link'
import { getLang, lp, t, timeAgo, type Lang } from '@/lib/i18n'
import { articlePath, catOf, mediaOf, youtubeId } from '@/lib/utils'
import { ArrowIcon, PlayIcon } from './Icons'

const Img = ({ m, eager = false }: { m: any; eager?: boolean }) => {
  const img = mediaOf(m)
  if (!img) return null
  return (
    <img
      src={img.url}
      alt={img.alt}
      width={img.width}
      height={img.height}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      decoding="async"
    />
  )
}

const Thumb = ({ a, eager, lang }: { a: any; eager?: boolean; lang: Lang }) => (
  <div className="thumb">
    <Img m={a.heroImage} eager={eager} />
    {a.videoUrl && (
      <span className="play" aria-label={t(lang, 'video')}>
        <PlayIcon />
      </span>
    )}
  </div>
)

const catStyle = (c: any) => (c?.color ? ({ ['--sec' as any]: c.color } as any) : undefined)

const Meta = ({ a, showCat = true, lang }: { a: any; showCat?: boolean; lang: Lang }) => {
  const c = catOf(a.category)
  return (
    <div className="meta">
      {showCat && c && (
        <span className="pill" style={catStyle(c)}>
          {c.name}
        </span>
      )}
      {a.isSponsored && <span className="sponsored">{t(lang, 'sponsored')}</span>}
      <time dateTime={a.publishedAt}>{timeAgo(a.publishedAt, lang)}</time>
    </div>
  )
}

/** Big top story: headline sits on the photo, like Tukoor Tukur social posts. */
export async function LeadCard({ a }: { a: any }) {
  const lang = await getLang()
  const c = catOf(a.category)
  return (
    <Link href={articlePath(a, lang)} className="lead">
      <Thumb a={a} eager lang={lang} />
      <div className="lead-body">
        <div className="tags">
          {a.location && <span className="loc">📍 {a.location}</span>}
          {a.isSponsored && <span className="sponsored">{t(lang, 'sponsored')}</span>}
          {c && (
            <span className="pill" style={catStyle(c)}>
              {c.name}
            </span>
          )}
        </div>
        <h2>{a.title}</h2>
        {a.excerpt && <p>{a.excerpt}</p>}
        <div className="meta">
          <time dateTime={a.publishedAt}>{timeAgo(a.publishedAt, lang)}</time>
        </div>
      </div>
    </Link>
  )
}

export async function Card({ a, showCat = true }: { a: any; showCat?: boolean }) {
  const lang = await getLang()
  return (
    <Link href={articlePath(a, lang)} className="card">
      <Thumb a={a} lang={lang} />
      <h3>{a.title}</h3>
      <Meta a={a} showCat={showCat} lang={lang} />
    </Link>
  )
}

export async function RowCard({ a, showCat = true }: { a: any; showCat?: boolean }) {
  const lang = await getLang()
  return (
    <Link href={articlePath(a, lang)} className="row-card">
      <div>
        <h3>{a.title}</h3>
        <Meta a={a} showCat={showCat} lang={lang} />
      </div>
      <Thumb a={a} lang={lang} />
    </Link>
  )
}

export async function SectionHead({ title, href, color, icon }: { title: string; href?: string; color?: string; icon?: string }) {
  const lang = await getLang()
  return (
    <div className="sec-head" style={color ? ({ ['--sec' as any]: color } as any) : undefined}>
      <h2>
        {icon && (
          <span className="ico" aria-hidden="true">
            {icon}
          </span>
        )}
        {title}
      </h2>
      {href && (
        <Link href={lp(lang, href)} className="btn btn-ghost btn-sm">
          {t(lang, 'seeMore')}
          <ArrowIcon />
        </Link>
      )}
    </div>
  )
}

export async function StoryCircles({ stories }: { stories: any[] }) {
  if (!stories.length) return null
  const lang = await getLang()
  return (
    <div className="stories" aria-label={t(lang, 'webStoriesTitle')}>
      {stories.map((s) => {
        const img = mediaOf(s.cover)
        return (
          <a key={s.id} href={lp(lang, `/web-stories/${s.slug}`)} className="story">
            <div className="ring">{img && <img src={img.url} alt="" loading="lazy" />}</div>
            <span className="t">{s.title}</span>
          </a>
        )
      })}
    </div>
  )
}

export async function StoryGrid({ stories }: { stories: any[] }) {
  const lang = await getLang()
  return (
    <div className="story-grid">
      {stories.map((s) => {
        const img = mediaOf(s.cover)
        return (
          <a key={s.id} href={lp(lang, `/web-stories/${s.slug}`)} className="story-card">
            {img && <img src={img.url} alt={img.alt} loading="lazy" />}
            <span className="cap">{s.title}</span>
          </a>
        )
      })}
    </div>
  )
}

export async function ReelStrip({ reels }: { reels: any[] }) {
  const lang = await getLang()
  return (
    <div className="reel-strip">
      {reels.map((r) => {
        const img = mediaOf(r.poster)
        const yt = r.source === 'youtube' ? youtubeId(r.youtubeUrl) : null
        const src = img?.url || (yt ? `https://i.ytimg.com/vi/${yt}/oardefault.jpg` : null)
        return (
          <Link key={r.id} href={lp(lang, `/reels/${r.slug}`)} className="reel-tile">
            {src && <img src={src} alt="" loading="lazy" />}
            <span className="play" aria-hidden="true">
              <PlayIcon />
            </span>
            <span className="cap">{r.title}</span>
          </Link>
        )
      })}
    </div>
  )
}
