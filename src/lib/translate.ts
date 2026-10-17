/**
 * Hindi ⇄ English auto-translation with Cloudflare Workers AI (binding `AI` in wrangler.jsonc).
 * A large LLM translates a whole batch of strings at once (better news-style Hindi), and the
 * dedicated m2m100 translation model is the fallback if the LLM reply cannot be parsed.
 */
import { getCloudflareContext } from '@opennextjs/cloudflare'
import type { CollectionAfterChangeHook } from 'payload'

export type Lang = 'hi' | 'en'
export const other = (l: Lang): Lang => (l === 'hi' ? 'en' : 'hi')
const NAME: Record<Lang, string> = { hi: 'Hindi', en: 'English' }

const LLM = '@cf/meta/llama-3.3-70b-instruct-fp8-fast'
const MT = '@cf/meta/m2m100-1.2b'

const getAI = async (): Promise<any | null> => {
  try {
    const { env } = await getCloudflareContext({ async: true })
    return (env as any).AI || null
  } catch {
    return null
  }
}

const parseArray = (text: string, n: number): string[] | null => {
  const start = text.indexOf('[')
  const end = text.lastIndexOf(']')
  if (start < 0 || end <= start) return null
  try {
    const arr = JSON.parse(text.slice(start, end + 1))
    if (Array.isArray(arr) && arr.length === n && arr.every((s) => typeof s === 'string')) return arr
  } catch {
    /* fall through */
  }
  return null
}

const llmBatch = async (ai: any, texts: string[], from: Lang, to: Lang): Promise<string[] | null> => {
  const res = await ai.run(LLM, {
    messages: [
      {
        role: 'system',
        content:
          `You are a professional ${NAME[to]} news translator for an Indian news website. ` +
          `Translate every string in the user's JSON array from ${NAME[from]} to natural, fluent ${NAME[to]} news language. ` +
          `Keep names, numbers, places and facts exactly. ${to === 'hi' ? 'Use Devanagari script. ' : ''}` +
          `Reply with ONLY a JSON array of the same length and order, no notes.`,
      },
      { role: 'user', content: JSON.stringify(texts) },
    ],
    max_tokens: 4096,
    temperature: 0.2,
  })
  const out = typeof res?.response === 'string' ? res.response : JSON.stringify(res?.response ?? '')
  return parseArray(out, texts.length)
}

const mtOne = async (ai: any, text: string, from: Lang, to: Lang) => {
  const res = await ai.run(MT, { text, source_lang: from, target_lang: to })
  return (res?.translated_text as string) || text
}

/** Translate many strings; blanks are kept as-is. Never throws — returns originals on failure. */
export async function translateMany(texts: string[], from: Lang, to: Lang): Promise<string[]> {
  const ai = await getAI()
  if (!ai) return texts
  const out = [...texts]
  const idx = texts.map((t, i) => (t && t.trim() ? i : -1)).filter((i) => i >= 0)

  // chunk by size so one LLM call stays well inside its token limits
  const chunks: number[][] = []
  let cur: number[] = []
  let size = 0
  for (const i of idx) {
    const len = texts[i].length
    if (cur.length && (size + len > 2500 || cur.length >= 30)) {
      chunks.push(cur)
      cur = []
      size = 0
    }
    cur.push(i)
    size += len
  }
  if (cur.length) chunks.push(cur)

  for (const chunk of chunks) {
    const batch = chunk.map((i) => texts[i])
    let result: string[] | null = null
    try {
      result = await llmBatch(ai, batch, from, to)
    } catch {
      result = null
    }
    if (!result) {
      result = []
      for (const t of batch) {
        try {
          result.push(await mtOne(ai, t, from, to))
        } catch {
          result.push(t)
        }
      }
    }
    chunk.forEach((i, k) => (out[i] = result![k] ?? texts[i]))
  }
  return out
}

// ---------- Lexical rich text: translate text nodes, keep all formatting/blocks ----------

const collectText = (node: any, acc: any[]) => {
  if (!node || typeof node !== 'object') return
  if (node.type === 'text' && typeof node.text === 'string') acc.push(node)
  if (Array.isArray(node.children)) node.children.forEach((c: any) => collectText(c, acc))
  if (node.root) collectText(node.root, acc)
}

/** Builds a "translation job": a list of strings + a function that writes results back. */
export class Job {
  texts: string[] = []
  private setters: ((v: string) => void)[] = []

  add(value: unknown, set: (v: string) => void) {
    if (typeof value === 'string' && value.trim()) {
      this.texts.push(value)
      this.setters.push(set)
    }
  }

  /** Clones a Lexical value and queues each of its text nodes. Returns the clone. */
  addRich(value: any): any {
    if (!value || typeof value !== 'object') return value
    const clone = depopulate(JSON.parse(JSON.stringify(value)))
    const nodes: any[] = []
    collectText(clone, nodes)
    nodes.forEach((n) => this.add(n.text, (v) => (n.text = v)))
    return clone
  }

  /** Translates and writes results back. Returns false when nothing was really translated. */
  async run(from: Lang, to: Lang): Promise<boolean> {
    // Nothing to translate (e.g. category with a known English name) → the built data is fine
    if (!this.texts.length) return true
    const res = await translateMany(this.texts, from, to)
    const changed = res.filter((v, i) => v && v !== this.texts[i]).length
    // AI unavailable/failed → we got the original text back. Saving it would publish Hindi
    // text as the "English" version (duplicate content for Google), so skip instead.
    if (changed === 0) return false
    if (to === 'en') {
      const joined = res.join(' ')
      const deva = (joined.match(/[\u0900-\u097F]/g) || []).length
      const letters = (joined.match(/[A-Za-z\u0900-\u097F]/g) || []).length || 1
      if (deva / letters > 0.3) return false
    }
    res.forEach((v, i) => this.setters[i](v))
    return true
  }
}

const idOf = (v: any) => (v && typeof v === 'object' ? v.id : v)

/** A populated document (not an array row): has an id plus timestamps. */
const isDoc = (v: any) => v && typeof v === 'object' && !Array.isArray(v) && v.id != null && ('updatedAt' in v || 'createdAt' in v)

/**
 * Rich text read after a save has its links populated (slider/upload/relationship blocks hold
 * whole documents). Saving it back needs plain ids, otherwise validation fails.
 */
function depopulate(node: any): any {
  if (Array.isArray(node)) return node.map(depopulate)
  if (!node || typeof node !== 'object') return node
  if ((node.type === 'upload' || node.type === 'relationship') && isDoc(node.value)) node.value = node.value.id
  if (node.type === 'block' && node.fields && typeof node.fields === 'object') {
    for (const k of Object.keys(node.fields)) {
      const v = node.fields[k]
      if (isDoc(v)) node.fields[k] = v.id
      else if (Array.isArray(v) && v.length && v.every(isDoc)) node.fields[k] = v.map((d: any) => d.id)
    }
  }
  if (Array.isArray(node.children)) node.children = node.children.map(depopulate)
  if (node.root) node.root = depopulate(node.root)
  return node
}
/** Array rows must be sent back with their shared (non-text) fields as plain ids. */
export const plainRow = (row: any, uploadKeys: string[] = []) => {
  const r = { ...row }
  uploadKeys.forEach((k) => (r[k] = idOf(r[k])))
  return r
}

type BuildFn = (doc: any, job: Job) => Record<string, any>

/**
 * afterChange hook factory.
 * - Saving the original language → translates it into the other language in the background.
 * - Editing a language that was filled by the translator → marks it as hand-edited and stops
 *   overwriting it later.
 */
export const autoTranslate =
  (build: BuildFn, opts: { drafts?: boolean } = {}): CollectionAfterChangeHook =>
  async ({ doc, previousDoc, req, collection, context }) => {
    if (context?.skipTranslate) return doc
    if (opts.drafts && doc._status !== 'published') return doc
    const from = (req.locale === 'en' ? 'en' : 'hi') as Lang
    const to = other(from)

    // The person corrected an auto-translation → keep their version, don't translate back.
    if (previousDoc?.autoTranslated) {
      await req.payload.update({
        collection: collection.slug as any,
        id: doc.id,
        locale: from,
        data: { autoTranslated: false } as any,
        context: { skipTranslate: true },
        req,
      })
      return doc
    }

    const work = async () => {
      try {
        // Don't overwrite a translation someone edited by hand.
        const target: any = await req.payload.findByID({
          collection: collection.slug as any,
          id: doc.id,
          locale: to,
          fallbackLocale: false as any,
          depth: 0,
          draft: false,
        })
        const targetHasText = Boolean(target?.title || target?.name)
        if (targetHasText && target?.autoTranslated === false) return

        const job = new Job()
        const data = build(doc, job)
        const ok = await job.run(from, to)
        if (!ok) {
          req.payload.logger.warn({ msg: `auto-translate skipped: no translation produced (${collection.slug} ${doc.id})` })
          return
        }
        await req.payload.update({
          collection: collection.slug as any,
          id: doc.id,
          locale: to,
          data: { ...data, autoTranslated: true } as any,
          context: { skipTranslate: true },
          overrideAccess: true,
        })
      } catch (err) {
        req.payload.logger.error({ err, msg: `auto-translate failed (${collection.slug} ${doc.id})` })
      }
    }

    // Respond to the editor immediately; translation finishes in the background.
    try {
      const { ctx } = await getCloudflareContext({ async: true })
      if (ctx?.waitUntil) {
        ctx.waitUntil(work())
        return doc
      }
    } catch {
      /* not on Workers (local dev): run inline */
    }
    await work()
    return doc
  }

/** Hidden per-language flag: true = text was machine-translated, false = written/edited by a person. */
export const autoTranslatedField = {
  name: 'autoTranslated',
  type: 'checkbox' as const,
  localized: true,
  defaultValue: false,
  label: '🤖 Auto-translated',
  admin: {
    position: 'sidebar' as const,
    readOnly: true,
    description: 'Ye bhasha apne aap translate hui hai. Isme badlav karke save karenge to ise "hand-edited" maana jaayega.',
  },
}
