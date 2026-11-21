import fs from 'fs'
import path from 'path'
import { sqliteD1Adapter } from '@payloadcms/db-d1-sqlite'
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
import { Grievances } from './collections/Grievances'
import { Ads } from './collections/Ads'
import { Columns } from './collections/Columns'
import { Sliders } from './collections/Sliders'
import { PushSubscriptions } from './collections/PushSubscriptions'
import { PushJobs } from './collections/PushJobs'
import { Subscribers } from './collections/Subscribers'
import { NewsSources } from './collections/NewsSources'
import { NewsItems } from './collections/NewsItems'
import { NewsStories } from './collections/NewsStories'
import { AiUsage } from './collections/AiUsage'
import { Comments } from './collections/Comments'
import { Polls } from './collections/Polls'
import { ReaderTips } from './collections/ReaderTips'
import { Scoreboards } from './collections/Scoreboards'
import { Notices } from './collections/Notices'
import { AiDesk } from './globals/AiDesk'
import { PushSettings } from './globals/PushSettings'
import { SocialRelay } from './globals/SocialRelay'
import { DailyRates } from './globals/DailyRates'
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
  // "Forgot password" and other system mails go out through Cloudflare Email (src/lib/email.ts).
  // Until the domain is onboarded there, nothing is sent — use /reset-admin in that case.
  email: () => ({
    name: 'cloudflare-email',
    defaultFromAddress: 'noreply@tukoortukur.com',
    defaultFromName: 'Tukoor Tukur',
    sendEmail: async (m: any) => {
      const { sendMail } = await import('./lib/email')
      const to = Array.isArray(m.to) ? m.to[0] : m.to
      const html = typeof m.html === 'string' ? m.html : undefined
      const text = typeof m.text === 'string' && m.text ? m.text : String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
      const ok = await sendMail({ to: typeof to === 'object' ? to?.address : String(to || ''), subject: String(m.subject || 'Tukoor Tukur'), text, html })
      if (!ok) throw new Error('Email abhi chalu nahi hai (Cloudflare Email Service setup baaki)')
      return { ok }
    },
  }),
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    meta: {
      titleSuffix: ' — Tukoor Tukur Admin',
      icons: [{ rel: 'icon', type: 'image/png', url: '/icon-192.png' }],
    },
    components: {
      graphics: {
        Logo: '/components/admin/Brand#Logo',
        Icon: '/components/admin/Brand#Icon',
      },
      beforeDashboard: ['/components/admin/Dashboard#Dashboard'],
      beforeNavLinks: ['/components/admin/DeskNavLink#DeskNavLink'],
      afterNavLinks: ['/components/admin/LogoutNavLink#LogoutNavLink'],
      views: {
        newsDesk: { Component: '/components/admin/NewsDesk#NewsDeskView', path: '/news-desk' },
      },
    },
  },
  // order here = order of the admin menu (groups appear in the order their first entry does)
  collections: [Articles, LiveBlogs, Reels, WebStories, Notices, Scoreboards, NewsStories, NewsSources, NewsItems, AiUsage, Categories, Tags, Media, Columns, Comments, ReaderTips, Polls, Subscribers, Grievances, PushSubscriptions, PushJobs, Ads, Sliders, Pages, Users],
  globals: [DailyRates, AiDesk, SocialRelay, PushSettings, SiteSettings],
  // Every news item exists in Hindi (default) and English. Missing English text falls back to Hindi.
  localization: {
    locales: [
      { code: 'hi', label: 'हिन्दी' },
      { code: 'en', label: 'English' },
    ],
    defaultLocale: 'hi',
    fallback: true,
  },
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
  db: sqliteD1Adapter({ binding: cloudflare.env.D1 }),
  logger: isProduction ? cloudflareLogger : undefined,
  plugins: [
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
        remoteBindings: isProduction,
      } satisfies GetPlatformProxyOptions),
  )
}
