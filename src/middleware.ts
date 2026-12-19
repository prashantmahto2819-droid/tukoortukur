import { NextResponse, type NextRequest } from 'next/server'

/**
 * Language routing.
 *  /en/...  → English (rewritten internally to the same page, with header x-lang=en)
 *  /...     → Hindi (default)
 * The header is always overwritten, so visitors cannot spoof it.
 */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl
  const isEn = pathname === '/en' || pathname.startsWith('/en/')
  const path = isEn ? pathname.slice(3) || '/' : pathname

  const headers = new Headers(req.headers)
  headers.set('x-lang', isEn ? 'en' : 'hi')
  headers.set('x-path', path)

  const res = isEn
    ? NextResponse.rewrite(Object.assign(req.nextUrl.clone(), { pathname: path }), { request: { headers } })
    : NextResponse.next({ request: { headers } })
  // Security headers for every site page
  res.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  res.headers.set('X-Content-Type-Options', 'nosniff')
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.headers.set('X-Frame-Options', 'SAMEORIGIN')
  res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), interest-cohort=()')
  return res
}

export const config = {
  // Skip admin, API, Next internals and plain files (images, icons, xml, txt…)
  matcher: ['/((?!admin|api|appdata|_next|.*\\.[a-zA-Z0-9]+$).*)'],
}
