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

  if (isEn) {
    const url = req.nextUrl.clone()
    url.pathname = path
    return NextResponse.rewrite(url, { request: { headers } })
  }
  return NextResponse.next({ request: { headers } })
}

export const config = {
  // Skip admin, API, Next internals and plain files (images, icons, xml, txt…)
  matcher: ['/((?!admin|api|_next|.*\\.[a-zA-Z0-9]+$).*)'],
}
