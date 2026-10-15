import type { Block } from 'payload'

/** Put any Slider Studio slider inside a Page or a news article. */
export const SliderBlock: Block = {
  slug: 'slider',
  interfaceName: 'SliderBlock',
  labels: { singular: 'Slider (Slider Studio)', plural: 'Sliders' },
  fields: [
    {
      name: 'slider',
      type: 'relationship',
      relationTo: 'sliders',
      required: true,
      admin: { description: 'Admin → Design → Slider Studio mein bana slider chunein.' },
    },
  ],
}
