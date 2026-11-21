import type { CollectionConfig } from 'payload'
import { isActiveUser, isEditorOrAdmin, publishedOrStaff, staffOnly } from '../access'
import { resolveSlider } from '../lib/sliderResolve'

export const SLIDER_PLACES = [
  { label: 'Homepage — sabse upar (top stories se pehle)', value: 'home-top' },
  { label: 'Homepage — Reels ke baad', value: 'home-middle' },
  { label: 'Category page — upar', value: 'category-top' },
  { label: 'Har khabar ke neeche (Related se pehle)', value: 'article-bottom' },
  { label: 'Stambh (Columns) page — upar', value: 'columns-top' },
]

const siteOrigin = (req: any) => {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, '')
  const host = req?.headers?.get?.('host') || 'localhost:3000'
  const proto = req?.headers?.get?.('x-forwarded-proto') || (host.startsWith('localhost') ? 'http' : 'https')
  return `${proto}://${host}`
}

/**
 * Slider Studio: animated sliders for any page. Edit on the left, see it live on the right
 * (desktop / tablet / mobile). Publish → it appears in the chosen places on the site.
 */
export const Sliders: CollectionConfig = {
  slug: 'sliders',
  labels: { singular: 'Slider', plural: 'Slider Studio' },
  admin: {
    useAsTitle: 'name',
    group: '🎨 Site Design',
    defaultColumns: ['name', 'source', 'effect', 'placements', '_status', 'updatedAt'],
    description:
      'Naya slider banayein → slides jodein → Design chunein → "Kahan dikhe" mein jagah chunein → Publish. Upar "Live Preview" dabakar desktop/mobile par turant dekhein. Kisi bhi Page ya khabar ke beech lagane ke liye editor mein "/" dabakar "Slider" block chunein.',
    livePreview: {
      url: ({ data, req, locale }: any) =>
        data?.id ? `${siteOrigin(req)}/slider-preview/${data.id}?locale=${locale?.code || 'hi'}` : `${siteOrigin(req)}/slider-preview/new`,
      breakpoints: [
        { label: 'Mobile', name: 'mobile', width: 390, height: 780 },
        { label: 'Tablet', name: 'tablet', width: 820, height: 1000 },
        { label: 'Desktop', name: 'desktop', width: 1366, height: 820 },
      ],
    },
    preview: (doc: any) => (doc?.id ? `/slider-preview/${doc.id}` : null),
  },
  access: { read: publishedOrStaff, readVersions: staffOnly, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isEditorOrAdmin },
  versions: { drafts: { autosave: { interval: 1500 } }, maxPerDoc: 15 },
  defaultSort: 'order',
  endpoints: [
    {
      // POST /api/sliders/resolve — live preview: form data in, ready-to-show slider out
      path: '/resolve',
      method: 'post',
      handler: async (req) => {
        if (!isActiveUser(req.user)) return Response.json({ error: 'Not allowed' }, { status: 403 })
        let body: any = {}
        try {
          body = typeof (req as any).json === 'function' ? await (req as any).json() : (req as any).data
        } catch {
          body = {}
        }
        const lang = body?.locale === 'en' ? 'en' : 'hi'
        const slider = await resolveSlider(req.payload, body?.data || {}, lang, req, { preview: true })
        return Response.json({ slider })
      },
    },
  ],
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      label: 'Slider ka naam (sirf aapke liye)',
      admin: { description: 'Jaise "Homepage hero", "Diwali offer", "Cricket special"' },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: '🎞️ Slides',
          fields: [
            {
              name: 'source',
              type: 'select',
              defaultValue: 'manual',
              label: 'Slides kahan se aayein',
              options: [
                { label: '✋ Khud banayein (photo/video + text + button)', value: 'manual' },
                { label: '⚡ Taaza khabrein (apne aap)', value: 'latest' },
                { label: '⭐ Top stories (Featured, apne aap)', value: 'featured' },
                { label: '🔥 Trending (sabse zyada padhi, apne aap)', value: 'trending' },
                { label: '🗂️ Ek category ki khabrein (apne aap)', value: 'category' },
              ],
            },
            {
              type: 'row',
              admin: { condition: (_, s) => Boolean(s?.source) && s?.source !== 'manual' },
              fields: [
                { name: 'count', type: 'number', defaultValue: 5, min: 2, max: 10, label: 'Kitni slides', admin: { width: '50%' } },
                {
                  name: 'category',
                  type: 'relationship',
                  relationTo: 'categories',
                  label: 'Category',
                  admin: { width: '50%', condition: (_, s) => s?.source === 'category' },
                },
              ],
            },
            {
              name: 'slides',
              type: 'array',
              label: 'Slides',
              maxRows: 12,
              labels: { singular: 'Slide', plural: 'Slides' },
              admin: {
                condition: (_, s) => !s?.source || s?.source === 'manual',
                initCollapsed: false,
                description: 'Kheench kar (drag) kram badlein. Photo 1600×900 ya badi achhi rahegi.',
              },
              fields: [
                {
                  name: 'kind',
                  type: 'select',
                  defaultValue: 'custom',
                  label: 'Slide ka prakar',
                  options: [
                    { label: 'Apni photo / video', value: 'custom' },
                    { label: 'Kisi khabar se (photo, headline, link apne aap)', value: 'article' },
                  ],
                },
                {
                  name: 'article',
                  type: 'relationship',
                  relationTo: 'articles',
                  label: 'Khabar chunein',
                  admin: { condition: (_, s) => s?.kind === 'article' },
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'image',
                      type: 'upload',
                      relationTo: 'media',
                      label: 'Photo',
                      admin: { width: '50%', description: 'Khabar wali slide mein khaali = khabar ki photo' },
                    },
                    {
                      name: 'mobileImage',
                      type: 'upload',
                      relationTo: 'media',
                      label: 'Mobile photo (optional)',
                      admin: { width: '50%', condition: (_, s) => s?.kind !== 'article', description: 'Seedhi (4:5) photo mobile par behtar' },
                    },
                  ],
                },
                {
                  name: 'video',
                  type: 'upload',
                  relationTo: 'media',
                  label: 'Background video (optional, MP4, 10 sec tak)',
                  filterOptions: { mimeType: { contains: 'video' } },
                  admin: { condition: (_, s) => s?.kind !== 'article' },
                },
                {
                  type: 'row',
                  fields: [
                    { name: 'badge', type: 'text', localized: true, label: 'Badge', admin: { width: '30%', description: 'Jaise "BREAKING", "NEW"' } },
                    { name: 'title', type: 'text', localized: true, label: 'Heading', admin: { width: '70%' } },
                  ],
                },
                { name: 'text', type: 'textarea', localized: true, maxLength: 220, label: 'Chhota text' },
                {
                  type: 'row',
                  fields: [
                    { name: 'buttonText', type: 'text', localized: true, label: 'Button', admin: { width: '25%' } },
                    { name: 'buttonLink', type: 'text', label: 'Button link', admin: { width: '25%', description: 'Button na ho to puri slide isi link par' } },
                    { name: 'button2Text', type: 'text', localized: true, label: 'Doosra button', admin: { width: '25%' } },
                    { name: 'button2Link', type: 'text', label: 'Doosra link', admin: { width: '25%' } },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: '🎨 Design',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'effect',
                  type: 'select',
                  defaultValue: 'slide',
                  label: 'Animation',
                  admin: { width: '50%' },
                  options: [
                    { label: '➡️ Slide (khiskna)', value: 'slide' },
                    { label: '🌫️ Fade (dheere badalna)', value: 'fade' },
                    { label: '🎥 Ken Burns (zoom + fade, cinematic)', value: 'kenburns' },
                    { label: '🃏 3D Cards (coverflow)', value: 'cards' },
                  ],
                },
                {
                  name: 'textAnim',
                  type: 'select',
                  defaultValue: 'rise',
                  label: 'Text animation',
                  admin: { width: '50%' },
                  options: [
                    { label: 'Neeche se upar (rise)', value: 'rise' },
                    { label: 'Fade', value: 'fade' },
                    { label: 'Zoom', value: 'zoom' },
                    { label: 'Koi nahi', value: 'none' },
                  ],
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'aspect',
                  type: 'select',
                  defaultValue: 'video',
                  label: 'Desktop size',
                  admin: { width: '50%' },
                  options: [
                    { label: 'Wide 21:9', value: 'wide' },
                    { label: 'Banner 3:1 (patla)', value: 'banner' },
                    { label: 'Video 16:9', value: 'video' },
                    { label: 'Classic 4:3', value: 'classic' },
                    { label: 'Hero (screen ka 75%)', value: 'hero' },
                  ],
                },
                {
                  name: 'mAspect',
                  type: 'select',
                  defaultValue: 'portrait',
                  label: 'Mobile size',
                  admin: { width: '50%' },
                  options: [
                    { label: 'Portrait 4:5', value: 'portrait' },
                    { label: 'Square 1:1', value: 'square' },
                    { label: 'Video 16:9', value: 'video' },
                    { label: 'Story 9:16 (poori screen)', value: 'story' },
                  ],
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'textPos',
                  type: 'select',
                  defaultValue: 'bottom-left',
                  label: 'Text kahan',
                  admin: { width: '50%' },
                  options: [
                    { label: 'Neeche baayein', value: 'bottom-left' },
                    { label: 'Neeche beech mein', value: 'bottom-center' },
                    { label: 'Beech mein', value: 'center' },
                    { label: 'Baayein beech', value: 'middle-left' },
                  ],
                },
                {
                  name: 'overlay',
                  type: 'select',
                  defaultValue: 'gradient',
                  label: 'Photo par parat (text saaf padhne ke liye)',
                  admin: { width: '50%' },
                  options: [
                    { label: 'Neeche gehra gradient', value: 'gradient' },
                    { label: 'Brand (neela-laal)', value: 'brand' },
                    { label: 'Gehra', value: 'dark' },
                    { label: 'Halka', value: 'soft' },
                    { label: 'Koi nahi', value: 'none' },
                  ],
                },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'interval', type: 'number', defaultValue: 5, min: 2, max: 20, label: 'Har slide (second)', admin: { width: '33%' } },
                { name: 'speed', type: 'number', defaultValue: 700, min: 200, max: 2000, label: 'Animation speed (ms)', admin: { width: '33%' } },
                { name: 'accent', type: 'text', defaultValue: '#e1262d', label: 'Button / badge rang (hex)', admin: { width: '33%' } },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'autoplay', type: 'checkbox', defaultValue: true, label: 'Apne aap chale', admin: { width: '25%' } },
                { name: 'loop', type: 'checkbox', defaultValue: true, label: 'Ghoomta rahe (loop)', admin: { width: '25%' } },
                { name: 'pauseOnHover', type: 'checkbox', defaultValue: true, label: 'Mouse par ruke', admin: { width: '25%' } },
                { name: 'rounded', type: 'checkbox', defaultValue: true, label: 'Gol kone', admin: { width: '25%' } },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'arrows', type: 'checkbox', defaultValue: true, label: 'Teer (‹ ›)', admin: { width: '20%' } },
                { name: 'dots', type: 'checkbox', defaultValue: true, label: 'Dots', admin: { width: '20%' } },
                { name: 'progress', type: 'checkbox', defaultValue: true, label: 'Progress bar', admin: { width: '20%' } },
                { name: 'thumbs', type: 'checkbox', defaultValue: false, label: 'Thumbnails', admin: { width: '20%' } },
                { name: 'counter', type: 'checkbox', defaultValue: false, label: 'Ginti (2 / 5)', admin: { width: '20%' } },
              ],
            },
          ],
        },
        {
          label: '📍 Kahan dikhe',
          fields: [
            {
              name: 'placements',
              type: 'select',
              hasMany: true,
              label: 'Site par jagah',
              admin: {
                description:
                  'Ek se zyada jagah chun sakte hain. Kisi bhi Page ya khabar ke andar lagane ke liye editor mein "Slider" block use karein (yahan kuch chunna zaroori nahi).',
              },
              options: SLIDER_PLACES,
            },
            {
              name: 'categories',
              type: 'relationship',
              relationTo: 'categories',
              hasMany: true,
              label: 'Sirf in categories mein (khaali = sab mein)',
              admin: { condition: (_, s) => Array.isArray(s?.placements) && (s.placements.includes('category-top') || s.placements.includes('article-bottom')) },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'language',
                  type: 'select',
                  defaultValue: 'both',
                  label: 'Bhasha',
                  admin: { width: '33%' },
                  options: [
                    { label: 'Dono (हिंदी + EN)', value: 'both' },
                    { label: 'Sirf हिंदी', value: 'hi' },
                    { label: 'Sirf English', value: 'en' },
                  ],
                },
                { name: 'startDate', type: 'date', label: 'Kab se', admin: { width: '33%', date: { pickerAppearance: 'dayAndTime' } } },
                { name: 'endDate', type: 'date', label: 'Kab tak', admin: { width: '33%', date: { pickerAppearance: 'dayAndTime' } } },
              ],
            },
          ],
        },
      ],
    },
    { name: 'order', type: 'number', defaultValue: 10, label: 'Kram (ek jagah kai slider hon to chhota number pehle)', admin: { position: 'sidebar' } },
  ],
}
