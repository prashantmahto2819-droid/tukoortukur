import type { CollectionConfig } from 'payload'
import { anyone, isEditorOrAdmin } from '../access'
import { seoField } from '../fields/seo'
import { slugField } from '../fields/slug'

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
  fields: [
    { name: 'name', type: 'text', required: true, label: 'Naam (Hindi)', admin: { description: 'Jaise "खेल"' } },
    { name: 'nameEn', type: 'text', label: 'Name (English)', admin: { description: 'Jaise "Sports"' } },
    slugField('nameEn', { reserved: true }),
    {
      name: 'parent',
      type: 'relationship',
      relationTo: 'categories',
      label: 'Parent category',
      admin: { position: 'sidebar', description: 'Sub-category ho to parent chunein (Cricket → Sports).' },
      // on create there is no id yet; `not_equals: undefined` would reach the database as an unbindable value
      filterOptions: ({ id }) => (id ? { id: { not_equals: id } } : true),
    },
    { name: 'description', type: 'textarea' },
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
  ],
}
