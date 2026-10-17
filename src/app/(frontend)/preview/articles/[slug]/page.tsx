import { headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { ArticleView } from '@/components/ArticleView'
import { getPayload } from '@/lib/payload'
import { getArticle } from '@/lib/queries'

export const metadata = { robots: { index: false, follow: false } }

/** Draft preview — only for logged-in team members (button "Preview" in the admin). */
export default async function PreviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload()
  const { user } = await payload.auth({ headers: await headers() })
  if (!user || ((user as any).status ?? 'active') !== 'active') redirect(`/admin/login?redirect=${encodeURIComponent(`/preview/articles/${slug}`)}`)
  const a = await getArticle(slug, true)
  if (!a) notFound()
  return <ArticleView a={a} preview />
}
