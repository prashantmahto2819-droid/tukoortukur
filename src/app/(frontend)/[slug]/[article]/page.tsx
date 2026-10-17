import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { cache } from 'react'
import { ArticleView } from '@/components/ArticleView'
import { getArticle } from '@/lib/queries'
import { absUrl, articlePath, catOf, mediaOf } from '@/lib/utils'
import { alternatesFor, getLang, looksHindi, lp } from '@/lib/i18n'

type Props = { params: Promise<{ slug: string; article: string }> }

const load = cache((slug: string) => getArticle(slug))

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
    alternates: untranslated ? { canonical: lp('hi', articlePath(a)) } : alternatesFor(lang, articlePath(a)),
    keywords: a.seo?.focusKeyword ? [a.seo.focusKeyword] : undefined,
    robots: a.seo?.noIndex || untranslated ? { index: false, follow: true } : undefined,
    openGraph: {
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
    twitter: { card: 'summary_large_image', title, description },
  }
}

export default async function ArticlePage({ params }: Props) {
  const { slug, article } = await params
  const [a, lang] = await Promise.all([load(article), getLang()])
  if (!a) notFound()
  // Category changed or wrong URL → send to the one canonical URL (good for SEO)
  const correct = catOf(a.category)?.slug || 'news'
  if (correct !== slug) permanentRedirect(articlePath(a, lang))
  return <ArticleView a={a} />
}
