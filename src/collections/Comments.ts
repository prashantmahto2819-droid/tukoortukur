import type { CollectionConfig } from 'payload'
import { isEditorOrAdmin } from '../access'
import { commentEndpoints } from '../lib/reader'

/**
 * Reader comments under a story. Nothing is public until an editor sets it to "Manzoor":
 * we are responsible for what appears on the site (IT Rules), so every comment is read first.
 */
export const Comments: CollectionConfig = {
  slug: 'comments',
  labels: { singular: 'Tippani (Comment)', plural: 'Tippaniyan (Comments)' },
  admin: {
    useAsTitle: 'text',
    defaultColumns: ['text', 'name', 'status', 'article', 'createdAt'],
    group: '💬 Paathak (Readers)',
    description:
      'Paathak ki tippani tabhi site par dikhti hai jab aap Status "✅ Manzoor" karein. Gaali, nafrat, manhani, kisi ki niji jaankari ya prachar wali tippani "❌ Asvikaar" karein. Kai ek saath: list mein tick karke "Edit" se status badlein.',
  },
  access: { read: isEditorOrAdmin, create: () => false, update: isEditorOrAdmin, delete: isEditorOrAdmin },
  defaultSort: '-createdAt',
  endpoints: commentEndpoints,
  fields: [
    {
      name: 'status',
      type: 'select',
      defaultValue: 'pending',
      index: true,
      required: true,
      options: [
        { label: '🕓 Jaanch baaki', value: 'pending' },
        { label: '✅ Manzoor (site par dikhegi)', value: 'approved' },
        { label: '❌ Asvikaar', value: 'rejected' },
      ],
    },
    { name: 'article', type: 'relationship', relationTo: 'articles', required: true, index: true, label: 'Khabar', admin: { readOnly: true } },
    { name: 'name', type: 'text', required: true, label: 'Paathak ka naam' },
    { name: 'text', type: 'textarea', required: true, label: 'Tippani' },
    { name: 'reply', type: 'textarea', label: 'Hamara jawab (site par tippani ke neeche dikhega)' },
    { name: 'ipHash', type: 'text', index: true, admin: { hidden: true } },
  ],
}
