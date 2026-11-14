import type { GlobalConfig } from 'payload'
import { isAdmin } from '../access'
import { relayEndpoints } from '../lib/relay'

/**
 * Auto-post to official channels / groups: when an article is published for the first time,
 * its link goes to every switched-on target here (Telegram channel/group, WhatsApp channel/group
 * through a relay API such as Whapi, or any webhook — Relay.app, Make, Zapier, n8n…).
 * Tokens are never stored here: only the NAME of a Cloudflare secret that holds them.
 */
export const SocialRelay: GlobalConfig = {
  slug: 'social-relay',
  label: '📣 Channel / Group auto-post',
  admin: {
    group: 'Audience',
    description:
      'Khabar publish hote hi uska link chune hue channel/group mein apne aap jaata hai. Token yahan nahi likhein — Cloudflare → Workers → tukoor-tukur → Settings → Variables and Secrets mein Secret banayein (jaise TELEGRAM_BOT_TOKEN) aur neeche sirf uska NAAM likhein.',
  },
  access: { read: isAdmin, update: isAdmin },
  endpoints: relayEndpoints,
  fields: [
    { name: 'enabled', type: 'checkbox', defaultValue: true, label: '🟢 Auto-post chalu' },
    {
      name: 'targets',
      type: 'array',
      label: 'Channel / Group',
      labels: { singular: 'Channel / Group', plural: 'Channels / Groups' },
      admin: { initCollapsed: false, components: { RowLabel: '/components/admin/RelayRowLabel#RelayRowLabel' } },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'label', type: 'text', required: true, label: 'Naam (sirf aapke liye)', admin: { width: '40%' } },
            {
              name: 'kind',
              type: 'select',
              required: true,
              defaultValue: 'telegram',
              label: 'Kahan',
              admin: { width: '40%' },
              options: [
                { label: 'Telegram channel / group (Bot API)', value: 'telegram' },
                { label: 'WhatsApp channel / group (Whapi relay API)', value: 'whapi' },
                { label: 'Webhook / relay URL (Relay.app, Make, Zapier, n8n…)', value: 'webhook' },
              ],
            },
            { name: 'enabled', type: 'checkbox', defaultValue: true, label: 'Chalu', admin: { width: '20%' } },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'chatId',
              type: 'text',
              label: 'Channel / Group ID',
              admin: {
                width: '50%',
                condition: (_, row) => row?.kind !== 'webhook',
                description: 'Telegram: @channelname ya -100… · WhatsApp channel: …@newsletter · WhatsApp group: …@g.us',
              },
            },
            {
              name: 'secretName',
              type: 'text',
              required: true,
              label: 'Cloudflare secret ka NAAM',
              admin: {
                width: '50%',
                description: 'Telegram: bot token · Whapi: API token · Webhook: poora URL. Jaise TELEGRAM_BOT_TOKEN',
              },
              validate: (v: unknown) =>
                typeof v === 'string' && /^[A-Z][A-Z0-9_]{2,60}$/.test(v)
                  ? true
                  : 'Sirf secret ka naam (CAPITAL_LETTERS_AUR_UNDERSCORE), token khud nahi',
            },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'categories',
              type: 'text',
              label: 'Sirf in category ki khabrein (khaali = sab)',
              admin: { width: '60%', description: 'Category slug, comma se alag — jaise chhattisgarh, sports' },
            },
            { name: 'breakingOnly', type: 'checkbox', label: 'Sirf 🔴 breaking', admin: { width: '20%' } },
            { name: 'withImage', type: 'checkbox', defaultValue: true, label: 'Photo ke saath', admin: { width: '20%' } },
          ],
        },
        {
          name: 'template',
          type: 'textarea',
          label: 'Post ka format',
          admin: {
            description:
              'Khaali = default. Shabd: {breaking} {title} {excerpt} {url} {category}. *bold* WhatsApp/Telegram dono mein bold dikhega.',
          },
        },
      ],
    },
    {
      name: 'tools',
      type: 'ui',
      admin: { components: { Field: '/components/admin/RelayTools#RelayTools' } },
    },
  ],
}
