import type { CollectionConfig } from 'payload'
import { anyone, isEditorOrAdmin, isLoggedIn } from '../access'
import { compressImage } from '../hooks/compressImage'
import { videoEndpoints } from '../lib/videoCompress'

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Photo / File', plural: 'Media Library' },
  admin: {
    group: '🗂️ Library',
    defaultColumns: ['filename', 'alt', 'credit', 'aiGenerated', 'filesize', 'updatedAt'],
    listSearchableFields: ['filename', 'alt', 'caption', 'credit'],
    description:
      'Photos ko folders mein rakhein (jaise "Khel 2026", "Reporters", "Ads"). Har upload apne aap WebP mein compress hota hai (max 2000px).',
  },
  // Folders: "Browse by folder" to keep photos organised
  folders: true,
  hooks: { beforeOperation: [compressImage] },
  endpoints: videoEndpoints,
  access: {
    read: anyone,
    create: isLoggedIn,
    // changing an existing file (site logo, a colleague's photo) is for editors/admin only
    update: isEditorOrAdmin,
    delete: isEditorOrAdmin,
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
      label: 'Alt text',
      admin: { description: 'Photo mein kya hai, 1 line mein (Google Images aur accessibility ke liye).' },
    },
    { name: 'caption', type: 'text' },
    {
      name: 'originalSize',
      type: 'number',
      label: 'Original size (bytes) — compress se pehle',
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      name: 'credit',
      type: 'text',
      admin: { description: 'Photo kahan se li: "Tukoor Tukur", "PTI", "Instagram/@xyz" — bina permission doosron ki photo na lagayein.' },
    },
    {
      name: 'aiGenerated',
      type: 'checkbox',
      defaultValue: false,
      label: '🤖 AI se bana chitra (site par "AI चित्रण" label dikhega)',
      admin: { description: 'ChatGPT/Gemini/kisi bhi AI se banayi photo par zaroor tick karein — paathakon ka bharosa aur IT niyam.' },
    },
  ],
  upload: {
    // Compression: src/hooks/compressImage.ts (Cloudflare Images) — max 2000px WebP, apne aap
    crop: false,
    focalPoint: false,
    mimeTypes: ['image/*', 'video/mp4', 'video/webm'],
  },
}
