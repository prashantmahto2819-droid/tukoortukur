import type { CollectionConfig } from 'payload'
import { hasRole, isAdmin, isEditorOrAdmin } from '../access'


/**
 * 🎓 Jobs, results, admit cards and exam dates (the /jobs page).
 * Every entry must link to the OFFICIAL notice (department / commission site) — never to a middleman.
 */
export const Notices: CollectionConfig = {
  slug: 'notices',
  labels: { singular: 'Naukri / Result', plural: 'Naukri, Result, Admit card' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'kind', 'org', 'lastDate', 'active'],
    group: '📰 Newsroom (Khabar)',
    description:
      'Bharti, result, admit card aur pariksha ki tareekh. Sirf ADHIKARIK notice ka link dein (vibhag / aayog ki site). Antim tithi nikal jaane par entry apne aap "purani" list mein chali jaati hai.',
  },
  access: { read: () => true, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isAdmin },
  defaultSort: '-createdAt',
  endpoints: [
    {
      // POST /api/notices/sync — pull new official notices now (editors)
      path: '/sync',
      method: 'post',
      handler: async (req) => {
        if (!hasRole(req.user as any, 'admin', 'editor')) return Response.json({ error: 'Anumati nahi' }, { status: 403 })
        const { syncNotices } = await import('../lib/notices')
        return Response.json((await syncNotices(req.payload, true)) || { added: 0, sources: 0 })
      },
    },
  ],
  fields: [
    { name: 'title', type: 'text', required: true, label: 'Sheershak (jaise: CGPSC राज्य सेवा परीक्षा 2026 — 246 पद)', maxLength: 160 },
    {
      type: 'row',
      fields: [
        {
          name: 'kind',
          type: 'select',
          required: true,
          defaultValue: 'job',
          index: true,
          label: 'Prakaar',
          admin: { width: '25%' },
          options: [
            { label: '💼 Bharti / Naukri', value: 'job' },
            { label: '📊 Result', value: 'result' },
            { label: '🎫 Admit card', value: 'admit' },
            { label: '🗓️ Pariksha / Tithi', value: 'exam' },
            { label: '🎓 Pravesh (Admission)', value: 'admission' },
          ],
        },
        { name: 'org', type: 'text', required: true, label: 'Sanstha (CGPSC, Vyapam, SSC…)', admin: { width: '25%' } },
        {
          name: 'scope',
          type: 'select',
          defaultValue: 'cg',
          label: 'Kshetra',
          admin: { width: '25%' },
          options: [
            { label: 'Chhattisgarh', value: 'cg' },
            { label: 'Kendra / Desh', value: 'national' },
          ],
        },
        { name: 'active', type: 'checkbox', defaultValue: true, label: '🟢 Dikhe', admin: { width: '25%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'posts', type: 'number', min: 0, label: 'Kul pad (ho to)', admin: { width: '25%' } },
        { name: 'qualification', type: 'text', label: 'Yogyata (chhota)', maxLength: 120, admin: { width: '35%' } },
        { name: 'startDate', type: 'date', label: 'Aavedan shuru', admin: { width: '20%', date: { pickerAppearance: 'dayOnly', displayFormat: 'd MMM yyyy' } } },
        { name: 'lastDate', type: 'date', index: true, label: 'Antim tithi / Pariksha tithi', admin: { width: '20%', date: { pickerAppearance: 'dayOnly', displayFormat: 'd MMM yyyy' } } },
      ],
    },
    {
      name: 'link',
      type: 'text',
      required: true,
      label: 'Adhikarik notice / aavedan ka link',
      validate: (v: unknown) => (/^https:\/\/[^\s]+$/.test(String(v || '')) ? true : 'Poora https:// link daalein (adhikarik site ka)'),
    },
    { name: 'details', type: 'textarea', label: 'Zaroori baatein (2-4 line: umr seema, shulk, kaise aavedan karein)', maxLength: 800 },
    { name: 'article', type: 'relationship', relationTo: 'articles', label: 'Is par hamari poori khabar (ho to)' },
    { name: 'auto', type: 'checkbox', defaultValue: false, label: '🤖 Adhikarik site se apne aap aayi (tithi / vivaran aap jod sakte hain)', admin: { position: 'sidebar' } },
  ],
}
