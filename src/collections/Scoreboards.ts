import type { CollectionConfig } from 'payload'
import { isAdmin, isEditorOrAdmin } from '../access'
import { scoreEndpoints } from '../lib/scores'

/**
 * 📊 Live tally on the site (election results, or any count you want to show live).
 * Election day: paste the Election Commission's party-wise page link and tick "apne aap" —
 * the numbers refresh every 3 minutes. If the ECI site refuses, copy its table and paste it below.
 */
export const Scoreboards: CollectionConfig = {
  slug: 'scoreboards',
  labels: { singular: 'Live scorecard', plural: 'Live scorecard (chunav / match)' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'kind', 'active', 'auto', 'lastFetchedAt'],
    group: '📰 Newsroom (Khabar)',
    description:
      '"Chalu" scorecard home page par sabse upar aur /scores page par dikhta hai. Chunav ke din: results.eci.gov.in se rajya ka "Party Wise Results" page kholein, uska link yahan daalein. Aankde sirf Election Commission ke hi daalein.',
  },
  access: { read: isEditorOrAdmin, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isAdmin },
  defaultSort: '-updatedAt',
  endpoints: scoreEndpoints,
  fields: [
    { name: 'title', type: 'text', required: true, label: 'Sheershak (jaise: उत्तर प्रदेश चुनाव नतीजे 2027)', maxLength: 120 },
    {
      type: 'row',
      fields: [
        {
          name: 'kind',
          type: 'select',
          defaultValue: 'election',
          required: true,
          label: 'Prakaar',
          admin: { width: '25%' },
          options: [
            { label: '🗳️ Chunav (jeete + aage)', value: 'election' },
            { label: '🔢 Saadharan ginti', value: 'tally' },
          ],
        },
        { name: 'active', type: 'checkbox', defaultValue: true, label: '🟢 Chalu (site par dikhe)', admin: { width: '25%' } },
        { name: 'totalSeats', type: 'number', label: 'Kul seetein', min: 0, admin: { width: '25%' } },
        { name: 'majority', type: 'number', label: 'Bahumat (khaali = aadhe se 1 zyada)', min: 0, admin: { width: '25%' } },
      ],
    },
    { name: 'note', type: 'text', label: 'Chhoti line (jaise: शाम 4 बजे तक के रुझान)', maxLength: 160 },
    {
      type: 'row',
      fields: [
        {
          name: 'sourceUrl',
          type: 'text',
          label: 'Election Commission ka party-wise link',
          admin: { width: '75%', description: 'Jaise https://results.eci.gov.in/ResultAcGenMar2027/partywiseresult-S24.htm' },
          validate: (v: unknown) => (!v || /^https:\/\/results\.eci\.gov\.in\//.test(String(v)) ? true : 'Sirf https://results.eci.gov.in/ ka link'),
        },
        { name: 'auto', type: 'checkbox', defaultValue: false, label: '🔄 Har 3 minute mein apne aap', admin: { width: '25%' } },
      ],
    },
    { name: 'tools', type: 'ui', admin: { components: { Field: '/components/admin/ScoreTools#ScoreTools' } } },
    {
      name: 'rows',
      type: 'array',
      label: 'Party / naam aur aankde',
      labels: { singular: 'Line', plural: 'Lines' },
      admin: { initCollapsed: false },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'label', type: 'text', required: true, label: 'Naam', admin: { width: '34%' } },
            { name: 'short', type: 'text', label: 'Chhota naam', admin: { width: '16%' } },
            { name: 'won', type: 'number', defaultValue: 0, min: 0, label: 'Jeete / ginti', admin: { width: '17%' } },
            { name: 'leading', type: 'number', defaultValue: 0, min: 0, label: 'Aage', admin: { width: '17%' } },
            { name: 'color', type: 'text', defaultValue: '#6b7280', label: 'Rang (#hex)', admin: { width: '16%' } },
          ],
        },
      ],
    },
    { name: 'lastFetchedAt', type: 'date', label: 'Pichhli baar aankde aaye', admin: { readOnly: true, position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'lastVia', type: 'text', admin: { readOnly: true, position: 'sidebar' }, label: 'Kahan se (ECI / paste / haath se)' },
    { name: 'lastError', type: 'text', admin: { readOnly: true, position: 'sidebar' }, label: 'Pichhli dikkat' },
  ],
}
