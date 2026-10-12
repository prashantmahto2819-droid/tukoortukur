import type { Field } from 'payload'

export const seoField: Field = {
  name: 'seo',
  type: 'group',
  label: 'SEO (Google)',
  admin: {
    description: 'Khali chhodenge to title, summary aur main image apne aap use honge.',
  },
  fields: [
    {
      name: 'metaTitle',
      type: 'text',
      localized: true,
      maxLength: 70,
      admin: { description: 'Google result ka title (60 characters tak best).' },
    },
    {
      name: 'metaDescription',
      type: 'textarea',
      localized: true,
      maxLength: 170,
      admin: { description: 'Google result ka description (150–160 characters).' },
    },
    { name: 'ogImage', type: 'upload', relationTo: 'media', label: 'Share image (1200×630)' },
    { name: 'focusKeyword', type: 'text', admin: { description: 'Mukhya keyword, jaise "IPL 2026 final".' } },
    { name: 'noIndex', type: 'checkbox', defaultValue: false, label: 'Google se chhupayein (noindex)' },
  ],
}
