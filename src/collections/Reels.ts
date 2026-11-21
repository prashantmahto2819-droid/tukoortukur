import type { CollectionConfig } from 'payload'
import { countThisView } from '../lib/viewGuard'
import { sql } from '@payloadcms/db-d1-sqlite'
import { canPublish, editorOrOwnContent, publishedOrStaff, staffOnly } from '../access'
import { slugField } from '../fields/slug'
import { populatePublishedAt, setAuthor } from '../hooks/common'
import { autoTranslate, autoTranslatedField } from '../lib/translate'

/**
 * Short vertical videos. Three sources, cheapest first:
 *  1. YouTube Shorts link (free hosting, recommended to start)
 *  2. Uploaded MP4 (stored in R2 — keep under ~30 MB)
 *  3. Cloudflare Stream video ID (paid, best quality/adaptive)
 */
export const Reels: CollectionConfig = {
  slug: 'reels',
  labels: { singular: 'Reel', plural: 'Reels' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'source', 'category', '_status', 'publishedAt', 'views'],
    group: '📰 Newsroom (Khabar)',
  },
  access: { read: publishedOrStaff, readVersions: staffOnly, create: ({ req: { user } }) => canPublish(user), update: editorOrOwnContent, delete: editorOrOwnContent },
  defaultSort: '-publishedAt',
  versions: { drafts: { schedulePublish: true }, maxPerDoc: 5 },
  hooks: {
    beforeChange: [setAuthor, populatePublishedAt],
    afterChange: [
      autoTranslate(
        (doc, job) => {
          const d: any = {}
          job.add(doc.title, (v) => (d.title = v))
          job.add(doc.caption, (v) => (d.caption = v))
          return d
        },
        { drafts: true },
      ),
    ],
  },
  endpoints: [
    {
      path: '/:id/view',
      method: 'post',
      handler: async (req) => {
        const id = Number(req.routeParams?.id)
        if (!Number.isInteger(id) || id <= 0) return Response.json({ ok: false }, { status: 400 })
        if (!countThisView(req as any, `reels:${id}`)) return Response.json({ ok: true })
        try {
          const db = (req.payload.db as any).drizzle
          await db.run(sql`UPDATE reels SET views = COALESCE(views, 0) + 1 WHERE id = ${id}`)
          // keep the latest version row in sync (see Articles) so publishing doesn't reset views
          await db.run(
            sql`UPDATE _reels_v SET version_views = COALESCE(version_views, 0) + 1 WHERE parent_id = ${id} AND latest = 1`,
          )
        } catch (err) {
          req.payload.logger.error({ err, msg: 'reel view count failed' })
        }
        return Response.json({ ok: true })
      },
    },
  ],
  fields: [
    { name: 'title', type: 'text', required: true, localized: true },
    { name: 'caption', type: 'textarea', maxLength: 500, localized: true },
    {
      name: 'source',
      type: 'radio',
      required: true,
      defaultValue: 'youtube',
      options: [
        { label: 'YouTube Shorts link', value: 'youtube' },
        { label: 'MP4 upload', value: 'upload' },
        { label: 'Cloudflare Stream', value: 'stream' },
      ],
    },
    {
      name: 'youtubeUrl',
      type: 'text',
      admin: { condition: (_, s) => s?.source === 'youtube', description: 'https://youtube.com/shorts/...' },
    },
    {
      name: 'video',
      type: 'upload',
      relationTo: 'media',
      admin: { condition: (_, s) => s?.source === 'upload' },
    },
    {
      name: 'streamId',
      type: 'text',
      label: 'Stream video ID',
      admin: { condition: (_, s) => s?.source === 'stream' },
    },
    {
      name: 'poster',
      type: 'upload',
      relationTo: 'media',
      label: 'Cover photo (9:16)',
    },
    {
      name: 'relatedArticle',
      type: 'relationship',
      relationTo: 'articles',
      label: 'Poori khabar (link)',
    },
    slugField('title'),
    { name: 'category', type: 'relationship', relationTo: 'categories', admin: { position: 'sidebar' } },
    { name: 'author', type: 'relationship', relationTo: 'users', admin: { position: 'sidebar' } },
    {
      name: 'publishedAt',
      type: 'date',
      index: true,
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } },
    },
    {
      name: 'views',
      type: 'number',
      defaultValue: 0,
      access: { create: () => false, update: () => false },
      admin: { position: 'sidebar', readOnly: true },
    },
    autoTranslatedField,
  ],
}
