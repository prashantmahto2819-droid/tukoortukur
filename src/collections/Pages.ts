import type { CollectionConfig } from 'payload'
import { BlocksFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
import { EmbedBlock } from '../blocks/Embed'
import { SliderBlock } from '../blocks/Slider'
import { anyone, isEditorOrAdmin, staffOnly } from '../access'
import { seoField } from '../fields/seo'
import { slugField } from '../fields/slug'
import { autoTranslate, autoTranslatedField } from '../lib/translate'

/** Static pages: About, Contact, Privacy Policy, Disclaimer, Terms… (needed for AdSense approval). */
export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: { singular: 'Page', plural: 'Pages (About, Privacy…)' },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'slug', 'showInFooter'], group: '🎨 Site Design' },
  access: { read: anyone, readVersions: staffOnly, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isEditorOrAdmin },
  hooks: {
    afterChange: [
      autoTranslate((doc, job) => {
        const d: any = {}
        job.add(doc.title, (v) => (d.title = v))
        d.content = job.addRich(doc.content)
        return d
      }),
    ],
  },
  fields: [
    { name: 'title', type: 'text', required: true, localized: true },
    {
      name: 'content',
      type: 'richText',
      required: true,
      localized: true,
      // "/" → Slider (Slider Studio) or Embed blocks anywhere in the page
      editor: lexicalEditor({
        features: ({ defaultFeatures }) => [...defaultFeatures, BlocksFeature({ blocks: [EmbedBlock, SliderBlock] })],
      }),
    },
    slugField('title', { reserved: true }),
    { name: 'showInFooter', type: 'checkbox', defaultValue: true, admin: { position: 'sidebar' } },
    seoField,
    autoTranslatedField,
  ],
}
