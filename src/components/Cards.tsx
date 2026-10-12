import Link from 'next/link'
import { articlePath, catOf, mediaOf, timeAgo, youtubeId } from '@/lib/utils'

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

const Thumb = ({ a, eager }: { a: any; eager?: boolean }) => (
  <div className="thumb">
    <Img m={a.heroImage} eager={eager} />
    {a.videoUrl && (
      <span className="play" aria-label="वीडियो">
        ▶
      </span>
    )}
  </div>
)

const Meta = ({ a, showCat = true }: { a: any; showCat?: boolean }) => {
  const c = catOf(a.category)
  return (
    <div className="meta">
      {showCat && c && (
        <span className="kicker" style={c.color ? ({ ['--sec' as any]: c.color } as any) : undefined}>
          {c.name}
        </span>
      )}
      <time dateTime={a.publishedAt}>{timeAgo(a.publishedAt)}</time>
    </div>
  )
}

export function LeadCard({ a }: { a: any }) {
  return (
    <Link href={articlePath(a)} className="lead">
      <Thumb a={a} eager />
      <Meta a={a} />
      <h2>{a.title}</h2>
      {a.excerpt && <p>{a.excerpt}</p>}
    </Link>
  )
}

export function Card({ a, showCat = true }: { a: any; showCat?: boolean }) {
  return (
    <Link href={articlePath(a)} className="card">
      <Thumb a={a} />
      <h3>{a.title}</h3>
      <Meta a={a} showCat={showCat} />
    </Link>
  )
}

export function RowCard({ a, showCat = true }: { a: any; showCat?: boolean }) {
  return (
    <Link href={articlePath(a)} className="row-card">
      <div>
        <h3>{a.title}</h3>
        <Meta a={a} showCat={showCat} />
      </div>
      <Thumb a={a} />
    </Link>
  )
}

export function SectionHead({ title, href, color, icon }: { title: string; href?: string; color?: string; icon?: string }) {
  return (
    <div className="sec-head" style={color ? ({ ['--sec' as any]: color } as any) : undefined}>
      <h2>
        {icon && <span aria-hidden="true">{icon}</span>}
        {title}
      </h2>
      {href && (
        <Link href={href} className="more">
          और देखें
        </Link>
      )}
    </div>
  )
}

export function StoryCircles({ stories }: { stories: any[] }) {
  if (!stories.length) return null
  return (
    <div className="stories" aria-label="वेब स्टोरीज़">
      {stories.map((s) => {
        const img = mediaOf(s.cover)
        return (
          <a key={s.id} href={`/web-stories/${s.slug}`} className="story">
            <div className="ring">{img && <img src={img.url} alt="" loading="lazy" />}</div>
            <span className="t">{s.title}</span>
          </a>
        )
      })}
    </div>
  )
}

export function StoryGrid({ stories }: { stories: any[] }) {
  return (
    <div className="story-grid">
      {stories.map((s) => {
        const img = mediaOf(s.cover)
        return (
          <a key={s.id} href={`/web-stories/${s.slug}`} className="story-card">
            {img && <img src={img.url} alt={img.alt} loading="lazy" />}
            <span className="cap">{s.title}</span>
          </a>
        )
      })}
    </div>
  )
}

export function ReelStrip({ reels }: { reels: any[] }) {
  return (
    <div className="reel-strip">
      {reels.map((r) => {
        const img = mediaOf(r.poster)
        const yt = r.source === 'youtube' ? youtubeId(r.youtubeUrl) : null
        const src = img?.url || (yt ? `https://i.ytimg.com/vi/${yt}/oardefault.jpg` : null)
        return (
          <Link key={r.id} href={`/reels/${r.slug}`} className="reel-tile">
            {src && <img src={src} alt="" loading="lazy" />}
            <span className="play" aria-hidden="true" style={{ top: 10, bottom: 'auto' }}>
              ▶
            </span>
            <span className="cap">{r.title}</span>
          </Link>
        )
      })}
    </div>
  )
}
