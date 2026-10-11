import { APIError, type CollectionConfig } from 'payload'
import { BlocksFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
import { convertLexicalToPlaintext } from '@payloadcms/richtext-lexical/plaintext'
import { sql } from '@payloadcms/db-d1-sqlite'
import { editorOrOwnContent, isLoggedIn, publishedOrStaff } from '../access'
import { EmbedBlock } from '../blocks/Embed'
import { seoField } from '../fields/seo'
import { slugField } from '../fields/slug'
import { populatePublishedAt, setAuthor } from '../hooks/common'
import { autoTranslate, autoTranslatedField, plainRow } from '../lib/translate'

export const Articles: CollectionConfig = {
  slug: 'articles',
  labels: { singular: 'News Article', plural: 'News Articles' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', 'author', '_status', 'publishedAt', 'views'],
    group: 'Content',
    listSearchableFields: ['title', 'slug', 'excerpt'],
    preview: (doc: any) => (doc?.slug ? `/preview/articles/${doc.slug}` : null),
  },
  access: {
    read: publishedOrStaff,
    create: isLoggedIn,
    update: editorOrOwnContent,
    delete: editorOrOwnContent,
  },
  defaultSort: '-publishedAt',
  versions: {
    drafts: { autosave: { interval: 2000 }, schedulePublish: true },
    maxPerDoc: 20,
  },
  hooks: {
    beforeChange: [
      setAuthor,
      populatePublishedAt,
      ({ data, originalDoc }) => {
        const d = { ...originalDoc, ...data }
        if (d._status === 'published' && d.sensitiveCase && !d.identityHidden) {
          throw new APIError(
            'Ye khabar yaun apradh/naabalig se judi hai. Publish se pehle "Niyam (Compliance)" tab mein pehchaan chhupane ki pushti karein.',
            400,
            undefined,
            true,
          )
        }
        if (data?.correction && !data.correctedAt && data.correction !== originalDoc?.correction) {
          data.correctedAt = new Date().toISOString()
        }
        return data
      },
      ({ data }) => {
        // Reading time (~200 words/min) for the article page
        try {
          if (data?.content) {
            const words = convertLexicalToPlaintext({ data: data.content }).split(/\s+/).filter(Boolean).length
            data.readingTime = Math.max(1, Math.round(words / 200))
          }
        } catch {
          /* ignore */
        }
        return data
      },
    ],
    afterChange: [
      autoTranslate(
        (doc, job) => {
          const d: any = { seo: { ...(doc.seo || {}) } }
          job.add(doc.title, (v) => (d.title = v))
          job.add(doc.excerpt, (v) => (d.excerpt = v))
          job.add(doc.location, (v) => (d.location = v))
          job.add(doc.correction, (v) => (d.correction = v))
          job.add(doc.seo?.metaTitle, (v) => (d.seo.metaTitle = v))
          job.add(doc.seo?.metaDescription, (v) => (d.seo.metaDescription = v))
          if (doc.seo?.ogImage) d.seo.ogImage = doc.seo.ogImage?.id ?? doc.seo.ogImage
          d.content = job.addRich(doc.content)
          d.highlights = (doc.highlights || []).map((h: any) => {
            const row = plainRow(h)
            job.add(h.point, (v) => (row.point = v))
            return row
          })
          return d
        },
        { drafts: true },
      ),
    ],
  },
  endpoints: [
    {
      // POST /api/articles/:id/view — cheap view counter for Trending (no new version created)
      path: '/:id/view',
      method: 'post',
      handler: async (req) => {
        const id = Number(req.routeParams?.id)
        if (!Number.isInteger(id) || id <= 0) return Response.json({ ok: false }, { status: 400 })
        try {
          const db = (req.payload.db as any).drizzle
          await db.run(sql`UPDATE articles SET views = COALESCE(views, 0) + 1 WHERE id = ${id}`)
          // With drafts on, saves/publishes copy fields from the latest version row back to the
          // main table, so bump it too or every edit resets the counter to the stale value.
          await db.run(
            sql`UPDATE _articles_v SET version_views = COALESCE(version_views, 0) + 1 WHERE parent_id = ${id} AND latest = 1`,
          )
        } catch (err) {
          req.payload.logger.error({ err, msg: 'view count failed' })
        }
        return Response.json({ ok: true })
      },
    },
  ],
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      localized: true,
      label: 'Headline',
      admin: { description: 'Saaf aur sach headline — clickbait/jhoothi headline se Google aur AdSense dono rokte hain.' },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Khabar (Content)',
          fields: [
            {
              name: 'excerpt',
              type: 'textarea',
              required: true,
              localized: true,
              maxLength: 300,
              label: 'Summary (1–2 lines)',
            },
            {
              name: 'heroImage',
              type: 'upload',
              relationTo: 'media',
              required: true,
              label: 'Main photo (kam se kam 1200px chaudi — Google Discover ke liye zaroori)',
            },
            {
              name: 'videoUrl',
              type: 'text',
              label: 'Top video (optional)',
              admin: { description: 'YouTube/Shorts link — photo ki jagah upar video dikhega.' },
            },
            {
              name: 'content',
              type: 'richText',
              required: true,
              localized: true,
              editor: lexicalEditor({
                features: ({ defaultFeatures }) => [...defaultFeatures, BlocksFeature({ blocks: [EmbedBlock] })],
              }),
            },
            {
              name: 'highlights',
              type: 'array',
              label: 'Key points (bullet summary)',
              maxRows: 5,
              fields: [{ name: 'point', type: 'text', required: true, localized: true }],
            },
          ],
        },
        {
          label: 'Source & Credits',
          fields: [
            { name: 'sourceName', type: 'text', admin: { description: 'Jaise "ANI", "BCCI press release"' } },
            { name: 'sourceUrl', type: 'text' },
            {
              name: 'location',
              type: 'text',
              localized: true,
              label: 'Dateline',
              admin: { description: 'Jaise "नई दिल्ली"' },
            },
          ],
        },
        {
          label: 'Niyam (Compliance)',
          fields: [
            {
              name: 'isSponsored',
              type: 'checkbox',
              label: 'Sponsored / Paid content hai',
              admin: { description: 'Paise lekar likhi khabar par "Sponsored" label dikhana zaroori hai (ASCI / CCPA).' },
            },
            {
              name: 'sponsorName',
              type: 'text',
              label: 'Sponsor ka naam',
              admin: { condition: (_, s) => Boolean(s?.isSponsored) },
            },
            {
              name: 'sensitiveCase',
              type: 'checkbox',
              label: 'Yaun apradh / naabalig (bachche) se juda mamla',
              admin: {
                description:
                  'BNS Sec 72, POCSO Sec 23, JJ Act Sec 74: peedit/naabalig ka naam, photo, gaon, school, rishtedar — kuch bhi publish karna apradh hai.',
              },
            },
            {
              name: 'identityHidden',
              type: 'checkbox',
              label: '✅ Maine jaanch li: peedit/naabalig ki pehchaan kahin nahi hai (text, photo, video, caption)',
              admin: { condition: (_, s) => Boolean(s?.sensitiveCase) },
            },
            {
              name: 'correction',
              type: 'textarea',
              localized: true,
              label: 'Sudhaar (Correction) note',
              admin: { description: 'Galti theek ki ho to yahan likhein — khabar ke upar "सुधार" box mein dikhega.' },
            },
            { name: 'correctedAt', type: 'date', admin: { condition: (_, s) => Boolean(s?.correction) } },
          ],
        },
        { label: 'SEO', fields: [seoField] },
      ],
    },
    // ---------- Sidebar ----------
    slugField('title'),
    {
      name: 'category',
      type: 'relationship',
      relationTo: 'categories',
      required: true,
      index: true,
      label: 'Main category',
      admin: { position: 'sidebar' },
    },
    {
      name: 'tags',
      type: 'relationship',
      relationTo: 'tags',
      hasMany: true,
      admin: { position: 'sidebar' },
    },
    {
      name: 'author',
      type: 'relationship',
      relationTo: 'users',
      admin: { position: 'sidebar' },
    },
    {
      name: 'publishedAt',
      type: 'date',
      index: true,
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } },
    },
    {
      name: 'isBreaking',
      type: 'checkbox',
      defaultValue: false,
      label: '🔴 Breaking news (ticker mein)',
      admin: { position: 'sidebar' },
    },
    {
      name: 'isFeatured',
      type: 'checkbox',
      defaultValue: false,
      label: '⭐ Homepage top story',
      admin: { position: 'sidebar' },
    },
    {
      name: 'isTrending',
      type: 'checkbox',
      defaultValue: false,
      label: '🔥 Trending mein pin karein',
      admin: { position: 'sidebar' },
    },
    {
      name: 'views',
      type: 'number',
      defaultValue: 0,
      index: true,
      // counted by the /view endpoint; saving the article must never overwrite it
      access: { create: () => false, update: () => false },
      admin: { position: 'sidebar', readOnly: true },
    },
    { name: 'readingTime', type: 'number', admin: { position: 'sidebar', readOnly: true } },
    autoTranslatedField,
  ],
}
