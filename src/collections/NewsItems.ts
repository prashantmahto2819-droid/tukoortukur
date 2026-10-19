import type { CollectionConfig } from 'payload'
import { isAdmin, isLoggedIn } from '../access'

/** One headline read from a source. Items about the same event are grouped into a story card. */
export const NewsItems: CollectionConfig = {
  slug: 'news-items',
  labels: { singular: 'Source item', plural: 'AI Desk — srot ki khabrein' },
  admin: {
    group: '🤖 AI News Desk',
    useAsTitle: 'title',
    defaultColumns: ['title', 'source', 'story', 'publishedAt'],
    hidden: ({ user }) => (user as any)?.role !== 'admin',
    description: 'Srot se padhi gayi har headline (30 din baad apne aap hat jaati hai).',
  },
  access: { read: isLoggedIn, create: () => false, update: () => false, delete: isAdmin },
  defaultSort: '-publishedAt',
  fields: [
    // sha-1 of the link: the same headline is stored only once
    { name: 'key', type: 'text', required: true, unique: true, index: true, admin: { readOnly: true } },
    { name: 'source', type: 'relationship', relationTo: 'news-sources', index: true },
    { name: 'story', type: 'relationship', relationTo: 'news-stories', index: true },
    { name: 'title', type: 'text', required: true },
    { name: 'link', type: 'text', required: true },
    { name: 'rights', type: 'text', admin: { readOnly: true } },
    { name: 'summary', type: 'textarea' },
    // full text of open/licensed sources, fetched when a draft is made (never for "signal")
    { name: 'body', type: 'textarea', admin: { readOnly: true } },
    { name: 'imageUrl', type: 'text' },
    { name: 'publishedAt', type: 'date', index: true },
    { name: 'lang', type: 'text' },
    { name: 'vec', type: 'textarea', admin: { hidden: true } },
  ],
}
