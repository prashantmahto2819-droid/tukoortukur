import type { CollectionConfig } from 'payload'
import { isAdmin, isEditorOrAdmin } from '../access'
import { tipEndpoints } from '../lib/reader'

/**
 * 📨 "Aap bhi khabar bhejein": news tips sent by readers from the /send-news page.
 * A tip is only a lead — confirm it (call the reader, check with officials) before writing a story.
 * The reader's phone number is for the newsroom only and is never shown on the site.
 */
export const ReaderTips: CollectionConfig = {
  slug: 'reader-tips',
  labels: { singular: 'Paathak ki khabar', plural: 'Paathakon ki khabrein (Tips)' },
  admin: {
    useAsTitle: 'message',
    defaultColumns: ['message', 'place', 'name', 'phone', 'status', 'createdAt'],
    group: '💬 Paathak (Readers)',
    description:
      'Paathak ki bheji soochna sirf ek SURAAG hai. Chhapne se pehle pushti karein (paathak ko phone, police/prashasan se jaanch). Phone number sirf newsroom ke liye hai — kabhi site par ya kisi aur ko na dein.',
  },
  access: { read: isEditorOrAdmin, create: () => false, update: isEditorOrAdmin, delete: isAdmin },
  defaultSort: '-createdAt',
  endpoints: tipEndpoints,
  fields: [
    {
      name: 'status',
      type: 'select',
      defaultValue: 'new',
      index: true,
      required: true,
      options: [
        { label: '🆕 Nayi', value: 'new' },
        { label: '🔎 Jaanch chal rahi hai', value: 'checking' },
        { label: '✅ Khabar bani', value: 'used' },
        { label: '❌ Kaam ki nahi / galat', value: 'rejected' },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'name', type: 'text', required: true, label: 'Naam', admin: { width: '34%', readOnly: true } },
        { name: 'phone', type: 'text', label: 'Phone (sirf newsroom ke liye)', admin: { width: '33%', readOnly: true } },
        { name: 'place', type: 'text', label: 'Shahar / Zila', admin: { width: '33%', readOnly: true } },
      ],
    },
    { name: 'message', type: 'textarea', required: true, label: 'Kya hua (paathak ke shabdon mein)', admin: { readOnly: true } },
    { name: 'note', type: 'textarea', label: 'Newsroom note (pushti kisse ki, kya mila)' },
    { name: 'article', type: 'relationship', relationTo: 'articles', label: 'Is se bani khabar' },
    { name: 'ipHash', type: 'text', index: true, admin: { hidden: true } },
  ],
}
