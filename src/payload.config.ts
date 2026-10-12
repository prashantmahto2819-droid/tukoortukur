import fs from 'fs'
import path from 'path'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import { CloudflareContext, getCloudflareContext } from '@opennextjs/cloudflare'
import { GetPlatformProxyOptions } from 'wrangler'
import { r2Storage } from '@payloadcms/storage-r2'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Categories } from './collections/Categories'
import { Tags } from './collections/Tags'
import { Articles } from './collections/Articles'
import { Reels } from './collections/Reels'
import { WebStories } from './collections/WebStories'
import { LiveBlogs } from './collections/LiveBlogs'
import { Pages } from './collections/Pages'
import { SiteSettings } from './globals/SiteSettings'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const realpath = (value: string) => (fs.existsSync(value) ? fs.realpathSync(value) : undefined)

const isCLI = process.argv.some((value) => realpath(value).endsWith(path.join('payload', 'bin.js')))
const isProduction = process.env.NODE_ENV === 'production'

const createLog =
  (level: string, fn: typeof console.log) => (objOrMsg: object | string, msg?: string) => {
    if (typeof objOrMsg === 'string') {
      fn(JSON.stringify({ level, msg: objOrMsg }))
    } else {
      fn(JSON.stringify({ level, ...objOrMsg, msg: msg ?? (objOrMsg as { msg?: string }).msg }))
    }
  }

const cloudflareLogger = {
  level: process.env.PAYLOAD_LOG_LEVEL || 'info',
  trace: createLog('trace', console.debug),
  debug: createLog('debug', console.debug),
  info: createLog('info', console.log),
  warn: createLog('warn', console.warn),
  error: createLog('error', console.error),
  fatal: createLog('fatal', console.error),
  silent: () => {},
} as any // Use PayloadLogger type when it's exported

const cloudflare =
  isCLI || !isProduction
    ? await getCloudflareContextFromWrangler()
    : await getCloudflareContext({ async: true })

export default buildConfig({
  serverURL: process.env.SITE_URL || '',
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    meta: { titleSuffix: ' — Tukoor Tukur Admin' },
  },
  collections: [Articles, Reels, WebStories, LiveBlogs, Categories, Tags, Media, Pages, Users],
  globals: [SiteSettings],
  jobs: {
    // Scheduled publishing: an external cron (e.g. cron-job.org, every 5 min) calls
    // GET /api/payload-jobs/run with header "Authorization: Bearer <CRON_SECRET>"
    access: {
      run: ({ req }) => {
        if (req.user) return true
        const secret = process.env.CRON_SECRET
        return Boolean(secret) && req.headers.get('authorization') === `Bearer ${secret}`
      },
    },
    tasks: [],
  },
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  // Supabase Postgres. Live site connects through Cloudflare Hyperdrive (fast, pooled);
  // local dev and CLI commands (migrate, seed) use DATABASE_URI from .env.
  db: postgresAdapter({
    pool: {
      connectionString:
        isProduction && !isCLI
          ? cloudflare.env.HYPERDRIVE.connectionString
          : process.env.DATABASE_URI || '',
      // Workers cannot reuse a socket across requests: every connection is used once,
      // Hyperdrive keeps the real pool to Supabase so this stays fast.
      max: 5,
      maxUses: 1,
      idleTimeoutMillis: 1000,
    },
    // Schema changes only through migrations (never auto-push into the live Supabase DB)
    push: false,
  }),
  logger: isProduction ? cloudflareLogger : undefined,
  storage: [
    r2Storage({
      bucket: cloudflare.env.R2,
      collections: { media: true },
    }),
  ],
})

// Adapted from https://github.com/opennextjs/opennextjs-cloudflare/blob/d00b3a13e42e65aad76fba41774815726422cc39/packages/cloudflare/src/api/cloudflare-context.ts#L328C36-L328C46
function getCloudflareContextFromWrangler(): Promise<CloudflareContext> {
  return import(/* webpackIgnore: true */ `${'__wrangler'.replaceAll('_', '')}`).then(
    ({ getPlatformProxy }) =>
      getPlatformProxy({
        environment: process.env.CLOUDFLARE_ENV,
        // DB is reached directly via DATABASE_URI here, so no remote bindings are needed
        remoteBindings: false,
      } satisfies GetPlatformProxyOptions),
  )
}
