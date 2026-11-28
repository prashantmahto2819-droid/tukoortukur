import { countThisView } from '../lib/viewGuard'
import { relayInBackground } from '../lib/relay'
import { cityEndpoint } from '../lib/cityNews'
import { studioEndpoint } from '../lib/studioIngest'
import { APIError, type CollectionConfig } from 'payload'
import { BlocksFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
import { convertLexicalToPlaintext } from '@payloadcms/richtext-lexical/plaintext'
import { sql } from '@payloadcms/db-d1-sqlite'
import { canPublish, editorOrOwnContent, hasRole, isLoggedIn, needsReview, publishedNowOrStaff, staffOnly } from '../access'
import { EmbedBlock } from '../blocks/Embed'
import { SliderBlock } from '../blocks/Slider'
import { seoField } from '../fields/seo'
import { slugField } from '../fields/slug'
import { populatePublishedAt, setAuthor } from '../hooks/common'
import { autoTranslate, autoTranslatedField, plainRow } from '../lib/translate'
import { alertStaff, kickPush, queuePush } from '../lib/push/server'

export const Articles: CollectionConfig = {
  slug: 'articles',
  labels: { singular: 'News Article', plural: 'News Articles (Khabrein)' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', 'articleType', 'author', '_status', 'reviewStatus', 'publishedAt', 'views'],
    group: '📰 Newsroom (Khabar)',
    listSearchableFields: ['title', 'slug', 'excerpt'],
    preview: (doc: any) => (doc?.slug ? `/preview/articles/${doc.slug}` : null),
  },
  access: {
    read: publishedNowOrStaff,
    readVersions: staffOnly,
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
    beforeValidate: [
      async ({ data, req }) => {
        if (!data) return data
        // Columnists write columns by default
        if (!data.articleType && hasRole(req.user, 'columnist')) data.articleType = 'column'
        // Column / opinion without a category → the "विचार" (opinion) category
        if (!data.category && data.articleType && data.articleType !== 'news') {
          const res = await req.payload.find({
            collection: 'categories',
            where: { slug: { equals: 'opinion' } },
            limit: 1,
            depth: 0,
            req,
          })
          if (res.docs[0]) data.category = res.docs[0].id
        }
        // Summary from the first lines of the story when left empty (on publish, not while typing)
        if (!data.excerpt && data.content && data._status === 'published') {
          try {
            const text = convertLexicalToPlaintext({ data: data.content }).replace(/\s+/g, ' ').trim()
            if (text) data.excerpt = text.length > 220 ? `${text.slice(0, 217).replace(/\s+\S*$/, '')}…` : text
          } catch {
            /* ignore */
          }
        }
        return data
      },
    ],
    beforeChange: [
      setAuthor,
      ({ data, originalDoc, req }) => {
        const user = req.user
        if (!user) return data
        if (needsReview(user)) {
          // Columnist / guest: work goes live only after an editor approves it
          // also blocks "Publish changes" on a story that is already live
          if (data._status === 'published') {
            throw new APIError(
              'Aap seedhe publish nahi kar sakte. Sidebar mein Review = "📤 Editor ko bhejein" chunkar "Save Draft" dabayein — Editor jaanchkar publish karenge.',
              403,
              undefined,
              true,
            )
          }
          if (data.reviewStatus === 'changes' || data.reviewStatus === 'approved') {
            if (originalDoc?.reviewStatus !== data.reviewStatus) data.reviewStatus = originalDoc?.reviewStatus || 'writing'
          }
        } else if (data._status === 'published') {
          // An editor/reporter published it: anything that was in review is now approved
          if (data.reviewStatus || originalDoc?.reviewStatus) data.reviewStatus = 'approved'
        }
        return data
      },
      populatePublishedAt,
      ({ data, originalDoc }) => {
        const old = originalDoc?.slug
        const wasLive = originalDoc?._status === 'published' || Boolean(originalDoc?.publishedAt)
        if (old && data.slug && data.slug !== old && wasLive) {
          const list: string[] = Array.isArray(originalDoc?.previousSlugs) ? originalDoc.previousSlugs : []
          data.previousSlugs = [...new Set([...list, old])].filter((x) => x !== data.slug).slice(-10)
        }
        return data
      },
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
      // 🔔 push notification on first publish (if chosen, or automatically for breaking news)
      async ({ doc, req, context }) => {
        if (context?.skipPush || doc._status !== 'published' || doc.pushSentAt) return doc
        if (doc.publishedAt && Date.parse(doc.publishedAt) > Date.now() + 60_000) return doc // scheduled for later
        let want = Boolean(doc.sendPush)
        if (!want && doc.isBreaking) {
          const g: any = await req.payload.findGlobal({ slug: 'push-settings', overrideAccess: true, depth: 0 }).catch(() => null)
          want = g?.autoBreaking !== false
        }
        if (!want) return doc
        try {
          const catId = typeof doc.category === 'object' ? doc.category?.id : doc.category
          const cat: any = catId ? await req.payload.findByID({ collection: 'categories', id: catId, depth: 0, overrideAccess: true }).catch(() => null) : null
          const path = `/${cat?.slug || 'news'}/${doc.slug}`
          const hero = typeof doc.heroImage === 'object' ? doc.heroImage : null
          const site = (process.env.SITE_URL || '').replace(/\/$/, '')
          await queuePush(req.payload, {
            audience: 'all',
            title: `${doc.isBreaking ? '🔴 ' : ''}${doc.title}`,
            body: doc.excerpt || undefined,
            url: path,
            urlEn: `/en${path}`,
            image: hero?.filename ? `${site}/img/800/${encodeURIComponent(hero.filename)}` : undefined,
            tag: `a${doc.id}`,
            article: doc.id,
          })
          // mark as sent straight in the database (a normal save would create a new version)
          const db = (req.payload.db as any).drizzle
          const now = new Date().toISOString()
          await db.run(sql`UPDATE articles SET push_sent_at = ${now} WHERE id = ${doc.id}`)
          await db.run(sql`UPDATE _articles_v SET version_push_sent_at = ${now} WHERE parent_id = ${doc.id} AND latest = 1`)
          await kickPush(req.payload)
        } catch (err) {
          req.payload.logger.error({ err, msg: 'push queue failed' })
        }
        return doc
      },
      // 📣 link to official Telegram / WhatsApp channels & groups (Audience → Channel / Group auto-post).
      // Each article goes to each channel only once (relay_log), so later edits don't re-post.
      async ({ doc, previousDoc, req, context }) => {
        if (context?.skipRelay || doc._status !== 'published') return doc
        if (previousDoc?._status === 'published') return doc // only on the first publish, not on later edits
        if (doc.publishedAt && Date.parse(doc.publishedAt) > Date.now() + 60_000) return doc // scheduled for later
        await relayInBackground(req.payload, doc)
        return doc
      },
      // staff alert when a columnist / guest sends a story for review
      async ({ doc, previousDoc, req }) => {
        if (doc.reviewStatus === 'submitted' && previousDoc?.reviewStatus !== 'submitted') {
          const who = typeof doc.author === 'object' ? doc.author?.name : ''
          await alertStaff(req.payload, { title: `📤 Review: ${doc.title || 'Naya lekh'}`, body: who ? `${who} ne bheja` : undefined, url: `/admin/collections/articles/${doc.id}`, tag: `r${doc.id}` })
        }
        return doc
      },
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
    cityEndpoint,
    studioEndpoint,
    {
      // POST /api/articles/:id/view — cheap view counter for Trending (no new version created)
      path: '/:id/view',
      method: 'post',
      handler: async (req) => {
        const id = Number(req.routeParams?.id)
        if (!Number.isInteger(id) || id <= 0) return Response.json({ ok: false }, { status: 400 })
        if (!countThisView(req as any, `articles:${id}`)) return Response.json({ ok: true })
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
      label: 'Headline (शीर्षक)',
      admin: { description: 'Saaf aur sach headline — clickbait/jhoothi headline se Google aur AdSense dono rokte hain.' },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: '✍️ Khabar',
          description: 'Sirf ye 3 cheezein zaroori hain: photo, khabar aur sidebar mein category. Baaki sab apne aap ban jaata hai.',
          fields: [
            {
              name: 'heroImage',
              type: 'upload',
              relationTo: 'media',
              required: true,
              label: 'Main photo',
              admin: { description: 'Kam se kam 1200px chaudi (Google Discover). Upload hote hi apne aap chhoti (compress) ho jaati hai.' },
            },
            {
              name: 'content',
              type: 'richText',
              required: true,
              localized: true,
              label: 'Poori khabar',
              editor: lexicalEditor({
                features: ({ defaultFeatures }) => [...defaultFeatures, BlocksFeature({ blocks: [EmbedBlock, SliderBlock] })],
              }),
            },
            {
              name: 'excerpt',
              type: 'textarea',
              localized: true,
              maxLength: 300,
              label: 'Summary (1–2 line) — optional',
              admin: { description: 'Khaali chhodenge to khabar ki pehli 2 line se apne aap ban jaayegi.' },
            },
          ],
        },
        {
          label: '➕ Extra (optional)',
          fields: [
            {
              name: 'videoUrl',
              type: 'text',
              label: 'Top video',
              admin: { description: 'YouTube/Shorts link — photo ki jagah upar video dikhega.' },
            },
            {
              name: 'highlights',
              type: 'array',
              label: 'Key points (bullet summary)',
              maxRows: 5,
              fields: [{ name: 'point', type: 'text', required: true, localized: true }],
            },
            {
              name: 'gallery',
              type: 'array',
              label: '📸 Photo gallery (aur tasveerein — khabar ke neeche slide hongi)',
              labels: { singular: 'Photo', plural: 'Photos' },
              maxRows: 15,
              admin: { initCollapsed: true, description: 'Sirf apni ya anumati wali tasveerein. Har photo ke saath chhota caption likhein.' },
              fields: [
                { name: 'image', type: 'upload', relationTo: 'media', required: true },
                { name: 'caption', type: 'text', maxLength: 200 },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'location',
                  type: 'text',
                  localized: true,
                  label: 'Dateline (jagah)',
                  admin: { width: '33%', description: 'Jaise "नई दिल्ली"' },
                },
                { name: 'sourceName', type: 'text', label: 'Source', admin: { width: '33%', description: 'Jaise "ANI", "BCCI"' } },
                { name: 'sourceUrl', type: 'text', label: 'Source link', admin: { width: '33%' } },
              ],
            },
            {
              name: 'aiAssisted',
              type: 'checkbox',
              defaultValue: false,
              label: '🤖 AI sahayta se taiyaar (khabar ke neeche paardarshita line dikhegi)',
              admin: { description: 'AI News Desk se bani khabar par apne aap lagta hai.' },
            },
            {
              type: 'collapsible',
              label: '✅ Fact check (sirf tab bharein jab ye khabar kisi daave ki jaanch ho)',
              admin: { initCollapsed: true },
              fields: [
                {
                  name: 'factClaim',
                  type: 'textarea',
                  maxLength: 400,
                  label: 'Daava (jo viral hai / jo kaha gaya)',
                  admin: { description: 'Ek-do line mein, jaisa daava kiya gaya. Jaise: "Raipur mein kal se sabhi school 10 din band rahenge"' },
                },
                {
                  name: 'factVerdict',
                  type: 'select',
                  label: 'Hamari jaanch ka nateeja',
                  options: [
                    { label: '✅ Sahi (True)', value: 'true' },
                    { label: '🟡 Aadha sach (Partly true)', value: 'partly' },
                    { label: '🟠 Bhraamak (Misleading)', value: 'misleading' },
                    { label: '❌ Galat / Farzi (False)', value: 'false' },
                    { label: '❔ Pushti nahi hui (Unverified)', value: 'unverified' },
                  ],
                  admin: { description: 'Daava + nateeja dono bharne par khabar "Fact Check" page par aati hai aur upar nateeje ka label dikhta hai. Khabar mein saboot ke link zaroor dein.' },
                },
              ],
            },
          ],
        },
        {
          label: '⚖️ Niyam',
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
        { label: '🔎 SEO', fields: [seoField] },
      ],
    },
    // ---------- Sidebar ----------
    {
      name: 'articleType',
      type: 'select',
      label: 'Lekh ka prakar',
      defaultValue: 'news',
      admin: { position: 'sidebar' },
      options: [
        { label: '📰 Khabar (News)', value: 'news' },
        { label: '🖋️ Stambh (Column)', value: 'column' },
        { label: '💬 Vichaar (Opinion)', value: 'opinion' },
      ],
    },
    {
      name: 'column',
      type: 'relationship',
      relationTo: 'columns',
      label: 'Kaunsa stambh',
      admin: { position: 'sidebar', condition: (_, s) => s?.articleType === 'column' },
      // A columnist sees only their own column(s)
      filterOptions: ({ req }) => (needsReview(req.user) ? { columnist: { equals: req.user!.id } } : true),
    },
    {
      name: 'category',
      type: 'relationship',
      relationTo: 'categories',
      required: true,
      index: true,
      label: 'Category',
      admin: { position: 'sidebar', description: 'Column/Opinion mein khaali chhodenge to "विचार" category lag jaayegi.' },
    },
    {
      name: 'reviewStatus',
      type: 'select',
      label: 'Review (Editor ki manzoori)',
      admin: {
        position: 'sidebar',
        description: 'Columnist/Guest: likhkar "Editor ko bhejein" chunein aur Save karein. Editor jaanchkar publish karenge.',
      },
      options: [
        { label: '✏️ Likh rahe hain', value: 'writing' },
        { label: '📤 Editor ko bhejein', value: 'submitted' },
        { label: '↩️ Sudhaar chahiye', value: 'changes' },
        { label: '✅ Manzoor', value: 'approved' },
      ],
    },
    {
      name: 'reviewNote',
      type: 'textarea',
      label: 'Editor ka note',
      access: { update: ({ req: { user } }) => hasRole(user, 'admin', 'editor') },
      admin: { position: 'sidebar', condition: (d) => Boolean(d?.reviewNote) || d?.reviewStatus === 'changes' },
    },
    {
      name: 'publishedAt',
      type: 'date',
      index: true,
      label: 'Publish samay',
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayAndTime' },
        description: 'Khaali = publish karte hi abhi ka samay.',
      },
    },
    {
      type: 'collapsible',
      label: 'Homepage par jagah',
      admin: { position: 'sidebar', initCollapsed: false },
      fields: [
        {
          name: 'isBreaking',
          type: 'checkbox',
          defaultValue: false,
          label: '🔴 Breaking (ticker, 24 ghante)',
          access: { create: ({ req: { user } }) => canPublish(user), update: ({ req: { user } }) => canPublish(user) },
        },
        {
          name: 'isFeatured',
          type: 'checkbox',
          defaultValue: false,
          label: '⭐ Homepage top story',
          access: { create: ({ req: { user } }) => canPublish(user), update: ({ req: { user } }) => canPublish(user) },
        },
        {
          name: 'isTrending',
          type: 'checkbox',
          defaultValue: false,
          label: '🔥 Trending mein pin',
          access: { create: ({ req: { user } }) => canPublish(user), update: ({ req: { user } }) => canPublish(user) },
        },
        {
          name: 'sendPush',
          type: 'checkbox',
          defaultValue: false,
          label: '🔔 Publish hote hi sabko push notification bhejein',
          admin: { description: 'Breaking khabar par apne aap jaata hai (Push & Alerts settings). Ek khabar par ek hi baar.' },
          access: { create: ({ req: { user } }) => canPublish(user), update: ({ req: { user } }) => canPublish(user) },
        },
        {
          name: 'pushSentAt',
          type: 'date',
          label: 'Notification bheja gaya',
          admin: { readOnly: true, condition: (d) => Boolean(d?.pushSentAt), date: { pickerAppearance: 'dayAndTime' } },
          access: { create: () => false, update: () => false },
        },
      ],
    },
    {
      name: 'tags',
      type: 'relationship',
      relationTo: 'tags',
      hasMany: true,
      admin: { position: 'sidebar' },
    },
    slugField('title'),
    {
      // Old URLs of this story (slug changed after publishing) → they redirect here
      name: 'previousSlugs',
      type: 'text',
      hasMany: true,
      label: 'Purane URL slug (apne aap)',
      admin: { position: 'sidebar', readOnly: true, condition: (d) => Array.isArray(d?.previousSlugs) && d.previousSlugs.length > 0 },
    },
    {
      name: 'author',
      type: 'relationship',
      relationTo: 'users',
      label: 'Lekhak',
      access: {
        create: ({ req: { user } }) => hasRole(user, 'admin', 'editor'),
        update: ({ req: { user } }) => hasRole(user, 'admin', 'editor'),
      },
      admin: { position: 'sidebar', description: 'Khaali = jo likh raha hai wahi.' },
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
