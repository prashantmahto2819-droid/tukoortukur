import type { CollectionConfig } from 'payload'
import { anyone, isEditorOrAdmin, isLoggedIn } from '../access'

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Photo / File', plural: 'Media Library' },
  admin: { group: 'Content', defaultColumns: ['filename', 'alt', 'credit', 'updatedAt'] },
  access: {
    read: anyone,
    create: isLoggedIn,
    update: isLoggedIn,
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
      name: 'credit',
      type: 'text',
      admin: { description: 'Photo kahan se li: "Tukur Tukoor", "PTI", "Instagram/@xyz" — bina permission doosron ki photo na lagayein.' },
    },
  ],
  upload: {
    // Resizing (sharp) Workers par nahi chalta — photo upload se pehle 1200px wide WebP mein compress karein
    crop: false,
    focalPoint: false,
    mimeTypes: ['image/*', 'video/mp4', 'video/webm'],
  },
}
