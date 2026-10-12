import type { CollectionConfig } from 'payload'
import { anyone, isEditorOrAdmin } from '../access'
import { seoField } from '../fields/seo'
import { slugField } from '../fields/slug'

/** Static pages: About, Contact, Privacy Policy, Disclaimer, Terms… (needed for AdSense approval). */
export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: { singular: 'Page', plural: 'Pages (About, Privacy…)' },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'slug', 'showInFooter'], group: 'Settings' },
  access: { read: anyone, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isEditorOrAdmin },
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'content', type: 'richText', required: true },
    slugField('title', { reserved: true }),
    { name: 'showInFooter', type: 'checkbox', defaultValue: true, admin: { position: 'sidebar' } },
    seoField,
  ],
}
