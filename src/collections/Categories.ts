import type { CollectionConfig } from 'payload'
import { anyone, isEditorOrAdmin } from '../access'
import { seoField } from '../fields/seo'
import { slugField } from '../fields/slug'
import { autoTranslate, autoTranslatedField } from '../lib/translate'

/** Fully dynamic categories with optional parent (e.g. Sports → Cricket). */
export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: { singular: 'Category', plural: 'Categories' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'slug', 'parent', 'showInMenu', 'order'],
    group: 'Content',
  },
  access: { read: anyone, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isEditorOrAdmin },
  defaultSort: 'order',
  hooks: {
    afterChange: [
      autoTranslate((doc, job) => {
        const d: any = {}
        if (doc.nameEn && !/[\u0900-\u097F]/.test(doc.nameEn) && doc.name !== doc.nameEn) {
          d.name = doc.nameEn // English name is already known
        } else job.add(doc.name, (v) => (d.name = v))
        job.add(doc.description, (v) => (d.description = v))
        return d
      }),
    ],
  },
  fields: [
    { name: 'name', type: 'text', required: true, localized: true, label: 'Naam', admin: { description: 'Jaise "खेल" (English tab mein "Sports")' } },
    { name: 'nameEn', type: 'text', label: 'URL ke liye English naam', admin: { description: 'Jaise "Sports" — isi se URL banta hai' } },
    slugField('nameEn', { reserved: true }),
    {
      name: 'parent',
      type: 'relationship',
      relationTo: 'categories',
      label: 'Parent category',
      admin: { position: 'sidebar', description: 'Sub-category ho to parent chunein (Cricket → Sports).' },
      // on create there is no id yet; `not_equals: undefined` would reach D1 as an unbindable value
      filterOptions: ({ id }) => (id ? { id: { not_equals: id } } : true),
    },
    { name: 'description', type: 'textarea', localized: true },
    {
      type: 'row',
      fields: [
        { name: 'color', type: 'text', defaultValue: '#E11D2E', admin: { width: '33%', description: 'Hex color' } },
        { name: 'icon', type: 'text', admin: { width: '33%', description: 'Emoji, jaise ⚽' } },
        { name: 'order', type: 'number', defaultValue: 10, admin: { width: '33%', description: 'Menu mein kram' } },
      ],
    },
    { name: 'showInMenu', type: 'checkbox', defaultValue: true, admin: { position: 'sidebar' } },
    {
      name: 'showOnHome',
      type: 'checkbox',
      defaultValue: true,
      label: 'Homepage par section dikhayein',
      admin: { position: 'sidebar' },
    },
    seoField,
    autoTranslatedField,
  ],
}
