import { APIError, type CollectionConfig } from 'payload'
import { sql } from '@payloadcms/db-d1-sqlite'
import { isEditorOrAdmin } from '../access'
import { fitsSize, PLACEMENTS, placementOptions, sizeList, type PlacementKey } from '../lib/adSizes'

const SIZE_GUIDE = [
  'AD SIZES (pixel, chaudai × unchai) — image bilkul isi size mein banayein (ya 2× retina):',
  '• Header: Desktop 970×250 / 970×90 / 728×90 · Mobile 320×100 / 320×50',
  '• Sidebar upar: 300×250 / 336×280 · Sidebar sticky: 300×600 / 300×250',
  '• Khabar ke beech / ant: Desktop 728×90 / 300×250 / 336×280 · Mobile 300×250 / 336×280 / 320×100',
  '• News list ke beech: Desktop 728×90 / 970×90 · Mobile 300×250 / 320×100',
  '• Footer: Desktop 970×90 / 728×90 · Mobile 320×100 / 320×50 · Mobile sticky: 320×50 / 320×100',
  'Format: JPG / PNG / WebP / GIF, 150 KB se kam. Upload par apne aap WebP mein compress ho jaata hai.',
].join('\n')

const idOf = (v: any) => (v && typeof v === 'object' ? v.id : v)

/**
 * Direct (self-sold) ads. A live direct ad always wins over AdSense in the same spot;
 * when none is running, the AdSense unit from Site Settings is shown (if enabled).
 */
export const Ads: CollectionConfig = {
  slug: 'ads',
  labels: { singular: 'Advertisement', plural: 'Advertisements (Apne Ads)' },
  admin: {
    useAsTitle: 'name',
    group: 'Advertising',
    defaultColumns: ['name', 'advertiser', 'placements', 'active', 'startDate', 'endDate', 'impressions', 'clicks'],
    description: SIZE_GUIDE,
  },
  access: { read: isEditorOrAdmin, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isEditorOrAdmin },
  defaultSort: '-createdAt',
  hooks: {
    beforeValidate: [
      async ({ data, req, originalDoc }) => {
        const d = { ...originalDoc, ...data }
        const placements: PlacementKey[] = d.placements || []
        if (!placements.length) return data
        const check = async (mediaRef: any, kind: 'desktop' | 'mobile') => {
          const id = idOf(mediaRef)
          if (!id) return
          const m: any = await req.payload.findByID({ collection: 'media', id, depth: 0, req })
          if (!m?.width || !m?.height) return
          for (const p of placements) {
            const sizes = PLACEMENTS[p][kind]
            if (!sizes.length) continue
            if (!fitsSize(m.width, m.height, sizes)) {
              throw new APIError(
                `"${PLACEMENTS[p].label}" ke liye ${kind === 'desktop' ? 'Desktop' : 'Mobile'} image ${m.width}×${m.height} hai. ` +
                  `Sahi size: ${sizeList(sizes)} (ya inka 2×).`,
                400,
                undefined,
                true,
              )
            }
          }
        }
        await check(d.desktopImage, 'desktop')
        await check(d.mobileImage, 'mobile')
        return data
      },
    ],
  },
  endpoints: [
    {
      // GET /api/ads/:id/click → counts the click and sends the visitor to the advertiser
      path: '/:id/click',
      method: 'get',
      handler: async (req) => {
        const id = Number(req.routeParams?.id)
        if (!Number.isInteger(id) || id <= 0) return new Response('Bad request', { status: 400 })
        const res = await req.payload.find({
          collection: 'ads',
          where: { id: { equals: id } },
          limit: 1,
          depth: 0,
          overrideAccess: true,
          select: { url: true },
        })
        const url = (res.docs[0] as any)?.url
        if (!url || !/^https?:\/\//i.test(url)) return new Response('Not found', { status: 404 })
        try {
          await (req.payload.db as any).drizzle.run(sql`UPDATE ads SET clicks = COALESCE(clicks, 0) + 1 WHERE id = ${id}`)
        } catch {
          /* counting must never block the redirect */
        }
        return new Response(null, { status: 302, headers: { Location: url, 'Cache-Control': 'no-store' } })
      },
    },
    {
      // POST /api/ads/:id/view?n=10 — sampled impression beacon (1 in 10 views reports 10)
      path: '/:id/view',
      method: 'post',
      handler: async (req) => {
        const id = Number(req.routeParams?.id)
        const n = Math.min(20, Math.max(1, Number(new URL(req.url || 'http://x').searchParams.get('n')) || 1))
        if (!Number.isInteger(id) || id <= 0) return Response.json({ ok: false }, { status: 400 })
        try {
          await (req.payload.db as any).drizzle.run(
            sql`UPDATE ads SET impressions = COALESCE(impressions, 0) + ${n} WHERE id = ${id}`,
          )
        } catch {
          /* ignore */
        }
        return Response.json({ ok: true })
      },
    },
  ],
  fields: [
    { name: 'name', type: 'text', required: true, label: 'Ad ka naam (sirf aapke liye)' },
    {
      type: 'row',
      fields: [
        { name: 'advertiser', type: 'text', label: 'Advertiser / Company', admin: { width: '50%' } },
        { name: 'contact', type: 'text', label: 'Advertiser contact', admin: { width: '50%' } },
      ],
    },
    {
      name: 'placements',
      type: 'select',
      hasMany: true,
      required: true,
      label: 'Ad kahan dikhega',
      options: placementOptions,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'desktopImage',
          type: 'upload',
          relationTo: 'media',
          required: true,
          label: 'Desktop image',
          admin: { width: '50%', description: 'Upar diye size mein' },
        },
        {
          name: 'mobileImage',
          type: 'upload',
          relationTo: 'media',
          label: 'Mobile image (optional)',
          admin: { width: '50%', description: 'Khaali chhodne par mobile par desktop image dikhegi (agar size fit ho)' },
        },
      ],
    },
    {
      name: 'url',
      type: 'text',
      required: true,
      label: 'Click karne par kahan jaaye (https://...)',
      validate: (v: unknown) => (typeof v === 'string' && /^https?:\/\/\S+$/i.test(v) ? true : 'Poora link likhein, https:// se shuru'),
    },
    { name: 'altText', type: 'text', label: 'Ad ka text (accessibility / jab image na khule)' },
    {
      name: 'language',
      type: 'select',
      defaultValue: 'all',
      options: [
        { label: 'Dono bhasha', value: 'all' },
        { label: 'Sirf Hindi site', value: 'hi' },
        { label: 'Sirf English site', value: 'en' },
      ],
    },
    {
      name: 'categories',
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
      label: 'Sirf in categories mein (khaali = poori site)',
    },
    // ---- sidebar ----
    { name: 'active', type: 'checkbox', defaultValue: true, label: '✅ Chalu', admin: { position: 'sidebar' } },
    {
      name: 'startDate',
      type: 'date',
      label: 'Shuru',
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } },
    },
    {
      name: 'endDate',
      type: 'date',
      label: 'Khatam (khaali = jab tak band na karein)',
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } },
    },
    {
      name: 'weight',
      type: 'number',
      defaultValue: 1,
      min: 1,
      max: 10,
      label: 'Priority (1–10)',
      admin: { position: 'sidebar', description: 'Ek jagah kai ads hon to zyada number wala zyada baar dikhega' },
    },
    {
      name: 'impressions',
      type: 'number',
      defaultValue: 0,
      access: { create: () => false, update: () => false },
      admin: { position: 'sidebar', readOnly: true, description: 'Lagbhag kitni baar dikha' },
    },
    {
      name: 'clicks',
      type: 'number',
      defaultValue: 0,
      access: { create: () => false, update: () => false },
      admin: { position: 'sidebar', readOnly: true },
    },
    { name: 'notes', type: 'textarea', label: 'Notes (rate, invoice no. wagairah)' },
  ],
}
