import type { Block } from 'payload'

/** Social/video embed inside article text: YouTube, Shorts, Instagram, X, Facebook. */
export const EmbedBlock: Block = {
  slug: 'embed',
  interfaceName: 'EmbedBlock',
  labels: { singular: 'Embed (YouTube / Insta / X)', plural: 'Embeds' },
  fields: [
    {
      name: 'url',
      type: 'text',
      required: true,
      admin: { description: 'Post ya video ka poora link paste karein.' },
    },
    { name: 'caption', type: 'text' },
  ],
}
