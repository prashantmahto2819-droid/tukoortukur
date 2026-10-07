import type { MetadataRoute } from 'next'
import { absUrl } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api/', '/preview/', '/search'] }],
    sitemap: [absUrl('/sitemap.xml'), absUrl('/news-sitemap.xml')],
  }
}
