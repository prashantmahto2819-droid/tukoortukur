import { getCloudflareContext } from '@opennextjs/cloudflare'
import type { CollectionBeforeOperationHook } from 'payload'

/** Longest side after compression. 2000px keeps 2× retina ad banners (e.g. 1940×500) exact and is plenty for Google Discover (1200px+). */
const MAX_SIDE = 2000
const QUALITY = 80
const COMPRESSIBLE = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/heic', 'image/heif', 'image/bmp', 'image/tiff']

/**
 * Every uploaded photo is resized (max 2000px) and re-encoded as WebP with the Cloudflare
 * Images binding before it is stored in R2. Typical phone photo: 4–6 MB → 150–300 KB.
 * GIFs (animation) and videos are stored as they are. If compression is unavailable,
 * the original is kept, so an upload never fails because of this step.
 */
export const compressImage: CollectionBeforeOperationHook = async ({ args, operation, req }) => {
  if (operation !== 'create' && operation !== 'update') return args
  const file: any = req.file
  if (!file?.data || !COMPRESSIBLE.includes(file.mimetype)) return args

  try {
    const { env } = await getCloudflareContext({ async: true })
    const images = (env as any).IMAGES
    if (!images) return args

    const bytes: Uint8Array = file.data
    const stream = () => new Blob([bytes]).stream()
    const info = await images.info(stream())
    const w = Number(info?.width) || 0
    const h = Number(info?.height) || 0
    const longest = Math.max(w, h)

    let handle = images.input(stream())
    if (longest > MAX_SIDE) {
      handle = handle.transform(w >= h ? { width: MAX_SIDE } : { height: MAX_SIDE })
    }
    const out = await (await handle.output({ format: 'image/webp', quality: QUALITY })).response()
    const buf = new Uint8Array(await out.arrayBuffer())

    // Keep the original if WebP would not be smaller (already-optimised small images).
    if (!buf.length || (buf.length >= bytes.length && longest <= MAX_SIDE)) return args

    const base = String(file.name || 'image').replace(/\.[^.]+$/, '')
    req.file = {
      ...file,
      data: Buffer.from(buf),
      mimetype: 'image/webp',
      name: `${base}.webp`,
      size: buf.length,
      tempFilePath: undefined,
    }
    // remember the saving for the admin
    if (args?.data && typeof args.data === 'object') {
      ;(args.data as any).originalSize = bytes.length
    }
    req.payload.logger.info(`image compressed: ${file.name} ${Math.round(bytes.length / 1024)}KB → ${Math.round(buf.length / 1024)}KB`)
  } catch (err) {
    req.payload.logger.warn({ err, msg: 'image compression skipped' })
  }
  return args
}
