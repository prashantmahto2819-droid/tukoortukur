import type { CollectionConfig } from 'payload'
import { anyone, isLoggedIn, isEditorOrAdmin } from '../access'
import { slugField } from '../fields/slug'

export const Tags: CollectionConfig = {
  slug: 'tags',
  admin: { useAsTitle: 'name', group: '🗂️ Library' },
  access: { read: anyone, create: isLoggedIn, update: isEditorOrAdmin, delete: isEditorOrAdmin },
  fields: [
    { name: 'name', type: 'text', required: true },
    slugField('name'),
  ],
}
