import type { CollectionConfig } from 'payload'
import { isAdmin, isEditorOrAdmin } from '../access'

/** Every AI call the desk makes: tokens and estimated cost (for the budget and the cost tab). */
export const AiUsage: CollectionConfig = {
  slug: 'ai-usage',
  labels: { singular: 'AI call', plural: 'AI Desk — kharch log' },
  admin: {
    group: '🤖 AI News Desk',
    useAsTitle: 'model',
    defaultColumns: ['task', 'provider', 'model', 'inTokens', 'outTokens', 'costUsd', 'ok', 'createdAt'],
    hidden: ({ user }) => (user as any)?.role !== 'admin',
  },
  access: { read: isEditorOrAdmin, create: () => false, update: () => false, delete: isAdmin },
  defaultSort: '-createdAt',
  fields: [
    {
      name: 'task',
      type: 'select',
      index: true,
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Reporter brief', value: 'brief' },
        { label: 'Embedding', value: 'embed' },
      ],
    },
    { name: 'provider', type: 'text' },
    { name: 'model', type: 'text' },
    { name: 'inTokens', type: 'number' },
    { name: 'outTokens', type: 'number' },
    { name: 'costUsd', type: 'number' },
    { name: 'ok', type: 'checkbox', defaultValue: true },
    { name: 'error', type: 'text' },
    { name: 'story', type: 'relationship', relationTo: 'news-stories' },
    { name: 'user', type: 'relationship', relationTo: 'users' },
  ],
}
