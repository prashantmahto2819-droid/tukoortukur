import { getCloudflareContext } from '@opennextjs/cloudflare'

/**
 * Resized images for fast pages: /img/480/photo.webp → a 480px-wide WebP of the uploaded photo.
 * Made once with the Cloudflare Images binding and then served from Cloudflare's cache.
 * Any problem → redirect to the original file, so an image is never broken.
 */
const WIDTHS = [160, 320, 480, 640, 800, 1200, 1600]
const ONE_YEAR = 'public, max-age=31536000, immutable'

export async function GET(req: Request, { params }: { params: Promise<{ w: string; file: string }> }) {
  const { w, file } = await params
  const filename = decodeURIComponent(file)
  const original = `/api/media/file/${encodeURIComponent(filename)}`
  const width = WIDTHS.find((x) => x >= Number(w)) ?? 1600

  if (!/^[^/\\]+\.(webp|jpe?g|png|avif|gif)$/i.test(filename)) {
    return new Response('Not found', { status: 404 })
  }

  try {
    const { env, ctx } = await getCloudflareContext({ async: true })
    const cache = (globalThis as any).caches?.default as Cache | undefined
    const cacheKey = new Request(new URL(`/img/${width}/${encodeURIComponent(filename)}`, req.url).toString())
    const hit = await cache?.match(cacheKey)
    if (hit && hit.ok && /^image\//.test(hit.headers.get('content-type') || '')) return hit
    if (hit && cache) ctx.waitUntil(cache.delete(cacheKey)) // a bad copy from an earlier failure

    const obj = await (env as any).R2?.get(filename)
    if (!obj) return Response.redirect(new URL(original, req.url), 302)

    // GIFs keep their animation: serve the original
    if (/\.gif$/i.test(filename) || !(env as any).IMAGES) {
      return new Response(obj.body, { headers: { 'Content-Type': obj.httpMetadata?.contentType || 'image/*', 'Cache-Control': ONE_YEAR } })
    }

    try {
      const out = await (env as any).IMAGES.input(obj.body)
        .transform({ width, fit: 'scale-down' })
        .output({ format: 'image/webp', quality: 78 })
      const res = out.response({ headers: { 'Cache-Control': ONE_YEAR } }) as Response
      // only keep real images (an over-quota / failed resize must not be cached or shown)
      if (res.ok && /^image\//.test(res.headers.get('content-type') || '')) {
        if (cache) ctx.waitUntil(cache.put(cacheKey, res.clone()))
        return res
      }
    } catch {
      // fall through to the original file
    }
    // resizing unavailable (e.g. Images quota): send the original photo itself, no redirect
    const again = await (env as any).R2.get(filename)
    if (again) {
      return new Response(again.body, {
        headers: { 'Content-Type': again.httpMetadata?.contentType || 'image/*', 'Cache-Control': 'public, max-age=3600' },
      })
    }
    return Response.redirect(new URL(original, req.url), 302)
  } catch {
    return Response.redirect(new URL(original, req.url), 302)
  }
}
