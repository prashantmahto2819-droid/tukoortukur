import Link from 'next/link'
import { AdSlot } from './AdSlot'
import { Card, SectionHead } from './Cards'
import { JsonLd } from './JsonLd'
import { verdictOf } from '@/lib/fact'
import { RichText } from './RichText'
import { Sidebar } from './Sidebar'
import { ShareBar } from './client/ShareBar'
import { ReadingTools } from './client/ReadingTools'
import { ListenButton } from './client/ListenButton'
import { Comments } from './client/Comments'
import { SaveButton } from './client/SaveButton'
import { Gallery } from './client/Gallery'
import { ViewTracker } from './client/ViewTracker'
import { SliderSlot } from './SliderSlot'
import { getAllCategories, getRelated, getSettings, listArticles } from '@/lib/queries'
import { formatDate, getLang, lp, t } from '@/lib/i18n'
import { absUrl, articlePath, catOf, imgSrc, imgSrcSet, mediaOf, youtubeId } from '@/lib/utils'

/** Splits the article body after the 3rd paragraph so an in-article ad sits inside the text. */
const splitContent = (content: any) => {
  const kids = content?.root?.children
  if (!Array.isArray(kids) || kids.length < 6) return [content, null]
  const cut = 3
  const part = (children: any[]) => ({ ...content, root: { ...content.root, children } })
  return [part(kids.slice(0, cut)), part(kids.slice(cut))]
}

export async function ArticleView({ a, preview = false }: { a: any; preview?: boolean }) {
  const catId = typeof a.category === 'object' ? a.category?.id : a.category
  const [settings, related, cats, lang, older] = await Promise.all([
    getSettings(),
    getRelated(a),
    getAllCategories(),
    getLang(),
    // "Next story": the previous (older) story in the same category, else the latest overall
    a.publishedAt && catId
      ? listArticles({ where: { and: [{ category: { equals: catId } }, { publishedAt: { less_than: a.publishedAt } }] }, limit: 1 })
      : Promise.resolve({ docs: [] as any[] }),
  ])
  const next = older.docs[0] || related[0] || null
  const cat = catOf(a.category)
  const parentId = cat ? (typeof (cat as any).parent === 'object' ? (cat as any).parent?.id : (cat as any).parent) : null
  const parent = parentId ? cats.find((c) => c.id === parentId) : null
  const hero = mediaOf(a.heroImage)
  const author = a.author && typeof a.author === 'object' ? a.author : null
  const authorPhoto = mediaOf(author?.photo)
  const yt = youtubeId(a.videoUrl)
  const url = absUrl(articlePath(a, lang))
  const [part1, part2] = splitContent(a.content)
  const updated =
    a.updatedAt && a.publishedAt && new Date(a.updatedAt).getTime() - new Date(a.publishedAt).getTime() > 10 * 60 * 1000
  const logo = mediaOf(settings?.logo)
  const siteName = settings?.siteName || 'Tukoor Tukur'
  const fact = verdictOf(a)
  // two related stories inside the text (the rest stay in the list below the story)
  const also = related.filter((r: any) => r?.title && r?.slug && r.id !== next?.id).slice(0, 2)

  return (
    <div className="wrap grid-main">
      <article className="article">
        {preview && <p className="note" style={{ fontWeight: 700 }}>{t(lang, 'preview')}</p>}
        <nav className="crumbs" aria-label="breadcrumb">
          <Link href={lp(lang, '/')}>{t(lang, 'home')}</Link>
          <span aria-hidden="true">›</span>
          {parent && (
            <>
              <Link href={lp(lang, `/${parent.slug}`)}>{parent.name}</Link>
              <span aria-hidden="true">›</span>
            </>
          )}
          {cat && <Link href={lp(lang, `/${cat.slug}`)}>{cat.name}</Link>}
        </nav>

        {(a.location || a.isSponsored) && (
          <p style={{ margin: '0 0 10px', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {a.location && <span className="loc">📍 {a.location}</span>}
            {a.isSponsored && (
              <span className="sponsored">
                {t(lang, 'sponsored')}
                {a.sponsorName && ` · ${t(lang, 'sponsoredBy')}: ${a.sponsorName}`}
              </span>
            )}
          </p>
        )}
        {a.articleType && a.articleType !== 'news' && (
          <p className="kind-badge">
            🖋️ {t(lang, a.articleType === 'column' ? 'column' : 'opinion')}
            {a.column && typeof a.column === 'object' && (
              <>
                {' · '}
                <Link href={lp(lang, `/columns/${a.column.slug}`)}>{a.column.name}</Link>
              </>
            )}
          </p>
        )}
        <h1>{a.title}</h1>
        {fact && (
          <aside className={`fact-box ${fact.cls}`}>
            <p className="fact-claim">
              <small>{lang === 'hi' ? 'दावा' : 'Claim'}</small>
              {a.factClaim}
            </p>
            <p className="fact-verdict">
              <small>{lang === 'hi' ? 'हमारी जाँच' : 'Our finding'}</small>
              <b>
                {fact.icon} {lang === 'hi' ? fact.hi : fact.en}
              </b>
            </p>
          </aside>
        )}
        <ReadingTools labels={{ smaller: t(lang, 'smaller'), bigger: t(lang, 'bigger') }} />
        <ListenButton
          lang={lang}
          labels={{
            listen: t(lang, 'listen'),
            pause: t(lang, 'listenPause'),
            resume: t(lang, 'listenResume'),
            stop: t(lang, 'listenStop'),
            speed: t(lang, 'listenSpeed'),
            noVoice: t(lang, 'listenNoVoice'),
          }}
        />
        {typeof a.id === 'number' && (
          <SaveButton
            item={{ id: a.id, title: a.title, href: articlePath(a, lang), img: imgSrc(a.heroImage, 320) || undefined }}
            labels={{ save: t(lang, 'saveStory'), saved: t(lang, 'savedStory'), list: t(lang, 'savedList') }}
            listHref={lp(lang, '/saved')}
          />
        )}
        {a.excerpt && <p className="dek">{a.excerpt}</p>}

        <div className="byline">
          {authorPhoto && <img src={imgSrc(author.photo, 160) || authorPhoto.url} alt="" width={44} height={44} />}
          <div>
            {author ? (
              <Link href={lp(lang, `/author/${author.slug}`)} className="who">
                {author.name}
              </Link>
            ) : (
              <span className="who">
                {siteName} {t(lang, 'desk')}
              </span>
            )}
            <div className="meta">
              <time dateTime={a.publishedAt}>{formatDate(a.publishedAt, lang)}</time>
              {updated && (
                <span>
                  {t(lang, 'updated')}: {formatDate(a.updatedAt, lang)}
                </span>
              )}
              {a.readingTime && (
                <span>
                  {a.readingTime} {t(lang, 'minRead')}
                </span>
              )}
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
                {(a.heroImage as any)?.aiGenerated && <span className="ai-badge">{t(lang, 'aiImage')}</span>}
                <img
                  src={imgSrc(a.heroImage, 1200) || hero.url}
                  srcSet={imgSrcSet(a.heroImage, [480, 800, 1200])}
                  sizes="(min-width: 1000px) 820px, 100vw"
                  alt={hero.alt}
                  width={hero.width}
                  height={hero.height}
                  fetchPriority="high"
                />
              </div>
            )
          )}
          {hero && !yt && (hero.alt || hero.credit || (a.heroImage as any)?.aiGenerated) && (
            <figcaption>
              {(a.heroImage as any)?.caption || hero.alt}
              {(a.heroImage as any)?.aiGenerated
                ? ` (${t(lang, 'aiImageNote')})`
                : hero.credit && ` (${t(lang, 'photo')}: ${hero.credit})`}
            </figcaption>
          )}
        </figure>

        {a.correction && (
          <p className="correction">
            <strong>
              {t(lang, 'correction')}
              {a.correctedAt && ` (${formatDate(a.correctedAt, lang)})`}:
            </strong>{' '}
            {a.correction}
          </p>
        )}
        {a.autoTranslated && <p className="note">🌐 {t(lang, 'autoTranslated')}</p>}

        {Array.isArray(a.highlights) && a.highlights.length > 0 && (
          <div className="highlights">
            <h2>⚡ {lang === 'hi' ? 'मुख्य बातें' : 'Key points'}</h2>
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
            <AdSlot pos="inArticle" categoryId={(cat as any)?.id} />
            {also.length > 0 && (
              <aside className="also-read">
                <b>{lang === 'hi' ? 'यह भी पढ़ें' : 'Also read'}</b>
                <ul>
                  {also.map((r: any) => (
                    <li key={r.id}>
                      <Link href={articlePath(r, lang)}>{r.title}</Link>
                    </li>
                  ))}
                </ul>
              </aside>
            )}
            <RichText data={part2} />
          </>
        )}

        {(() => {
          const photos = (a.gallery || [])
            .map((g: any) => {
              const m = mediaOf(g?.image)
              const src = imgSrc(g?.image, 1200) || m?.url
              return src ? { src, srcSet: imgSrcSet(g?.image) || undefined, alt: g?.caption || m?.alt || a.title, caption: g?.caption || undefined } : null
            })
            .filter(Boolean)
          return photos.length ? <Gallery photos={photos} title={t(lang, 'galleryTitle')} /> : null
        })()}

        {(a.sourceName || a.sourceUrl) && (
          <p className="source">
            {t(lang, 'source')}:{' '}
            {a.sourceUrl ? (
              <a href={a.sourceUrl} target="_blank" rel="noopener nofollow">
                {a.sourceName || a.sourceUrl}
              </a>
            ) : (
              a.sourceName
            )}
          </p>
        )}
        {a.aiAssisted && !settings?.hideAiNote && <p className="note ai-note">🤖 {t(lang, 'aiAssisted')}</p>}

        {a.articleType && a.articleType !== 'news' && (
          <aside className="writer-box">
            {authorPhoto && <img src={imgSrc(author.photo, 160) || authorPhoto.url} alt="" width={72} height={72} loading="lazy" />}
            <div>
              {author && (
                <Link href={lp(lang, `/author/${author.slug}`)} className="who">
                  {author.name}
                </Link>
              )}
              {author?.designation && <small>{author.designation}</small>}
              {author?.bio && <p>{author.bio}</p>}
              <p className="note">{t(lang, 'opinionNote')}</p>
            </div>
          </aside>
        )}

        {Array.isArray(a.tags) && a.tags.length > 0 && (
          <div className="tag-list">
            {a.tags
              .filter((x: any) => typeof x === 'object')
              .map((x: any) => (
                <Link key={x.id} href={lp(lang, `/tag/${x.slug}`)}>
                  #{x.name}
                </Link>
              ))}
          </div>
        )}

        <ShareBar
          url={url}
          title={a.title}
          labels={{ share: t(lang, 'share'), copyLink: t(lang, 'copyLink'), copied: t(lang, 'copied') }}
        />

        {!a.sensitiveCase && typeof a.id === 'number' && (
          <Comments
            articleId={a.id}
            lang={lang}
            labels={{
              title: t(lang, 'cTitle'),
              none: t(lang, 'cNone'),
              name: t(lang, 'cName'),
              text: t(lang, 'cText'),
              send: t(lang, 'cSend'),
              sending: t(lang, 'cSending'),
              thanks: t(lang, 'cThanks'),
              rules: t(lang, 'cRules'),
              short: t(lang, 'cShort'),
              link: t(lang, 'cLink'),
              slow: t(lang, 'cSlow'),
              error: t(lang, 'cError'),
              reply: t(lang, 'cReply'),
            }}
          />
        )}
        {(
          <aside className="follow-strip">
            <div>
              <strong>{t(lang, 'followTitle')}</strong>
              <span>{t(lang, 'followText')}</span>
            </div>
            <div className="links">
              {settings?.whatsappChannel && (
                <a className="btn btn-wa btn-sm" href={settings.whatsappChannel} target="_blank" rel="noopener noreferrer">
                  {t(lang, 'whatsapp')}
                </a>
              )}
              {settings?.youtube && (
                <a className="btn btn-red btn-sm" href={settings.youtube} target="_blank" rel="noopener noreferrer">
                  YouTube
                </a>
              )}
              {settings?.instagram && (
                <a className="btn btn-ghost btn-sm" href={settings.instagram} target="_blank" rel="noopener noreferrer">
                  Instagram
                </a>
              )}
              {settings?.googleNews && (
                <a className="btn btn-ghost btn-sm" href={settings.googleNews} target="_blank" rel="noopener noreferrer">
                  {t(lang, 'googleNews')}
                </a>
              )}
              <Link className="btn btn-sm" href={lp(lang, '/subscribe')}>
                📩 {t(lang, 'subscribe')}
              </Link>
            </div>
          </aside>
        )}
        <AdSlot pos="inArticle2" categoryId={(cat as any)?.id} />
        <SliderSlot place="article-bottom" categoryId={(cat as any)?.id} />

        {next && (
          <Link href={articlePath(next, lang)} className="next-story">
            <span className="lbl">{t(lang, 'nextStory')} →</span>
            <span className="row">
              {mediaOf(next.heroImage) && <img src={imgSrc(next.heroImage, 320)} alt="" width={160} height={90} loading="lazy" />}
              <strong>{next.title}</strong>
            </span>
          </Link>
        )}

        {related.length > 0 && (
          <section>
            <SectionHead title={t(lang, 'alsoRead')} color={cat?.color} />
            <div className="cards">
              {related.filter((r: any) => r.id !== next?.id).map((r: any) => (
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
              headline: String(a.title).slice(0, 110),
              description: a.seo?.metaDescription || a.excerpt,
              image: hero ? [absUrl(hero.url)] : undefined,
              datePublished: a.publishedAt,
              dateModified: a.updatedAt || a.publishedAt,
              inLanguage: lang === 'en' ? 'en-IN' : 'hi-IN',
              articleSection: cat?.name,
              keywords:
                [a.seo?.focusKeyword, ...(Array.isArray(a.tags) ? a.tags.map((x: any) => x?.name) : [])].filter(Boolean).join(', ') || undefined,
              ...(a.sourceUrl ? { isBasedOn: a.sourceUrl } : {}),
              author: author
                ? [{ '@type': 'Person', name: author.name, url: absUrl(lp(lang, `/author/${author.slug}`)) }]
                : [{ '@type': 'Organization', name: siteName }],
              publisher: {
                '@type': 'NewsMediaOrganization',
                name: siteName,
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
            ...(fact
              ? [
                  {
                    '@context': 'https://schema.org',
                    '@type': 'ClaimReview',
                    url,
                    datePublished: a.publishedAt,
                    claimReviewed: a.factClaim,
                    author: { '@type': 'NewsMediaOrganization', name: siteName, url: absUrl('/') },
                    reviewRating: {
                      '@type': 'Rating',
                      alternateName: lang === 'hi' ? fact.hi : fact.en,
                      ...(fact.rating ? { ratingValue: fact.rating, bestRating: 5, worstRating: 1 } : {}),
                    },
                  },
                ]
              : []),
            {
              '@context': 'https://schema.org',
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: t(lang, 'home'), item: absUrl(lp(lang, '/')) },
                ...(cat ? [{ '@type': 'ListItem', position: 2, name: cat.name, item: absUrl(lp(lang, `/${cat.slug}`)) }] : []),
                { '@type': 'ListItem', position: cat ? 3 : 2, name: a.title, item: url },
              ],
            },
          ]}
        />
      </article>
      <Sidebar categoryId={(cat as any)?.id} />
    </div>
  )
}
