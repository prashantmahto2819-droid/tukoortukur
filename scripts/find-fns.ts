import { getPayload, createClientConfig } from 'payload'
import { initI18n } from '@payloadcms/translations'
import config from '@payload-config'
import { importMap } from '../src/app/(payload)/admin/importMap.js'

const found: string[] = []
const seen = new WeakSet()
const scan = (v: any, path: string) => {
  if (typeof v === 'function') return void found.push(path + ' = ' + (v.name || 'anon') + ' ' + String(v).slice(0, 80).replace(/\s+/g, ' '))
  if (!v || typeof v !== 'object' || seen.has(v)) return
  if ((v as any).$$typeof) return void found.push(path + ' = <ReactElement>')
  seen.add(v)
  for (const k of Object.keys(v)) scan(v[k], path + '.' + k)
}

const payload = await getPayload({ config })
const i18n = await initI18n({ config: payload.config.i18n as any, context: 'client', language: 'en' })
try {
  const cc = (createClientConfig as any)({ config: payload.config, i18n, importMap })
  scan(await cc, 'clientConfig')
  console.log('FNS_COUNT ' + found.length)
  found.slice(0, 80).forEach((f) => console.log('FN ' + f))
} catch (e: any) {
  console.log('SCAN_ERROR ' + e?.stack)
}
process.exit(0)
