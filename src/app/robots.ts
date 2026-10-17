import type { MetadataRoute } from 'next'
import { absUrl } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: ['/', '/api/media/file/'], disallow: ['/admin', '/api/', '/preview/', '/search', '/en/search', '/en/preview/', '/slider-preview/', '/unsubscribe'] }],
    sitemap: [absUrl('/sitemap.xml'), absUrl('/news-sitemap.xml')],
  }
}
