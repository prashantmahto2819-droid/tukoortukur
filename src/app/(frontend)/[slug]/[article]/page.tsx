import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { cache } from 'react'
import { ArticleView } from '@/components/ArticleView'
import { getArticle } from '@/lib/queries'
import { absUrl, articlePath, catOf, mediaOf } from '@/lib/utils'

type Props = { params: Promise<{ slug: string; article: string }> }

const load = cache((slug: string) => getArticle(slug))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { article } = await params
  const a = await load(article)
  if (!a) return {}
  const title = a.seo?.metaTitle || a.title
  const description = a.seo?.metaDescription || a.excerpt
  const img = mediaOf(a.seo?.ogImage) || mediaOf(a.heroImage)
  const author = typeof a.author === 'object' ? a.author : null
  return {
    title,
    description,
    alternates: { canonical: articlePath(a) },
    keywords: a.seo?.focusKeyword ? [a.seo.focusKeyword] : undefined,
    robots: a.seo?.noIndex ? { index: false, follow: true } : undefined,
    openGraph: {
      type: 'article',
      title,
      description,
      url: absUrl(articlePath(a)),
      images: img ? [{ url: absUrl(img.url), width: img.width, height: img.height, alt: img.alt }] : undefined,
      publishedTime: a.publishedAt,
      modifiedTime: a.updatedAt,
      section: catOf(a.category)?.nameEn,
      authors: author ? [author.name] : undefined,
    },
    twitter: { card: 'summary_large_image', title, description },
  }
}

export default async function ArticlePage({ params }: Props) {
  const { slug, article } = await params
  const a = await load(article)
  if (!a) notFound()
  // Category changed or wrong URL → send to the one canonical URL (good for SEO)
  const correct = catOf(a.category)?.slug
  if (correct && correct !== slug) permanentRedirect(articlePath(a))
  return <ArticleView a={a} />
}
