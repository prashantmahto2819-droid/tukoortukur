/**
 * Story-card fields kept together in one JSON column ("meta") so the news_stories row stays
 * small enough for Cloudflare D1 (max 100 values per query). Code reads/writes them as if they
 * were normal fields: packMeta runs before every create/update, unpackMeta after every read.
 */
import type { PayloadRequest } from 'payload'

export const META_KEYS = [
  'highlights',
  'location',
  'tags',
  'seoTitle',
  'metaDescription',
  'focusKeyword',
  'keywords',
  'slugEn',
  'socialWhatsapp',
  'socialX',
  'unmatched',
  'brief',
  'model',
  'draftedAt',
  'costUsd',
  'breakingAlertedAt',
  'factcheckHit',
  'officialImageCredit',
  'rejectNote',
] as const

const parse = (v: unknown): Record<string, any> => {
  if (!v) return {}
  if (typeof v === 'object') return { ...(v as any) }
  try {
    const j = JSON.parse(String(v))
    return j && typeof j === 'object' ? j : {}
  } catch {
    return {}
  }
}

export async function packMeta(req: PayloadRequest, data: Record<string, any>, id?: number | string) {
  const moved: Record<string, any> = {}
  let any = false
  for (const k of META_KEYS) {
    if (k in data) {
      moved[k] = data[k]
      any = true
    }
  }
  if (!any) return data
  const rest: Record<string, any> = { ...data }
  for (const k of META_KEYS) delete rest[k]
  let current: Record<string, any> = {}
  if (id != null && !('meta' in data)) {
    const doc: any = await req.payload
      .findByID({ collection: 'news-stories' as any, id, depth: 0, overrideAccess: true, select: { meta: true } as any, context: { rawMeta: true } })
      .catch(() => null)
    current = parse(doc?.meta)
  }
  const meta = { ...current, ...parse(data.meta), ...moved }
  for (const k of Object.keys(meta)) if (meta[k] === null || meta[k] === undefined || meta[k] === '') delete meta[k]
  rest.meta = meta
  return rest
}

export function unpackMeta(doc: any) {
  if (!doc || typeof doc !== 'object') return doc
  const m = parse(doc.meta)
  for (const k of META_KEYS) if (doc[k] === undefined && m[k] !== undefined) doc[k] = m[k]
  return doc
}
