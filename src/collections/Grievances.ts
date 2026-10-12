import type { CollectionConfig } from 'payload'
import { isAdmin, isEditorOrAdmin } from '../access'

/**
 * Reader complaints under IT Rules 2021 (Rule 10): acknowledge within 24 hours,
 * decide within 15 days. Submitted from the public /grievance page.
 */
export const Grievances: CollectionConfig = {
  slug: 'grievances',
  labels: { singular: 'Shikayat (Grievance)', plural: 'Shikayatein (Grievances)' },
  admin: {
    useAsTitle: 'ticket',
    defaultColumns: ['ticket', 'type', 'name', 'status', 'dueBy', 'createdAt'],
    group: 'Settings',
    description: 'Niyam: 24 ghante mein acknowledge, 15 din mein hal. "Due by" ki tareekh se pehle jawab dein.',
  },
  access: {
    read: isEditorOrAdmin,
    create: () => false, // only through the /grievance form (server side)
    update: isEditorOrAdmin,
    delete: isAdmin,
  },
  defaultSort: '-createdAt',
  fields: [
    { name: 'ticket', type: 'text', unique: true, index: true, admin: { readOnly: true } },
    {
      name: 'type',
      type: 'select',
      required: true,
      options: [
        { label: 'Galat jaankari / Sudhaar', value: 'correction' },
        { label: 'Manhani (Defamation)', value: 'defamation' },
        { label: 'Privacy / Pehchaan', value: 'privacy' },
        { label: 'Copyright', value: 'copyright' },
        { label: 'Ashleel / Aapattijanak', value: 'objectionable' },
        { label: 'Anya', value: 'other' },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'name', type: 'text', required: true, admin: { width: '33%' } },
        { name: 'email', type: 'email', required: true, admin: { width: '33%' } },
        { name: 'phone', type: 'text', admin: { width: '33%' } },
      ],
    },
    { name: 'url', type: 'text', label: 'Khabar ka link' },
    { name: 'message', type: 'textarea', required: true },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'new',
      admin: { position: 'sidebar' },
      options: [
        { label: '🆕 Nayi', value: 'new' },
        { label: '👀 Acknowledged', value: 'acknowledged' },
        { label: '✅ Hal ho gayi', value: 'resolved' },
        { label: '✖ Asweekar', value: 'rejected' },
      ],
    },
    { name: 'dueBy', type: 'date', label: 'Hal karne ki aakhri tareekh (15 din)', admin: { position: 'sidebar', readOnly: true } },
    { name: 'response', type: 'textarea', label: 'Hamara jawab / ki gayi karyavahi' },
    { name: 'resolvedAt', type: 'date', admin: { position: 'sidebar' } },
  ],
  hooks: {
    beforeChange: [
      ({ data, originalDoc }) => {
        if (data.status === 'resolved' && !originalDoc?.resolvedAt && !data.resolvedAt) {
          data.resolvedAt = new Date().toISOString()
        }
        return data
      },
    ],
  },
}
