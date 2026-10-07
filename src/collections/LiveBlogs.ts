import type { CollectionConfig } from 'payload'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { editorOrOwnContent, isLoggedIn, publishedOrStaff } from '../access'
import { slugField } from '../fields/slug'
import { populatePublishedAt, setAuthor } from '../hooks/common'

/** Live updates page for matches, elections, big breaking events. */
export const LiveBlogs: CollectionConfig = {
  slug: 'live-blogs',
  labels: { singular: 'Live Update Page', plural: 'Live Updates' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'isLive', '_status', 'updatedAt'],
    group: 'Content',
    description: 'Naya update sabse UPAR jodein. Page har 30 second mein apne aap refresh hota hai.',
  },
  access: { read: publishedOrStaff, create: isLoggedIn, update: editorOrOwnContent, delete: editorOrOwnContent },
  defaultSort: '-updatedAt',
  versions: { drafts: true, maxPerDoc: 5 },
  hooks: { beforeChange: [setAuthor, populatePublishedAt] },
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'summary', type: 'textarea', required: true },
    { name: 'heroImage', type: 'upload', relationTo: 'media' },
    {
      name: 'updates',
      type: 'array',
      labels: { singular: 'Update', plural: 'Updates' },
      admin: { initCollapsed: true },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'time',
              type: 'date',
              required: true,
              defaultValue: () => new Date().toISOString(),
              admin: { width: '40%', date: { pickerAppearance: 'dayAndTime' } },
            },
            { name: 'headline', type: 'text', admin: { width: '60%' } },
          ],
        },
        {
          name: 'body',
          type: 'richText',
          required: true,
          editor: lexicalEditor({}),
        },
        { name: 'image', type: 'upload', relationTo: 'media' },
        { name: 'isKey', type: 'checkbox', label: '⭐ Key update' },
      ],
    },
    slugField('title'),
    {
      name: 'isLive',
      type: 'checkbox',
      defaultValue: true,
      label: '🔴 Abhi LIVE hai',
      admin: { position: 'sidebar' },
    },
    { name: 'category', type: 'relationship', relationTo: 'categories', admin: { position: 'sidebar' } },
    { name: 'author', type: 'relationship', relationTo: 'users', admin: { position: 'sidebar' } },
    {
      name: 'publishedAt',
      type: 'date',
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } },
    },
  ],
}
