import type { CollectionConfig } from 'payload'
import { isAdmin, isEditorOrAdmin } from '../access'
import { mailHtml, sendMail } from '../lib/email'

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
    group: '💬 Paathak (Readers)',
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
    afterChange: [
      async ({ doc, previousDoc, operation }) => {
        // Decision made → the reader gets our reply by email (IT Rules: inform within 15 days)
        const decided = ['resolved', 'rejected'].includes(doc.status) && previousDoc?.status !== doc.status
        if (operation !== 'update' || !decided || !doc.email || !doc.response) return doc
        const ok = doc.status === 'resolved'
        await sendMail({
          to: doc.email,
          subject: `आपकी शिकायत ${doc.ticket} पर निर्णय | Tukoor Tukur`,
          text: `नमस्ते ${doc.name},\n\nशिकायत ${doc.ticket}: ${ok ? 'हल कर दी गई है' : 'स्वीकार नहीं की गई'}।\n\n${doc.response}\n\nअगर आप संतुष्ट नहीं हैं तो इस निर्णय के ख़िलाफ़ अपील कर सकते हैं।\n— Grievance Officer, Tukoor Tukur`,
          html: mailHtml(`शिकायत ${doc.ticket}: ${ok ? 'हल हो गई' : 'निर्णय'}`, [`नमस्ते ${doc.name},`, doc.response, 'अगर आप संतुष्ट नहीं हैं तो इस निर्णय के ख़िलाफ़ अपील कर सकते हैं।']),
        })
        return doc
      },
    ],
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
