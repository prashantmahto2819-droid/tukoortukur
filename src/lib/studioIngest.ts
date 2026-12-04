/**
 * AI Studio → newsroom: POST /api/articles/from-studio
 *
 * The office AI Studio (iocp) sends a finished write-up here. It is saved as a DRAFT article only —
 * never published — so an editor still checks facts, adds the photo and category, and publishes.
 *
 * Auth: header `Authorization: Bearer <STUDIO_INGEST_KEY>` (a Cloudflare secret, 24+ characters).
 * With no key set the endpoint answers 503, so it stays closed until the owner turns it on.
 *
 * Body (JSON): { title, body, excerpt?, category? (slug), sourceName?, sourceUrl?, authorEmail? }
 * Answer: { ok, id, editUrl }
 */
import type { Endpoint } from 'payload'
import { slugify } from '../fields/slug'
import { mdBlocks, textToLexical } from './lexical'

const json = (data: unknown, status = 200) => Response.json(data, { status })
const cut = (s: unknown, n: number) => (typeof s === 'string' ? s.trim().slice(0, n) : '')

/** Compare two secrets through their SHA-256 digests, so the time taken says nothing about the key. */
async function sameSecret(a: string, b: string) {
  const enc = new TextEncoder()
  const [x, y] = await Promise.all([crypto.subtle.digest('SHA-256', enc.encode(a)), crypto.subtle.digest('SHA-256', enc.encode(b))])
  const p = new Uint8Array(x)
  const q = new Uint8Array(y)
  let diff = 0
  for (let i = 0; i < p.length; i++) diff |= p[i] ^ q[i]
  return diff === 0
}

export const studioEndpoint: Endpoint = {
  path: '/from-studio',
  method: 'post',
  handler: async (req) => {
    const key = process.env.STUDIO_INGEST_KEY || ''
    if (key.length < 24) return json({ ok: false, message: 'AI Studio se khabar lena band hai (STUDIO_INGEST_KEY set nahi).' }, 503)
    const given = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
    if (!given || !(await sameSecret(given, key))) return json({ ok: false, message: 'Key galat hai.' }, 401)

    let b: any
    try {
      b = await (req as any).json()
    } catch {
      return json({ ok: false, message: 'JSON galat hai.' }, 400)
    }
    const title = cut(b?.title, 160)
    const body = cut(b?.body, 40000)
    if (title.length < 5 || body.length < 40) return json({ ok: false, message: 'Title aur khabar ka text chahiye.' }, 400)

    try {
      // Category by slug, when the sender names one that exists. Otherwise the editor picks it.
      let category: number | string | undefined
      const catSlug = slugify(cut(b?.category, 60))
      if (catSlug) {
        const c = await req.payload.find({ collection: 'categories', where: { slug: { equals: catSlug } }, limit: 1, depth: 0, overrideAccess: true })
        category = c.docs[0]?.id
      }
      // Author by staff email, when given and known. Otherwise left empty for the editor.
      let author: number | string | undefined
      const email = cut(b?.authorEmail, 120).toLowerCase()
      if (email) {
        const u = await req.payload.find({ collection: 'users', where: { email: { equals: email } }, limit: 1, depth: 0, overrideAccess: true })
        author = u.docs[0]?.id
      }
      const sourceUrl = /^https?:\/\//i.test(cut(b?.sourceUrl, 500)) ? cut(b?.sourceUrl, 500) : undefined
      const paras = body.split(/\n{2,}/).map((p: string) => p.trim()).filter(Boolean)

      const art: any = await req.payload.create({
        collection: 'articles',
        draft: true,
        locale: 'hi',
        overrideAccess: true,
        data: {
          title: `[AI Studio: jaanch karke publish karein] ${title}`.slice(0, 200),
          slug: `studio-${Date.now().toString(36)}`,
          ...(category ? { category } : {}),
          ...(author ? { author } : {}),
          articleType: 'news',
          content: textToLexical(mdBlocks(paras)),
          ...(cut(b?.excerpt, 300) ? { excerpt: cut(b?.excerpt, 300) } : {}),
          ...(cut(b?.sourceName, 80) ? { sourceName: cut(b?.sourceName, 80) } : {}),
          ...(sourceUrl ? { sourceUrl } : {}),
          aiAssisted: true,
          _status: 'draft',
        } as any,
      })
      const site = (process.env.SITE_URL || '').replace(/\/$/, '')
      return json({ ok: true, id: art.id, editUrl: `${site}/admin/collections/articles/${art.id}` })
    } catch (err) {
      req.payload.logger.error({ err, msg: 'studio ingest failed' })
      return json({ ok: false, message: 'Draft nahi ban paya. Server log dekhein.' }, 500)
    }
  },
}
