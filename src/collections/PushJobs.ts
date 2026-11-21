import type { CollectionConfig } from 'payload'
import { isEditorOrAdmin, isAdmin } from '../access'

/** Every notification sent (or being sent), with delivery numbers. */
export const PushJobs: CollectionConfig = {
  slug: 'push-jobs',
  labels: { singular: 'Push notification', plural: 'Push notifications (bheje gaye)' },
  admin: {
    group: '📣 Push & Channels',
    useAsTitle: 'title',
    defaultColumns: ['title', 'audience', 'status', 'sent', 'removed', 'createdAt'],
    description: 'Khabar publish karte samay "🔔 Push notification bhejein" chunne par yahan banti hai aur apne aap sabko jaati hai.',
  },
  access: { read: isEditorOrAdmin, create: () => false, update: () => false, delete: isAdmin },
  defaultSort: '-createdAt',
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'body', type: 'textarea' },
    {
      type: 'row',
      fields: [
        { name: 'url', type: 'text', admin: { width: '50%' } },
        { name: 'urlEn', type: 'text', label: 'URL (English readers)', admin: { width: '50%' } },
      ],
    },
    { name: 'image', type: 'text' },
    { name: 'tag', type: 'text' },
    { name: 'article', type: 'relationship', relationTo: 'articles' },
    {
      name: 'audience',
      type: 'select',
      defaultValue: 'all',
      options: [
        { label: 'Sab pathak', value: 'all' },
        { label: 'Sirf staff (alert)', value: 'staff' },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'status',
          type: 'select',
          defaultValue: 'queued',
          admin: { width: '25%' },
          options: [
            { label: '⏳ Line mein', value: 'queued' },
            { label: '📤 Ja raha hai', value: 'sending' },
            { label: '✅ Pura', value: 'done' },
          ],
        },
        { name: 'sent', type: 'number', defaultValue: 0, label: 'Pahunche', admin: { width: '25%' } },
        { name: 'failed', type: 'number', defaultValue: 0, label: 'Fail', admin: { width: '25%' } },
        { name: 'removed', type: 'number', defaultValue: 0, label: 'Band ho chuke (hataye)', admin: { width: '25%' } },
      ],
    },
    { name: 'cursor', type: 'number', defaultValue: 0, admin: { hidden: true } },
    { name: 'finishedAt', type: 'date' },
  ],
}
