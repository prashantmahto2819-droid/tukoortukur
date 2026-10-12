import Link from 'next/link'
import { AdSlot } from './AdSlot'
import { Card, SectionHead } from './Cards'
import { JsonLd } from './JsonLd'
import { RichText } from './RichText'
import { Sidebar } from './Sidebar'
import { ShareBar } from './client/ShareBar'
import { ViewTracker } from './client/ViewTracker'
import { getAllCategories, getRelated, getSettings } from '@/lib/queries'
import { absUrl, articlePath, catOf, formatDate, mediaOf, youtubeId } from '@/lib/utils'

/** Splits the article body after the 3rd paragraph so an in-article ad sits inside the text. */
const splitContent = (content: any) => {
  const kids = content?.root?.children
  if (!Array.isArray(kids) || kids.length < 6) return [content, null]
  const cut = 3
  const part = (children: any[]) => ({ ...content, root: { ...content.root, children } })
  return [part(kids.slice(0, cut)), part(kids.slice(cut))]
}

export async function ArticleView({ a, preview = false }: { a: any; preview?: boolean }) {
  const [settings, related, cats] = await Promise.all([getSettings(), getRelated(a), getAllCategories()])
  const cat = catOf(a.category)
  const parentId = cat ? (typeof (cat as any).parent === 'object' ? (cat as any).parent?.id : (cat as any).parent) : null
  const parent = parentId ? cats.find((c) => c.id === parentId) : null
  const hero = mediaOf(a.heroImage)
  const author = a.author && typeof a.author === 'object' ? a.author : null
  const authorPhoto = mediaOf(author?.photo)
  const yt = youtubeId(a.videoUrl)
  const url = absUrl(articlePath(a))
  const [part1, part2] = splitContent(a.content)
  const updated = a.updatedAt && a.publishedAt && new Date(a.updatedAt).getTime() - new Date(a.publishedAt).getTime() > 10 * 60 * 1000
  const logo = mediaOf(settings?.logo)

  return (
    <div className="wrap grid-main">
      <article className="article">
        {preview && (
          <p style={{ background: 'var(--haldi)', padding: '8px 12px', borderRadius: 8, fontWeight: 700 }}>
            Preview — ye draft hai, abhi publish nahi hua
          </p>
        )}
        <nav className="crumbs" aria-label="breadcrumb">
          <Link href="/">होम</Link>
          <span aria-hidden="true">›</span>
          {parent && (
            <>
              <Link href={`/${parent.slug}`}>{parent.name}</Link>
              <span aria-hidden="true">›</span>
            </>
          )}
          {cat && <Link href={`/${cat.slug}`}>{cat.name}</Link>}
        </nav>

        <h1>{a.title}</h1>
        {a.excerpt && <p className="dek">{a.excerpt}</p>}

        <div className="byline">
          {authorPhoto && <img src={authorPhoto.url} alt="" />}
          <div>
            {author ? (
              <Link href={`/author/${author.slug}`} className="who">
                {author.name}
              </Link>
            ) : (
              <span className="who">{settings?.siteName || 'Tukoor Tukur'} डेस्क</span>
            )}
            <div className="meta">
              {a.location && <span>{a.location}</span>}
              <time dateTime={a.publishedAt}>{formatDate(a.publishedAt)}</time>
              {updated && <span>अपडेट: {formatDate(a.updatedAt)}</span>}
              {a.readingTime && <span>{a.readingTime} मिनट में पढ़ें</span>}
            </div>
          </div>
        </div>

        <figure className="figure">
          {yt ? (
            <div className="thumb">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${yt}`}
                title={a.title}
                style={{ width: '100%', height: '100%', border: 0 }}
                allow="encrypted-media; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : (
            hero && (
              <div className="thumb">
                <img src={hero.url} alt={hero.alt} width={hero.width} height={hero.height} fetchPriority="high" />
              </div>
            )
          )}
          {hero && !yt && (hero.alt || hero.credit) && (
            <figcaption>
              {(a.heroImage as any)?.caption || hero.alt}
              {hero.credit && ` (फ़ोटो: ${hero.credit})`}
            </figcaption>
          )}
        </figure>

        {Array.isArray(a.highlights) && a.highlights.length > 0 && (
          <div className="highlights">
            <ul>
              {a.highlights.map((h: any, i: number) => (
                <li key={h.id || i}>{h.point}</li>
              ))}
            </ul>
          </div>
        )}

        <RichText data={part1} />
        {part2 && (
          <>
            <AdSlot pos="inArticle" />
            <RichText data={part2} />
          </>
        )}

        {(a.sourceName || a.sourceUrl) && (
          <p className="source">
            स्रोत:{' '}
            {a.sourceUrl ? (
              <a href={a.sourceUrl} target="_blank" rel="noopener nofollow">
                {a.sourceName || a.sourceUrl}
              </a>
            ) : (
              a.sourceName
            )}
          </p>
        )}

        {Array.isArray(a.tags) && a.tags.length > 0 && (
          <div className="tags">
            {a.tags
              .filter((t: any) => typeof t === 'object')
              .map((t: any) => (
                <Link key={t.id} href={`/tag/${t.slug}`}>
                  #{t.name}
                </Link>
              ))}
          </div>
        )}

        <ShareBar url={url} title={a.title} />
        <AdSlot pos="footer" />

        {related.length > 0 && (
          <section>
            <SectionHead title="ये भी पढ़ें" color={cat?.color} />
            <div className="cards">
              {related.map((r: any) => (
                <Card key={r.id} a={r} showCat={false} />
              ))}
            </div>
          </section>
        )}

        {!preview && <ViewTracker collection="articles" id={a.id} />}

        <JsonLd
          data={[
            {
              '@context': 'https://schema.org',
              '@type': 'NewsArticle',
              mainEntityOfPage: { '@type': 'WebPage', '@id': url },
              headline: a.title.slice(0, 110),
              description: a.seo?.metaDescription || a.excerpt,
              image: hero ? [absUrl(hero.url)] : undefined,
              datePublished: a.publishedAt,
              dateModified: a.updatedAt || a.publishedAt,
              inLanguage: 'hi-IN',
              articleSection: cat?.nameEn || cat?.name,
              keywords: Array.isArray(a.tags) ? a.tags.map((t: any) => t?.name).filter(Boolean).join(', ') : undefined,
              author: author
                ? [{ '@type': 'Person', name: author.name, url: absUrl(`/author/${author.slug}`) }]
                : [{ '@type': 'Organization', name: settings?.siteName || 'Tukoor Tukur' }],
              publisher: {
                '@type': 'NewsMediaOrganization',
                name: settings?.siteName || 'Tukoor Tukur',
                logo: { '@type': 'ImageObject', url: absUrl(logo?.url || '/logo-full.png') },
              },
              ...(yt
                ? {
                    video: {
                      '@type': 'VideoObject',
                      name: a.title,
                      description: a.excerpt,
                      thumbnailUrl: `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`,
                      uploadDate: a.publishedAt,
                      embedUrl: `https://www.youtube.com/embed/${yt}`,
                    },
                  }
                : {}),
            },
            {
              '@context': 'https://schema.org',
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'होम', item: absUrl('/') },
                ...(cat ? [{ '@type': 'ListItem', position: 2, name: cat.name, item: absUrl(`/${cat.slug}`) }] : []),
                { '@type': 'ListItem', position: cat ? 3 : 2, name: a.title, item: url },
              ],
            },
          ]}
        />
      </article>
      <Sidebar />
    </div>
  )
}
