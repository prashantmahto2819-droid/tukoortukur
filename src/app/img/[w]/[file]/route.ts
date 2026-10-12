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
    if (hit) return hit

    const obj = await (env as any).R2?.get(filename)
    if (!obj) return Response.redirect(new URL(original, req.url), 302)

    // GIFs keep their animation: serve the original
    if (/\.gif$/i.test(filename) || !(env as any).IMAGES) {
      return new Response(obj.body, { headers: { 'Content-Type': obj.httpMetadata?.contentType || 'image/*', 'Cache-Control': ONE_YEAR } })
    }

    const out = await (env as any).IMAGES.input(obj.body)
      .transform({ width, fit: 'scale-down' })
      .output({ format: 'image/webp', quality: 78 })
    const res = out.response({ headers: { 'Cache-Control': ONE_YEAR } }) as Response
    if (cache) ctx.waitUntil(cache.put(cacheKey, res.clone()))
    return res
  } catch {
    return Response.redirect(new URL(original, req.url), 302)
  }
}
