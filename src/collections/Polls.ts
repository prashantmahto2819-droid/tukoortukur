import type { CollectionConfig } from 'payload'
import { isAdmin, isEditorOrAdmin } from '../access'
import { pollEndpoints } from '../lib/reader'

/** 📊 "Aapki rai": one question with 2–6 answers. The newest "Chalu" poll shows on the home page. */
export const Polls: CollectionConfig = {
  slug: 'polls',
  labels: { singular: 'Poll (Aapki rai)', plural: 'Polls (Aapki rai)' },
  admin: {
    useAsTitle: 'question',
    defaultColumns: ['question', 'active', 'closesAt', 'createdAt'],
    group: '💬 Paathak (Readers)',
    description: 'Sabse naya "Chalu" poll home page par dikhta hai. Ek paathak ek hi baar vote kar sakta hai. Sawal nishpaksh rakhein.',
  },
  access: { read: isEditorOrAdmin, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isAdmin },
  defaultSort: '-createdAt',
  endpoints: pollEndpoints,
  fields: [
    { name: 'question', type: 'text', required: true, label: 'Sawal', maxLength: 200 },
    {
      name: 'options',
      type: 'array',
      label: 'Jawab ke vikalp',
      minRows: 2,
      maxRows: 6,
      required: true,
      fields: [
        { name: 'label', type: 'text', required: true, label: 'Vikalp', maxLength: 80 },
        { name: 'votes', type: 'number', defaultValue: 0, label: 'Vote', admin: { readOnly: true } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'active', type: 'checkbox', defaultValue: true, label: '🟢 Chalu', admin: { width: '50%' } },
        { name: 'closesAt', type: 'date', label: 'Kab band ho (khaali = jab tak chalu)', admin: { width: '50%', date: { pickerAppearance: 'dayAndTime' } } },
      ],
    },
  ],
}
