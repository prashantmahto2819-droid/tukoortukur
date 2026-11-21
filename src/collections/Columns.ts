import type { CollectionConfig } from 'payload'
import { anyone, isEditorOrAdmin } from '../access'
import { slugField } from '../fields/slug'
import { autoTranslate, autoTranslatedField } from '../lib/translate'

/**
 * स्तंभ (Columns): a regular, named series by one writer — e.g. "गाँव की बात" by X.
 * Each column piece is a normal News Article with Type = Column and this column chosen.
 */
export const Columns: CollectionConfig = {
  slug: 'columns',
  labels: { singular: 'Column (स्तंभ)', plural: 'Columns (स्तंभ)' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'columnist', 'frequency', 'active'],
    group: '🗂️ Library',
    description:
      'Har columnist ka ek naamit stambh. Lekh likhne ke liye: News Articles → Create → "Lekh ka prakar" = Column → ye stambh chunein.',
  },
  access: { read: anyone, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isEditorOrAdmin },
  defaultSort: 'order',
  hooks: {
    afterChange: [
      autoTranslate((doc, job) => {
        const d: any = {}
        job.add(doc.name, (v) => (d.name = v))
        job.add(doc.tagline, (v) => (d.tagline = v))
        job.add(doc.description, (v) => (d.description = v))
        job.add(doc.frequency, (v) => (d.frequency = v))
        return d
      }),
    ],
  },
  fields: [
    { name: 'name', type: 'text', required: true, localized: true, label: 'Stambh ka naam', admin: { description: 'Jaise "गाँव की बात", "खेल की नब्ज़"' } },
    {
      name: 'nameEn',
      type: 'text',
      label: 'URL ke liye English naam',
      admin: { description: 'Jaise "Gaon Ki Baat" — isi se URL banta hai: /columns/gaon-ki-baat' },
    },
    slugField('nameEn'),
    {
      name: 'columnist',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      label: 'Stambhkar (lekhak)',
      admin: { position: 'sidebar' },
    },
    { name: 'tagline', type: 'text', localized: true, maxLength: 90, label: 'Ek line parichay', admin: { description: 'Jaise "Gaon, kisan aur zameen ki kahaniyan"' } },
    { name: 'description', type: 'textarea', localized: true, maxLength: 500, label: 'Stambh ke baare mein' },
    { name: 'cover', type: 'upload', relationTo: 'media', label: 'Cover photo (optional — warna lekhak ki photo dikhegi)' },
    {
      type: 'row',
      fields: [
        { name: 'frequency', type: 'text', localized: true, label: 'Kab chhapta hai', admin: { width: '50%', description: 'Jaise "हर रविवार"' } },
        { name: 'order', type: 'number', defaultValue: 10, label: 'Kram', admin: { width: '50%' } },
      ],
    },
    { name: 'active', type: 'checkbox', defaultValue: true, label: 'Chalu stambh (site par dikhayein)', admin: { position: 'sidebar' } },
    autoTranslatedField,
  ],
}
