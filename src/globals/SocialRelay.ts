import type { GlobalConfig } from 'payload'
import { isAdmin } from '../access'
import { relayEndpoints } from '../lib/relay'
import { staffWaEndpoints } from '../lib/staffWhatsapp'

/**
 * Auto-post to official channels / groups: when an article is published for the first time,
 * its link goes to every switched-on target here (Telegram channel/group, WhatsApp channel/group
 * through a relay API such as Whapi, or any webhook — Relay.app, Make, Zapier, n8n…).
 * Tokens are never stored here: only the NAME of a Cloudflare secret that holds them.
 */
export const SocialRelay: GlobalConfig = {
  slug: 'social-relay',
  label: 'Channel / Group auto-post',
  admin: {
    group: '📣 Push & Channels',
    description:
      'Khabar publish hote hi uska link chune hue channel/group mein apne aap jaata hai. Token yahan nahi likhein — Cloudflare → Workers → tukoor-tukur → Settings → Variables and Secrets mein Secret banayein (jaise TELEGRAM_BOT_TOKEN) aur neeche sirf uska NAAM likhein.',
  },
  access: { read: isAdmin, update: isAdmin },
  endpoints: [...relayEndpoints, ...staffWaEndpoints],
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
              defaultValue: 'vividrelay',
              label: 'Kahan',
              admin: { width: '40%' },
              options: [
                { label: 'WhatsApp — Vivid Relay (hamara apna gateway)', value: 'vividrelay' },
                { label: 'Telegram channel / group (Bot API)', value: 'telegram' },
                { label: 'WhatsApp — Whapi (bahari service)', value: 'whapi' },
                { label: 'Webhook / relay URL (Relay.app, Make, Zapier, n8n…)', value: 'webhook' },
              ],
            },
            { name: 'enabled', type: 'checkbox', defaultValue: true, label: 'Chalu', admin: { width: '20%' } },
          ],
        },
        {
          type: 'row',
          admin: { condition: (_, row) => row?.kind === 'vividrelay' },
          fields: [
            {
              name: 'relayUrl',
              type: 'text',
              defaultValue: 'https://relay.vividbrandify.com',
              label: 'Vivid Relay ka pata',
              admin: { width: '50%' },
            },
            {
              name: 'relayKey',
              type: 'text',
              label: 'Website key (Vivid Relay → Publisher → Websites)',
              admin: { width: '50%', description: 'Key yahan chalegi; Secret sirf Cloudflare mein (neeche uska naam)' },
            },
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
                condition: (_, row) => row?.kind === 'telegram' || row?.kind === 'whapi',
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
                description: 'Vivid Relay: website ka secret · Telegram: bot token · Whapi: token · Webhook: poora URL. Jaise VIVID_RELAY_SECRET',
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
              admin: {
                width: '60%',
                description: 'Category slug, comma se alag — jaise chhattisgarh, sports. Vivid Relay mein kis group/channel mein jaaye, ye wahan ke "routes" tay karte hain (category = yahi slug).',
              },
            },
            { name: 'breakingOnly', type: 'checkbox', label: 'Sirf 🔴 breaking', admin: { width: '20%' } },
            { name: 'withImage', type: 'checkbox', defaultValue: true, label: 'Photo ke saath', admin: { width: '20%' } },
          ],
        },
        { name: 'bulletin', type: 'checkbox', defaultValue: true, label: '🗞️ Roz ka bulletin bhi yahan bhejein' },
        {
          name: 'template',
          type: 'textarea',
          label: 'Post ka format',
          admin: {
            description:
              'Khaali = default (Vivid Relay mein khaali = wahan ka template). Shabd: {breaking} {title} {excerpt} {url} {category}. *bold* WhatsApp/Telegram dono mein bold dikhega.',
          },
        },
      ],
    },
    {
      type: 'collapsible',
      label: '🗞️ Roz ka bulletin (din ki badi khabrein ek sandesh mein)',
      admin: { initCollapsed: false },
      fields: [
        { name: 'bulletinEnabled', type: 'checkbox', defaultValue: false, label: '🟢 Bulletin apne aap bhejein' },
        {
          type: 'row',
          fields: [
            {
              name: 'bulletinTimes',
              type: 'text',
              defaultValue: '07:30, 19:30',
              label: 'Kab (bharatiya samay, 24 ghante wali ghadi)',
              admin: { width: '40%', description: 'Comma se alag — jaise 07:30, 19:30' },
              validate: (v: unknown) =>
                !v || String(v).split(/[,;\s]+/).filter(Boolean).every((x) => /^([01]?\d|2[0-3])[:.][0-5]\d$/.test(x))
                  ? true
                  : 'Samay aise likhein: 07:30, 19:30',
            },
            { name: 'bulletinCount', type: 'number', defaultValue: 5, min: 1, max: 10, label: 'Kitni khabrein', admin: { width: '20%' } },
            { name: 'bulletinTitle', type: 'text', defaultValue: 'आज की बड़ी खबरें', label: 'Sheershak', admin: { width: '40%' } },
          ],
        },
        { name: 'bulletinLast', type: 'text', admin: { hidden: true } },
      ],
    },
    {
      type: 'collapsible',
      label: '👥 Team ko WhatsApp soochna (reporter ko khabar saunpne par)',
      admin: {
        initCollapsed: false,
        description:
          'AI News Desk mein kisi reporter ko khabar saunpte hi use WhatsApp par sandesh jaata hai — us mobile number par jo uski staff profile (Team → naam → Mobile) mein hai. Sandesh Vivid Relay ke ek jude hue number se seedha jaata hai.',
      },
      fields: [
        { name: 'staffNotify', type: 'checkbox', defaultValue: false, label: '🟢 Reporter ko WhatsApp bhejein' },
        {
          type: 'row',
          fields: [
            { name: 'staffRelayUrl', type: 'text', defaultValue: 'https://relay.vividbrandify.com', label: 'Vivid Relay ka pata', admin: { width: '34%' } },
            {
              name: 'staffSession',
              type: 'text',
              label: 'Kis number se (Vivid Relay → Numbers mein number ka naam)',
              admin: { width: '33%', description: 'Jaise 930000' },
            },
            {
              name: 'staffSecretName',
              type: 'text',
              defaultValue: 'VIVID_RELAY_API_KEY',
              label: 'Cloudflare secret ka NAAM (API key)',
              admin: { width: '33%', description: 'Vivid Relay → API keys se bani key ko Cloudflare mein isi naam ke Secret mein rakhein' },
              validate: (v: unknown) => (!v || /^[A-Z][A-Z0-9_]{2,60}$/.test(String(v)) ? true : 'Sirf secret ka naam (CAPITAL_LETTERS), key khud nahi'),
            },
          ],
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
