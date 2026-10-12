import { createLocalReq } from 'payload'
import { buildFormState } from '@payloadcms/ui/utilities/buildFormState'
import { getPayload } from '@/lib/payload'

export const dynamic = 'force-dynamic'

/** Temporary diagnostic: lists every function hidden inside the admin form state. ?key=<CRON_SECRET> */
export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get('key')
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return new Response('Not found', { status: 404 })

  const found: string[] = []
  const seen = new WeakSet()
  const walk = (v: any, path: string, depth = 0) => {
    if (depth > 12 || v === null || v === undefined) return
    if (typeof v === 'function') return void found.push(`${path} → function ${v.name || '(anonymous)'}`)
    if (typeof v !== 'object' || seen.has(v)) return
    seen.add(v)
    if (Array.isArray(v)) return v.forEach((x, i) => walk(x, `${path}[${i}]`, depth + 1))
    for (const k of Object.keys(v)) walk(v[k], `${path}.${k}`, depth + 1)
  }

  const out: any = {}
  try {
    const payload = await getPayload()
    const localReq = await createLocalReq({}, payload)
    const users = payload.collections.users.config
    const fields = Object.fromEntries(
      users.fields.filter((f: any) => f.name).map((f: any) => [f.name, { create: true, read: true, update: true }]),
    )
    const { state } = await buildFormState({
      collectionSlug: 'users',
      data: {},
      docPermissions: { create: true, delete: true, fields, read: true, readVersions: true, update: true } as any,
      docPreferences: { fields: {} } as any,
      operation: 'create',
      renderAllFields: true,
      req: localReq,
      schemaPath: 'users',
      skipClientConfigAuth: true,
      skipValidation: true,
    } as any)
    walk(state, 'initialState')
    out.stateKeys = Object.keys(state)
  } catch (err: any) {
    out.error = String(err?.stack || err)
  }
  out.functions = found
  return Response.json(out)
}
