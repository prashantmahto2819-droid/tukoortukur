/**
 * One door to every AI model the desk uses: Google Gemini, OpenAI, or Cloudflare Workers AI.
 * Keys live in Cloudflare secrets (GEMINI_API_KEY / OPENAI_API_KEY), never in the database.
 * Optional Cloudflare AI Gateway in front (one place for logs, cost and caching).
 * Every call is written to the "ai-usage" log with tokens and an estimated cost; budgets are
 * checked before a draft is made.
 */
import type { Payload } from 'payload'

export type Provider = 'gemini' | 'openai' | 'groq' | 'openrouter' | 'workers-ai' | 'mock'
export type Task = 'draft' | 'brief' | 'embed'

export type DeskSettings = {
  enabled: boolean
  autoFetch: boolean
  provider: Provider
  geminiModel: string
  geminiStrongModel: string
  openaiModel: string
  groqModel: string
  openrouterModel: string
  workersModel: string
  fallbackToWorkers: boolean
  gatewayAccountId?: string
  gatewayId?: string
  prices: { model: string; inPerM: number; outPerM: number }[]
  usdInr: number
  dailyDraftLimit: number
  monthlyBudgetUsd: number
  autoDraftTop: number
  wordTarget: number
  digestEnabled: boolean
  digestHour: number
  digestEmails: string
  lastDigestDate?: string
  clusterCosine: number
  clusterWords: number
}

const num = (v: any, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d)

export async function getSettings(payload: Payload): Promise<DeskSettings> {
  const g: any = await payload.findGlobal({ slug: 'ai-desk' as any, depth: 0, overrideAccess: true }).catch(() => ({}))
  return {
    enabled: g?.enabled !== false,
    autoFetch: g?.autoFetch !== false,
    provider: (['gemini', 'openai', 'groq', 'openrouter', 'workers-ai'].includes(g?.provider) ? g.provider : 'gemini') as Provider,
    geminiModel: g?.geminiModel || 'gemini-3.1-flash-lite',
    geminiStrongModel: g?.geminiStrongModel || 'gemini-3-flash-preview',
    openaiModel: g?.openaiModel || '',
    groqModel: g?.groqModel || 'llama-3.3-70b-versatile',
    openrouterModel: g?.openrouterModel || '',
    workersModel: g?.workersModel || '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    fallbackToWorkers: g?.fallbackToWorkers !== false,
    gatewayAccountId: g?.gatewayAccountId || undefined,
    gatewayId: g?.gatewayId || undefined,
    prices: Array.isArray(g?.prices) ? g.prices.filter((p: any) => p?.model) : [],
    usdInr: num(g?.usdInr, 88),
    dailyDraftLimit: num(g?.dailyDraftLimit, 60),
    monthlyBudgetUsd: num(g?.monthlyBudgetUsd, 15),
    autoDraftTop: num(g?.autoDraftTop, 0),
    wordTarget: num(g?.wordTarget, 300),
    digestEnabled: g?.digestEnabled !== false,
    digestHour: num(g?.digestHour, 7),
    digestEmails: g?.digestEmails || '',
    lastDigestDate: g?.lastDigestDate || undefined,
    clusterCosine: num(g?.clusterCosine, 0.8),
    clusterWords: num(g?.clusterWords, 0.45),
  }
}

/** Known prices (USD per 1M tokens), checked Oct 2026 on the providers' pricing pages. */
const KNOWN: Record<string, [number, number]> = {
  'gemini-3.1-flash-lite': [0.25, 1.5],
  'gemini-3.5-flash-lite': [0.3, 2.5],
  'gemini-3-flash-preview': [0.5, 3],
  'gemini-3.6-flash': [0.75, 3.75],
  'gemini-3.8-flash': [0.75, 3.75],
  '@cf/meta/llama-3.3-70b-instruct-fp8-fast': [0.293, 2.253],
  '@cf/google/gemma-4-26b-a4b-it': [0.1, 0.3],
  '@cf/openai/gpt-oss-120b': [0.35, 0.75],
  '@cf/openai/gpt-oss-20b': [0.2, 0.3],
  '@cf/qwen/qwen3-30b-a3b-fp8': [0.051, 0.335],
  '@cf/baai/bge-m3': [0.012, 0],
}

export function costUsd(s: DeskSettings, model: string, inTok: number, outTok: number) {
  const own = s.prices.find((p) => p.model === model)
  const [i, o] = own ? [own.inPerM, own.outPerM] : KNOWN[model] || [0, 0]
  return (inTok * i + outTok * o) / 1_000_000
}

export const istDay = (d = new Date()) => new Date(d.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10)
export const istDayStartIso = () => new Date(Date.parse(`${istDay()}T00:00:00+05:30`)).toISOString()
export const istMonthStartIso = () => new Date(Date.parse(`${istDay().slice(0, 7)}-01T00:00:00+05:30`)).toISOString()

async function getEnv(): Promise<Record<string, any>> {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare')
    const { env } = await getCloudflareContext({ async: true })
    return { ...(process.env as any), ...(env as any) }
  } catch {
    return process.env as any
  }
}

export async function getAI() {
  const env = await getEnv()
  return env.AI || null
}

export async function keyStatus() {
  const env = await getEnv()
  return { gemini: Boolean(env.GEMINI_API_KEY), openai: Boolean(env.OPENAI_API_KEY), groq: Boolean(env.GROQ_API_KEY), openrouter: Boolean(env.OPENROUTER_API_KEY), workers: Boolean(env.AI), mock: env.NEWSDESK_MOCK === '1' }
}

export type GenInput = {
  task: Task
  system: string
  user: string
  maxTokens?: number
  strong?: boolean
  storyId?: number | string
  userId?: number | string
  /** CI only (NEWSDESK_MOCK=1): a canned answer, so tests never call a paid API */
  mock?: () => string
}
export type GenResult = { text: string; provider: Provider; model: string; inTok: number; outTok: number; costUsd: number }

const base = (s: DeskSettings, provider: 'google-ai-studio' | 'openai') =>
  s.gatewayAccountId && s.gatewayId
    ? `https://gateway.ai.cloudflare.com/v1/${encodeURIComponent(s.gatewayAccountId)}/${encodeURIComponent(s.gatewayId)}/${provider}`
    : provider === 'openai'
      ? 'https://api.openai.com'
      : 'https://generativelanguage.googleapis.com'

const errText = async (res: Response) => {
  const t = await res.text().catch(() => '')
  let msg = t
  try {
    const j = JSON.parse(t)
    msg = j?.error?.message || j?.error || t
  } catch {
    /* raw */
  }
  return `HTTP ${res.status}: ${String(msg).slice(0, 200)}`
}

async function callGemini(env: any, s: DeskSettings, model: string, inp: GenInput) {
  if (!env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY secret nahi mila')
  const url = `${base(s, 'google-ai-studio')}/v1beta/models/${encodeURIComponent(model)}:generateContent`
  const headers: Record<string, string> = { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY }
  if (env.CF_AIG_TOKEN) headers['cf-aig-authorization'] = `Bearer ${env.CF_AIG_TOKEN}`
  const res = await fetch(url, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(90_000),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: inp.system }] },
      contents: [{ role: 'user', parts: [{ text: inp.user }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.3, maxOutputTokens: inp.maxTokens || 4096 },
    }),
  })
  if (!res.ok) throw new Error(await errText(res))
  const j: any = await res.json()
  const text = (j?.candidates?.[0]?.content?.parts || []).map((p: any) => p?.text || '').join('')
  if (!text) throw new Error(`Gemini ne khaali jawab diya (${j?.candidates?.[0]?.finishReason || j?.promptFeedback?.blockReason || 'unknown'})`)
  return { text, inTok: j?.usageMetadata?.promptTokenCount || 0, outTok: (j?.usageMetadata?.candidatesTokenCount || 0) + (j?.usageMetadata?.thoughtsTokenCount || 0) }
}

async function callOpenAI(env: any, s: DeskSettings, model: string, inp: GenInput) {
  if (!env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY secret nahi mila')
  if (!model) throw new Error('AI Desk settings mein OpenAI model id likhein')
  const headers: Record<string, string> = { 'content-type': 'application/json', authorization: `Bearer ${env.OPENAI_API_KEY}` }
  if (env.CF_AIG_TOKEN) headers['cf-aig-authorization'] = `Bearer ${env.CF_AIG_TOKEN}`
  const res = await fetch(`${base(s, 'openai')}/v1/chat/completions`, {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(90_000),
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: inp.system },
        { role: 'user', content: inp.user },
      ],
      response_format: { type: 'json_object' },
      max_completion_tokens: inp.maxTokens || 4096,
    }),
  })
  if (!res.ok) throw new Error(await errText(res))
  const j: any = await res.json()
  const text = j?.choices?.[0]?.message?.content || ''
  if (!text) throw new Error('OpenAI ne khaali jawab diya')
  return { text, inTok: j?.usage?.prompt_tokens || 0, outTok: j?.usage?.completion_tokens || 0 }
}

/** Groq and OpenRouter speak the OpenAI chat format; only the address, the key and the token field differ. */
async function callCompat(env: any, which: 'groq' | 'openrouter', model: string, inp: GenInput) {
  const key = which === 'groq' ? env.GROQ_API_KEY : env.OPENROUTER_API_KEY
  if (!key) throw new Error(`${which === 'groq' ? 'GROQ_API_KEY' : 'OPENROUTER_API_KEY'} secret nahi mila`)
  if (!model) throw new Error(`AI Desk settings mein ${which === 'groq' ? 'Groq' : 'OpenRouter'} model id likhein`)
  const headers: Record<string, string> = { 'content-type': 'application/json', authorization: `Bearer ${key}` }
  if (which === 'openrouter') {
    headers['HTTP-Referer'] = 'https://tukoortukur.com'
    headers['X-Title'] = 'Tukoor Tukur News Desk'
  }
  const res = await fetch(which === 'groq' ? 'https://api.groq.com/openai/v1/chat/completions' : 'https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers,
    signal: AbortSignal.timeout(90_000),
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: inp.system },
        { role: 'user', content: inp.user },
      ],
      response_format: { type: 'json_object' },
      max_tokens: inp.maxTokens || 4096,
      temperature: 0.3,
    }),
  })
  if (!res.ok) throw new Error(await errText(res))
  const j: any = await res.json()
  const text = j?.choices?.[0]?.message?.content || ''
  if (!text) throw new Error(`${which} ne khaali jawab diya (${String(j?.error?.message || j?.choices?.[0]?.finish_reason || 'unknown').slice(0, 80)})`)
  return { text, inTok: j?.usage?.prompt_tokens || 0, outTok: j?.usage?.completion_tokens || 0 }
}

async function callWorkers(env: any, model: string, inp: GenInput) {
  if (!env.AI) throw new Error('Workers AI binding nahi mila')
  const res: any = await env.AI.run(model, {
    messages: [
      { role: 'system', content: inp.system },
      { role: 'user', content: inp.user },
    ],
    max_tokens: inp.maxTokens || 4096,
    temperature: 0.3,
  })
  const r = res?.response ?? res?.choices?.[0]?.message?.content ?? ''
  const text = typeof r === 'string' ? r : JSON.stringify(r)
  if (!text) throw new Error('Workers AI ne khaali jawab diya')
  const inTok = res?.usage?.prompt_tokens || Math.round((inp.system.length + inp.user.length) / 3)
  const outTok = res?.usage?.completion_tokens || Math.round(text.length / 3)
  return { text, inTok, outTok }
}

const relId = (v: any) => (v == null || v === '' ? undefined : /^\d+$/.test(String(v)) ? Number(v) : v)

export async function logUsage(payload: Payload, row: Record<string, any>) {
  row = { ...row, story: relId(row.story), user: relId(row.user) }
  try {
    await payload.create({ collection: 'ai-usage' as any, overrideAccess: true, data: row as any })
  } catch (err) {
    payload.logger.error({ err, msg: 'ai-usage log failed' })
  }
}

/** Runs the chosen model; on failure tries Workers AI (if allowed). Logs every attempt. */
export async function generate(payload: Payload, s: DeskSettings, inp: GenInput): Promise<GenResult> {
  const env = await getEnv()
  const chain: { provider: Provider; model: string }[] = []
  if (env.NEWSDESK_MOCK === '1' && inp.mock) chain.push({ provider: 'mock', model: 'mock' })
  else {
    if (s.provider === 'gemini') chain.push({ provider: 'gemini', model: inp.strong ? s.geminiStrongModel : s.geminiModel })
    if (s.provider === 'openai') chain.push({ provider: 'openai', model: s.openaiModel })
    if (s.provider === 'groq') chain.push({ provider: 'groq', model: s.groqModel })
    if (s.provider === 'openrouter') chain.push({ provider: 'openrouter', model: s.openrouterModel })
    if (s.provider === 'workers-ai' || s.fallbackToWorkers) chain.push({ provider: 'workers-ai', model: s.workersModel })
  }
  const errors: string[] = []
  for (const step of chain) {
    try {
      const r =
        step.provider === 'mock'
          ? { text: inp.mock!(), inTok: 900, outTok: 600 }
          : step.provider === 'gemini'
            ? await callGemini(env, s, step.model, inp)
            : step.provider === 'openai'
              ? await callOpenAI(env, s, step.model, inp)
              : step.provider === 'groq' || step.provider === 'openrouter'
                ? await callCompat(env, step.provider, step.model, inp)
                : await callWorkers(env, step.model, inp)
      const cost = costUsd(s, step.model, r.inTok, r.outTok)
      await logUsage(payload, {
        task: inp.task,
        provider: step.provider,
        model: step.model,
        inTokens: r.inTok,
        outTokens: r.outTok,
        costUsd: cost,
        ok: true,
        story: inp.storyId,
        user: inp.userId,
      })
      return { text: r.text, provider: step.provider, model: step.model, inTok: r.inTok, outTok: r.outTok, costUsd: cost }
    } catch (err: any) {
      const msg = String(err?.message || err).slice(0, 240)
      errors.push(`${step.provider}: ${msg}`)
      await logUsage(payload, { task: inp.task, provider: step.provider, model: step.model, inTokens: 0, outTokens: 0, costUsd: 0, ok: false, error: msg, story: inp.storyId, user: inp.userId })
    }
  }
  throw new Error(errors.join(' | ') || 'Koi AI model uplabdh nahi')
}

/** Today's drafts and this month's spend, for the budget check and the cost tab. */
export async function usageSummary(payload: Payload, s: DeskSettings) {
  const month = istMonthStartIso()
  const today = istDayStartIso()
  const rows = await payload
    .find({
      collection: 'ai-usage' as any,
      where: { createdAt: { greater_than_equal: month } },
      pagination: false,
      limit: 0,
      depth: 0,
      overrideAccess: true,
      select: { task: true, provider: true, model: true, inTokens: true, outTokens: true, costUsd: true, ok: true, createdAt: true } as any,
    })
    .then((r) => r.docs as any[])
    .catch(() => [] as any[])
  let monthUsd = 0
  let todayUsd = 0
  let todayDrafts = 0
  const byModel: Record<string, { calls: number; inTok: number; outTok: number; usd: number; fails: number }> = {}
  const byDay: Record<string, { usd: number; drafts: number }> = {}
  for (const r of rows) {
    const usd = Number(r.costUsd) || 0
    monthUsd += usd
    const day = istDay(new Date(r.createdAt))
    byDay[day] ??= { usd: 0, drafts: 0 }
    byDay[day].usd += usd
    const m = (byModel[r.model || '?'] ??= { calls: 0, inTok: 0, outTok: 0, usd: 0, fails: 0 })
    m.calls++
    m.inTok += Number(r.inTokens) || 0
    m.outTok += Number(r.outTokens) || 0
    m.usd += usd
    if (r.ok === false) m.fails++
    if (r.task === 'draft' && r.ok !== false) byDay[day].drafts++
    if (r.createdAt >= today) {
      todayUsd += usd
      if (r.task === 'draft' && r.ok !== false) todayDrafts++
    }
  }
  return { monthUsd, todayUsd, todayDrafts, byModel, byDay, dailyLimit: s.dailyDraftLimit, monthBudget: s.monthlyBudgetUsd, usdInr: s.usdInr }
}

export async function budgetCheck(payload: Payload, s: DeskSettings): Promise<string | null> {
  if (!s.enabled) return 'AI Desk band hai (settings)'
  const u = await usageSummary(payload, s)
  if (s.dailyDraftLimit >= 0 && u.todayDrafts >= s.dailyDraftLimit) return `Aaj ki draft seema (${s.dailyDraftLimit}) poori ho gayi — settings mein badha sakte hain`
  if (s.monthlyBudgetUsd > 0 && u.monthUsd >= s.monthlyBudgetUsd) return `Mahine ka AI budget ($${s.monthlyBudgetUsd}) poora ho gaya`
  return null
}

/** First {...} block of a model reply, parsed. */
export function parseJson(text: string): any | null {
  const t = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '')
  const a = t.indexOf('{')
  const b = t.lastIndexOf('}')
  if (a < 0 || b <= a) return null
  try {
    return JSON.parse(t.slice(a, b + 1))
  } catch {
    return null
  }
}
