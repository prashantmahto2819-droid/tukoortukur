import type { CollectionConfig } from 'payload'
import { editorOrOwnContent, isLoggedIn, publishedOrStaff } from '../access'
import { slugField } from '../fields/slug'
import { populatePublishedAt, setAuthor } from '../hooks/common'

/** Image stories in Google Web Stories (AMP) format — show up in Search & Discover. */
export const WebStories: CollectionConfig = {
  slug: 'web-stories',
  labels: { singular: 'Image Story', plural: 'Image Stories (Web Stories)' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', '_status', 'publishedAt'],
    group: 'Content',
    description: '5–15 slides best hain. Har photo 9:16 (720×1280) ho aur slide par text kam ho.',
  },
  access: { read: publishedOrStaff, create: isLoggedIn, update: editorOrOwnContent, delete: editorOrOwnContent },
  defaultSort: '-publishedAt',
  versions: { drafts: { schedulePublish: true }, maxPerDoc: 5 },
  hooks: { beforeChange: [setAuthor, populatePublishedAt] },
  fields: [
    { name: 'title', type: 'text', required: true, maxLength: 70 },
    {
      name: 'cover',
      type: 'upload',
      relationTo: 'media',
      required: true,
      label: 'Cover photo (portrait, 640×853 se badi)',
    },
    {
      name: 'slides',
      type: 'array',
      required: true,
      minRows: 4,
      maxRows: 20,
      labels: { singular: 'Slide', plural: 'Slides' },
      fields: [
        { name: 'image', type: 'upload', relationTo: 'media', required: true },
        { name: 'heading', type: 'text', maxLength: 80 },
        { name: 'text', type: 'textarea', maxLength: 200, admin: { description: 'Max 200 characters' } },
        {
          name: 'textPosition',
          type: 'select',
          defaultValue: 'bottom',
          options: [
            { label: 'Neeche', value: 'bottom' },
            { label: 'Upar', value: 'top' },
          ],
        },
      ],
    },
    {
      name: 'ctaArticle',
      type: 'relationship',
      relationTo: 'articles',
      label: 'Aakhri slide: "Poori khabar padhein" link',
    },
    slugField('title'),
    { name: 'category', type: 'relationship', relationTo: 'categories', admin: { position: 'sidebar' } },
    { name: 'author', type: 'relationship', relationTo: 'users', admin: { position: 'sidebar' } },
    {
      name: 'publishedAt',
      type: 'date',
      index: true,
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } },
    },
  ],
}
