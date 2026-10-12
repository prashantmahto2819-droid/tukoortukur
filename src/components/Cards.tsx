import Link from 'next/link'
import { getLang, lp, t, timeAgo, type Lang } from '@/lib/i18n'
import { articlePath, catOf, imgSrc, imgSrcSet, mediaOf, youtubeId } from '@/lib/utils'
import { ArrowIcon, PlayIcon } from './Icons'

/** Responsive photo: the browser downloads only the size it needs (see /img route). */
const Img = ({ m, eager = false, sizes }: { m: any; eager?: boolean; sizes: string }) => {
  const img = mediaOf(m)
  if (!img) return null
  return (
    <img
      src={imgSrc(m, 800) || img.url}
      srcSet={imgSrcSet(m)}
      sizes={sizes}
      alt={img.alt}
      width={img.width}
      height={img.height}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      decoding="async"
    />
  )
}

const Thumb = ({ a, eager, lang, sizes }: { a: any; eager?: boolean; lang: Lang; sizes: string }) => (
  <div className="thumb">
    <Img m={a.heroImage} eager={eager} sizes={sizes} />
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
      {a.articleType && a.articleType !== 'news' && (
        <span className="by">
          🖋️ {typeof a.author === 'object' && a.author?.name ? a.author.name : t(lang, a.articleType === 'column' ? 'column' : 'opinion')}
        </span>
      )}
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
      <Thumb a={a} eager lang={lang} sizes="(min-width: 1000px) 560px, 100vw" />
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
      <Thumb a={a} lang={lang} sizes="(min-width: 1000px) 280px, (min-width: 560px) 45vw, 100vw" />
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
      <Thumb a={a} lang={lang} sizes="(min-width: 640px) 210px, 118px" />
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
            <div className="ring">{img && <img src={imgSrc(s.cover, 160)} alt="" loading="lazy" width={68} height={68} />}</div>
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
            {img && <img src={imgSrc(s.cover, 480)} alt={img.alt} loading="lazy" />}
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
        const src = (img && imgSrc(r.poster, 320)) || (yt ? `https://i.ytimg.com/vi/${yt}/oardefault.jpg` : null)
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

/** Category block on the homepage: one picture story + a short headline list. */
export async function CatBlock({ cat, docs }: { cat: any; docs: any[] }) {
  if (!docs.length) return null
  const lang = await getLang()
  const [first, ...rest] = docs
  return (
    <section className="cat-block" style={catStyle(cat)}>
      <SectionHead title={cat.name} icon={cat.icon} color={cat.color} href={`/${cat.slug}`} />
      <Card a={first} showCat={false} />
      {rest.length > 0 && (
        <ul className="mini">
          {rest.map((a) => (
            <li key={a.id}>
              <Link href={articlePath(a, lang)}>{a.title}</Link>
              <time dateTime={a.publishedAt}>{timeAgo(a.publishedAt, lang)}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Numbered "most read" strip. */
export async function TrendingStrip({ items }: { items: any[] }) {
  if (!items.length) return null
  const lang = await getLang()
  return (
    <section className="trend-strip" aria-label={t(lang, 'trending')}>
      <div className="trend-label">🔥 {t(lang, 'trending')}</div>
      <ol>
        {items.map((a, i) => (
          <li key={a.id}>
            <span className="num">{i + 1}</span>
            <Link href={articlePath(a, lang)}>{a.title}</Link>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** Columnist card: photo, column name, latest piece. */
export async function ColumnCard({ col }: { col: any }) {
  const lang = await getLang()
  const writer = col.columnist && typeof col.columnist === 'object' ? col.columnist : null
  const face = mediaOf(writer?.photo) ? writer.photo : col.cover
  const img = mediaOf(face)
  return (
    <div className="col-card">
      <Link href={lp(lang, `/columns/${col.slug}`)} className="col-head">
        {img ? <img src={imgSrc(face, 160)} alt={writer?.name || ''} loading="lazy" width={64} height={64} /> : <span className="col-ph">🖋️</span>}
        <span>
          <strong>{col.name}</strong>
          {writer && <small>{writer.name}</small>}
        </span>
      </Link>
      {col.latest ? (
        <Link href={articlePath(col.latest, lang)} className="col-latest">
          {col.latest.title}
        </Link>
      ) : (
        col.tagline && <p className="col-latest muted">{col.tagline}</p>
      )}
    </div>
  )
}
