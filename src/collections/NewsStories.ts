import type { CollectionConfig } from 'payload'
import { isAdmin, isLoggedIn } from '../access'
import { deskEndpoints } from '../lib/desk/endpoints'

/**
 * A "story card" on the AI News Desk: one event, with every source that reported it, an AI draft
 * (made only when an editor asks — saves credits), image prompt ideas and risk flags.
 * Nothing goes on the site until an editor approves it (then a normal News Article is created).
 */
export const NewsStories: CollectionConfig = {
  slug: 'news-stories',
  labels: { singular: 'AI suggestion', plural: 'AI Desk — sujhav' },
  admin: {
    group: '🤖 AI News Desk',
    useAsTitle: 'title',
    defaultColumns: ['title', 'status', 'region', 'sourceCount', 'officialCount', 'score', 'lastSeenAt'],
    listSearchableFields: ['title', 'headline'],
    description: 'Kaam ke liye "🤖 AI News Desk" page kholein (menu mein sabse upar) — wahan sab ek jagah hai.',
  },
  access: { read: isLoggedIn, create: () => false, update: isLoggedIn, delete: isAdmin },
  defaultSort: '-lastSeenAt',
  endpoints: deskEndpoints,
  fields: [
    { name: 'title', type: 'text', required: true, label: 'Srot ki headline' },
    {
      type: 'row',
      fields: [
        {
          name: 'status',
          type: 'select',
          defaultValue: 'new',
          index: true,
          admin: { width: '25%' },
          options: [
            { label: '🆕 Naya', value: 'new' },
            { label: '👤 Reporter ko diya', value: 'assigned' },
            { label: '✍️ Draft taiyaar', value: 'drafted' },
            { label: '✅ Manzoor', value: 'approved' },
            { label: '❌ Asvikaar', value: 'rejected' },
            { label: '⌛ Purana', value: 'expired' },
          ],
        },
        {
          name: 'region',
          type: 'select',
          index: true,
          admin: { width: '25%' },
          options: [
            { label: 'Chhattisgarh', value: 'cg' },
            { label: 'Desh', value: 'national' },
            { label: 'Duniya', value: 'world' },
            { label: 'Khel', value: 'sports' },
          ],
        },
        { name: 'category', type: 'relationship', relationTo: 'categories', admin: { width: '25%' } },
        { name: 'score', type: 'number', index: true, admin: { width: '25%', readOnly: true } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'place', type: 'text', index: true, label: 'Shahar / Zila', admin: { width: '50%' } },
      ],
    },
    {
      type: 'collapsible',
      label: 'Srot aur bharosa',
      fields: [
        { name: 'sourceIds', type: 'text', admin: { hidden: true } },
        {
          type: 'row',
          fields: [
            { name: 'sourceCount', type: 'number', defaultValue: 0, label: 'Srot', admin: { width: '33%', readOnly: true } },
            { name: 'officialCount', type: 'number', defaultValue: 0, label: 'Adhikarik', admin: { width: '33%', readOnly: true } },
            { name: 'signalCount', type: 'number', defaultValue: 0, label: 'Akhbaar sanket', admin: { width: '33%', readOnly: true } },
          ],
        },
        {
          type: 'row',
          fields: [
            { name: 'firstSeenAt', type: 'date', admin: { width: '50%', readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
            { name: 'lastSeenAt', type: 'date', index: true, admin: { width: '50%', readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
          ],
        },
        { name: 'isBreaking', type: 'checkbox', label: '🔴 Sambhavit breaking' },
        { name: 'breakingAlertedAt', type: 'date', admin: { hidden: true } },
        { name: 'needsVerification', type: 'checkbox', label: '🟡 Sirf akhbaar ka sanket — pushti zaroori' },
        { name: 'sensitive', type: 'checkbox', label: '⚠️ Samvedansheel (sirf Admin manzoor kare)' },
        { name: 'sensitiveReasons', type: 'text', admin: { readOnly: true } },
        { name: 'duplicateOf', type: 'relationship', relationTo: 'articles', label: '🔁 Pehle chhapi khabar' },
        { name: 'factcheckHit', type: 'text', label: '🛡️ Fact check se milti-julti' },
        { name: 'trendHits', type: 'text', label: '🔥 Google Trends se mel' },
        { name: 'vec', type: 'textarea', admin: { hidden: true } },
        { name: 'officialImageUrl', type: 'text', admin: { readOnly: true } },
        { name: 'officialImageCredit', type: 'text', admin: { readOnly: true } },
      ],
    },
    {
      type: 'collapsible',
      label: '✍️ AI draft',
      fields: [
        { name: 'headline', type: 'text' },
        { name: 'excerpt', type: 'textarea' },
        { name: 'body', type: 'textarea', admin: { description: 'Paragraph khaali line se alag' } },
        { name: 'highlights', type: 'textarea', admin: { description: 'Har line ek point' } },
        { name: 'location', type: 'text' },
        { name: 'tags', type: 'text', admin: { description: 'Comma se alag' } },
        {
          type: 'collapsible',
          label: '🔎 SEO (apne aap)',
          fields: [
            { name: 'seoTitle', type: 'text', maxLength: 70 },
            { name: 'metaDescription', type: 'textarea', maxLength: 170 },
            { name: 'focusKeyword', type: 'text' },
            { name: 'keywords', type: 'text', admin: { description: 'Comma se alag' } },
            { name: 'slugEn', type: 'text', label: 'URL slug (English)' },
          ],
        },
        { name: 'socialWhatsapp', type: 'textarea' },
        { name: 'socialX', type: 'textarea' },
        { name: 'unmatched', type: 'text', label: 'Srot mein na mile ank' },
        { name: 'brief', type: 'textarea', label: 'Reporter brief' },
        {
          name: 'imagePrompts',
          type: 'array',
          label: 'Image prompt sujhav',
          fields: [
            { name: 'kind', type: 'text' },
            { name: 'prompt', type: 'textarea' },
            { name: 'alt', type: 'text' },
            { name: 'caption', type: 'text' },
          ],
        },
        {
          type: 'row',
          fields: [
            { name: 'model', type: 'text', admin: { width: '33%', readOnly: true } },
            { name: 'draftedAt', type: 'date', admin: { width: '33%', readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
            { name: 'costUsd', type: 'number', admin: { width: '33%', readOnly: true } },
          ],
        },
      ],
    },
    { name: 'image', type: 'upload', relationTo: 'media', label: 'Chuni gayi photo' },
    { name: 'article', type: 'relationship', relationTo: 'articles', label: 'Bani khabar' },
    { name: 'assignedTo', type: 'relationship', relationTo: 'users', label: 'Reporter' },
    { name: 'reviewedBy', type: 'relationship', relationTo: 'users', admin: { readOnly: true } },
    { name: 'reviewedAt', type: 'date', admin: { readOnly: true } },
    {
      name: 'rejectReason',
      type: 'select',
      options: [
        { label: 'Pehle chhap chuki / dohraav', value: 'duplicate' },
        { label: 'Kam mahatva', value: 'minor' },
        { label: 'Apusht / bharosemand nahi', value: 'unverified' },
        { label: 'Samvedansheel / jokhim', value: 'risky' },
        { label: 'Hamare kshetra ki nahi', value: 'offbeat' },
        { label: 'Anya', value: 'other' },
      ],
    },
    { name: 'rejectNote', type: 'text' },
  ],
}
