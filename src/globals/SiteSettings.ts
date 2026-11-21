import type { GlobalConfig } from 'payload'
import { isAdmin } from '../access'

/** One place to control branding, social links, breaking ticker, analytics and ads. */
export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: 'Site Settings',
  admin: { group: '⚙️ Settings & Team' },
  access: { read: () => true, update: isAdmin },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Brand',
          fields: [
            { name: 'siteName', type: 'text', defaultValue: 'Tukoor Tukur' },
            { name: 'siteNameHi', type: 'text', defaultValue: 'टुकूर टुकुर' },
            { name: 'tagline', type: 'text', localized: true, defaultValue: 'हर ख़बर पर नज़र' },
            { name: 'logo', type: 'upload', relationTo: 'media' },
            { name: 'defaultShareImage', type: 'upload', relationTo: 'media', label: 'Default share image (1200×630)' },
            {
              name: 'homeSeoDescription',
              type: 'textarea',
              localized: true,
              defaultValue:
                'Tukoor Tukur पर पढ़ें देश-विदेश, खेल, हेल्थ, साइंस, क्राइम और वायरल ख़बरें — सबसे तेज़ अपडेट, रील्स और वेब स्टोरीज़।',
            },
          ],
        },
        {
          label: 'Breaking Ticker',
          fields: [
            {
              name: 'tickerItems',
              type: 'array',
              localized: true,
              label: 'Manual ticker lines',
              admin: {
                description:
                  'Yahan likhi lines + pichhle 24 ghante ki "Breaking" news, dono ticker mein chalengi.',
              },
              fields: [
                { name: 'text', type: 'text', required: true },
                { name: 'link', type: 'text' },
              ],
            },
          ],
        },
        {
          label: 'Social',
          fields: [
            { name: 'instagram', type: 'text' },
            { name: 'facebook', type: 'text' },
            { name: 'youtube', type: 'text' },
            { name: 'x', type: 'text', label: 'X / Twitter' },
            { name: 'whatsappChannel', type: 'text', label: 'WhatsApp Channel link' },
            { name: 'telegram', type: 'text' },
            {
              name: 'googleNews',
              type: 'text',
              label: 'Google News publication link',
              admin: { description: 'Publisher Center mein site judne ke baad milne wala link (news.google.com/publications/…). Bharne par "Google News par follow karein" button dikhega.' },
            },
            { name: 'contactEmail', type: 'email' },
          ],
        },
        {
          label: 'Legal (IT Rules 2021)',
          description:
            'IT Rules 2021 ke tahat digital news publisher ko Grievance Officer ki jaankari site par dikhani zaroori hai.',
          fields: [
            {
              name: 'hideAiNote',
              type: 'checkbox',
              defaultValue: false,
              label: '🤖 Khabar ke neeche "AI ki sahayta li gayi" wali line na dikhayein',
              admin: { description: 'Band rakhna behtar hai (paardarshita, Google aur pathak dono ke liye). Chalu karne par line khabar se hat jaati hai; Editorial Policy page mein AI ke istemal ka zikr zaroor rakhein.' },
            },
            { name: 'publisherName', type: 'text', label: 'Publisher / Company ka naam' },
            { name: 'editorName', type: 'text', label: 'Editor (Sampadak) ka naam' },
            { name: 'registeredAddress', type: 'textarea', label: 'Registered address (India)' },
            {
              name: 'grievance',
              type: 'group',
              label: 'Grievance Officer (shikayat adhikari)',
              admin: { description: 'India mein rehne wala vyakti. Shikayat ka 24 ghante mein acknowledge aur 15 din mein hal zaroori.' },
              fields: [
                { name: 'name', type: 'text' },
                { name: 'designation', type: 'text', defaultValue: 'Grievance Officer' },
                { name: 'email', type: 'email' },
                { name: 'phone', type: 'text' },
                { name: 'address', type: 'textarea' },
              ],
            },
            {
              name: 'notifyEmail',
              type: 'email',
              // internal address — never in the public API
              access: { read: ({ req: { user } }: any) => user?.role === 'admin' },
              label: 'Nayi shikayat ki soochna kis email par (optional)',
            },
          ],
        },
        {
          label: '📩 Newsletter',
          description:
            'Email se judne wale pathakon ko badi khabrein. Pehle Cloudflare mein Email Sending chalu karein. Dekhne ke liye: /api/subscribers/newsletter-preview · kahan tak gaya: /api/subscribers/newsletter-status (Admin login ke saath kholein).',
          fields: [
            { name: 'newsletterEnabled', type: 'checkbox', defaultValue: false, label: '🟢 Newsletter apne aap bhejein' },
            {
              type: 'row',
              fields: [
                {
                  name: 'newsletterDay',
                  type: 'select',
                  defaultValue: 'sun',
                  label: 'Kab',
                  admin: { width: '50%', description: 'Cloudflare mahine mein 3,000 mail deta hai: 700 se zyada subscriber hon to saptahik hi rakhein.' },
                  options: [
                    { label: 'Har ravivaar (saptahik)', value: 'sun' },
                    { label: 'Har somvaar', value: 'mon' },
                    { label: 'Har mangalvaar', value: 'tue' },
                    { label: 'Har budhvaar', value: 'wed' },
                    { label: 'Har guruvaar', value: 'thu' },
                    { label: 'Har shukravaar', value: 'fri' },
                    { label: 'Har shanivaar', value: 'sat' },
                    { label: 'Roz', value: 'daily' },
                  ],
                },
                {
                  name: 'newsletterTime',
                  type: 'text',
                  defaultValue: '08:00',
                  label: 'Samay (bharatiya, 24 ghante)',
                  admin: { width: '50%' },
                  validate: (v: unknown) => (!v || /^([01]?\d|2[0-3])[:.][0-5]\d$/.test(String(v).trim()) ? true : 'Aise likhein: 08:00'),
                },
              ],
            },
          ],
        },
        {
          label: 'Analytics & Ads',
          fields: [
            {
              name: 'gaMeasurementId',
              type: 'text',
              label: 'Google Analytics 4 ID',
              admin: { description: 'G-XXXXXXX' },
            },
            {
              name: 'googleSiteVerification',
              type: 'text',
              label: 'Google Search Console verification code',
            },
            {
              name: 'adsEnabled',
              type: 'checkbox',
              defaultValue: false,
              label: 'Ads chalu karein (AdSense approve hone ke baad)',
            },
            {
              name: 'adsenseClient',
              type: 'text',
              label: 'AdSense publisher ID',
              admin: { description: 'ca-pub-XXXXXXXXXXXXXXXX' },
            },
            {
              name: 'adSlots',
              type: 'group',
              label: 'Ad unit slot IDs',
              fields: [
                { name: 'header', type: 'text', label: 'Header banner' },
                { name: 'inArticle', type: 'text', label: 'Article ke beech' },
                { name: 'sidebar', type: 'text', label: 'Sidebar' },
                { name: 'feed', type: 'text', label: 'List/feed ke beech' },
                { name: 'footer', type: 'text', label: 'Footer' },
              ],
            },
            {
              name: 'adsTxt',
              type: 'textarea',
              label: 'ads.txt content',
              admin: {
                description: 'AdSense ka diya hua line paste karein. Ye /ads.txt par dikhega.',
              },
            },
          ],
        },
      ],
    },
  ],
}
