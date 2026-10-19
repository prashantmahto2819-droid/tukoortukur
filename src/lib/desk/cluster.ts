/**
 * Grouping headlines about the same event. With Workers AI, titles become multilingual vectors
 * (bge-m3: a Hindi and an English headline about one event land close together). Without AI,
 * shared words decide. Vectors are stored compactly (int8, base64 ≈ 1.4 KB each).
 */
const STOP = new Set(
  (
    'का की के में है हैं और से को पर ने भी एक यह वह था थी थे हुआ हुई हुए लिए तक जो कि अब बाद साथ बीच नहीं कर करने किया गया गई गए रहे रहा रही होगा होगी ' +
    'the a an of in on to for and is are was were with by at from as after over new says said will be has have its it this that his her their into about'
  ).split(/\s+/),
)

export const tokens = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d)))
      .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 1 && !STOP.has(w)),
  )

export function jaccard(a: Set<string>, b: Set<string>) {
  if (!a.size || !b.size) return 0
  let inter = 0
  for (const w of a) if (b.has(w)) inter++
  return inter / (a.size + b.size - inter)
}

export function packVec(v: number[]): string {
  let norm = 0
  for (const x of v) norm += x * x
  norm = Math.sqrt(norm) || 1
  const bytes = new Uint8Array(v.length)
  for (let i = 0; i < v.length; i++) bytes[i] = (Math.max(-127, Math.min(127, Math.round((v[i] / norm) * 127))) + 256) % 256
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}

export function unpackVec(s?: string | null): Int8Array | null {
  if (!s) return null
  try {
    const bin = atob(s)
    const out = new Int8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = (bin.charCodeAt(i) << 24) >> 24
    return out
  } catch {
    return null
  }
}

export function cosine(a: Int8Array, b: Int8Array) {
  if (a.length !== b.length || !a.length) return 0
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0
}

const EMBED_MODEL = '@cf/baai/bge-m3'

/** Vectors for many titles in one call. Returns nulls when Workers AI is not available. */
export async function embedTitles(ai: any, titles: string[]): Promise<(string | null)[]> {
  if (!ai || !titles.length) return titles.map(() => null)
  try {
    const res: any = await ai.run(EMBED_MODEL, { text: titles.map((t) => t.slice(0, 300)) })
    const rows: any[] = Array.isArray(res?.data) ? res.data : Array.isArray(res?.response) ? res.response : []
    return titles.map((_, i) => {
      const r = rows[i]
      const v = Array.isArray(r) ? r : Array.isArray(r?.embedding) ? r.embedding : null
      return v && v.length ? packVec(v) : null
    })
  } catch (err) {
    console.error('EMBED_FAILED', String((err as any)?.message || err))
    return titles.map(() => null)
  }
}

export type Comparable = { title: string; vec?: string | null; _tok?: Set<string>; _vec?: Int8Array | null }

/** Similarity 0..1 and whether it passes the matching threshold. */
export function similar(a: Comparable, b: Comparable, th: { cosine: number; words: number }) {
  a._vec ??= unpackVec(a.vec)
  b._vec ??= unpackVec(b.vec)
  if (a._vec && b._vec && a._vec.length === b._vec.length) {
    const c = cosine(a._vec, b._vec)
    return { score: c, match: c >= th.cosine }
  }
  a._tok ??= tokens(a.title)
  b._tok ??= tokens(b.title)
  const j = jaccard(a._tok, b._tok)
  return { score: j, match: j >= th.words }
}
