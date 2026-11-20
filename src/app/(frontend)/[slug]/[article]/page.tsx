import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { cache } from 'react'
import { ArticleView } from '@/components/ArticleView'
import { getArticle, memo } from '@/lib/queries'
import { getPayload } from '@/lib/payload'
import { absUrl, articlePath, catOf, mediaOf, ROBOTS_FULL } from '@/lib/utils'
import { alternatesFor, getLang, looksHindi, lp } from '@/lib/i18n'

type Props = { params: Promise<{ slug: string; article: string }> }

const load = cache((slug: string) => getArticle(slug))

/** Does a real English version exist (not just the Hindi fallback)? */
const hasEnglish = (id: number | string) =>
  memo(`en-ok:${id}`, 300, async () => {
    const payload = await getPayload()
    const r = await payload.find({
      collection: 'articles',
      where: { id: { equals: id } },
      locale: 'en',
      fallbackLocale: false as any,
      limit: 1,
      depth: 0,
      select: { title: true },
    })
    const title = (r.docs[0] as any)?.title
    return typeof title === 'string' && title.trim() !== '' && !looksHindi(title)
  }).catch(() => true)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { article } = await params
  const [a, lang] = await Promise.all([load(article), getLang()])
  if (!a) return {}
  const title = a.seo?.metaTitle || a.title
  const description = a.seo?.metaDescription || a.excerpt
  const img = mediaOf(a.seo?.ogImage) || mediaOf(a.heroImage)
  const author = typeof a.author === 'object' ? a.author : null
  // English page whose translation isn't ready yet shows Hindi text → point Google to the
  // Hindi original and keep this copy out of the index (no duplicate content).
  const untranslated = lang === 'en' && looksHindi(a.title)
  return {
    title,
    description,
    // hreflang only when the other language really exists
    alternates: untranslated || (lang === 'hi' && !(await hasEnglish(a.id))) ? { canonical: lp(lang === 'en' ? 'hi' : lang, articlePath(a)) } : alternatesFor(lang, articlePath(a)),
    keywords: (() => {
      const k = [a.seo?.focusKeyword, ...(Array.isArray(a.tags) ? a.tags.map((x: any) => (typeof x === 'object' ? x?.name : null)) : [])].filter(Boolean) as string[]
      return k.length ? k : undefined
    })(),
    robots: a.seo?.noIndex || untranslated ? { index: false, follow: true } : ROBOTS_FULL,
    openGraph: {
      siteName: 'Tukoor Tukur',
      type: 'article',
      title,
      description,
      url: absUrl(articlePath(a, lang)),
      locale: lang === 'en' ? 'en_IN' : 'hi_IN',
      images: img ? [{ url: absUrl(img.url), width: img.width, height: img.height, alt: img.alt }] : undefined,
      publishedTime: a.publishedAt,
      modifiedTime: a.updatedAt,
      section: catOf(a.category)?.name,
      authors: author ? [author.name] : undefined,
    },
    twitter: { card: 'summary_large_image', title, description, images: img ? [absUrl(img.url)] : undefined },
  }
}

/** Story whose URL slug was changed after publishing → its current version (for a 301). */
const findMoved = (oldSlug: string) =>
  memo(`moved:${oldSlug}`, 300, async () => {
    const payload = await getPayload()
    const r = await payload.find({
      collection: 'articles',
      where: { and: [{ _status: { equals: 'published' } }, { previousSlugs: { in: [oldSlug] } }] },
      limit: 1,
      depth: 1,
      select: { slug: true, category: true },
    })
    return (r.docs[0] as any) || null
  }).catch(() => null)

export default async function ArticlePage({ params }: Props) {
  const { slug, article } = await params
  const [a, lang] = await Promise.all([load(article), getLang()])
  if (!a) {
    // old link of a story that got a new URL → keep readers and Google ranking (301)
    const moved = await findMoved(decodeURIComponent(article))
    if (moved) permanentRedirect(articlePath(moved, lang))
    notFound()
  }
  // Category changed or wrong URL → send to the one canonical URL (good for SEO)
  const correct = catOf(a.category)?.slug || 'news'
  if (correct !== slug) permanentRedirect(articlePath(a, lang))
  return <ArticleView a={a} />
}
