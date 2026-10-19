import type { CollectionConfig } from 'payload'
import { isAdmin, isEditorOrAdmin, isLoggedIn } from '../access'

/**
 * AI News Desk — where news comes from. Each source is read on a schedule (RSS/Atom feed, or a
 * list page whose article links match a pattern). Its "rights" decide what the desk may do:
 *  - open / press / licensed → text may be used (with credit) and drafted by AI
 *  - signal → newspaper headline + link only, shown to editors as a tip; never sent to AI
 */
export const NewsSources: CollectionConfig = {
  slug: 'news-sources',
  labels: { singular: 'News Source', plural: 'AI Desk — स्रोत' },
  admin: {
    group: '🤖 AI News Desk',
    useAsTitle: 'name',
    defaultColumns: ['name', 'region', 'rights', 'active', 'lastFetchedAt', 'lastError', 'itemsTotal'],
    listSearchableFields: ['name', 'url'],
    description:
      'Khabron ke srot. "Adhikaar" sahi chunein: Sarkari/khule srot ka text AI istemal kar sakta hai; akhbaar sirf "Sanket" (headline + link) rahenge. Default list: AI Desk → Srot → "Default list load karein".',
  },
  access: {
    read: isLoggedIn,
    create: isAdmin,
    update: isEditorOrAdmin,
    delete: isAdmin,
  },
  fields: [
    { name: 'name', type: 'text', required: true, label: 'Naam' },
    {
      type: 'row',
      fields: [
        {
          name: 'kind',
          type: 'select',
          required: true,
          defaultValue: 'govt',
          label: 'Prakar',
          admin: { width: '33%' },
          options: [
            { label: '🏛️ Sarkari', value: 'govt' },
            { label: '📡 Agency (paid)', value: 'agency' },
            { label: '🌍 Antarrashtriya sanstha', value: 'intl' },
            { label: '🏏 Khel sanstha', value: 'sports' },
            { label: '📰 Akhbaar / channel (sanket)', value: 'signal' },
            { label: '🛡️ Fact check', value: 'factcheck' },
            { label: '🔥 Trends (log kya khoj rahe hain)', value: 'trends' },
          ],
        },
        {
          name: 'region',
          type: 'select',
          required: true,
          defaultValue: 'national',
          label: 'Kshetra',
          admin: { width: '33%' },
          options: [
            { label: 'Chhattisgarh', value: 'cg' },
            { label: 'Desh', value: 'national' },
            { label: 'Duniya', value: 'world' },
            { label: 'Khel', value: 'sports' },
          ],
        },
        {
          name: 'rights',
          type: 'select',
          required: true,
          defaultValue: 'open',
          label: 'Adhikaar',
          admin: { width: '33%' },
          options: [
            { label: '✅ Khula (credit ke saath text + photo)', value: 'open' },
            { label: '📄 Press release (text; photo sirf jab saath diya ho)', value: 'press' },
            { label: '💳 Licence / subscription', value: 'licensed' },
            { label: '🟡 Sirf sanket (headline + link)', value: 'signal' },
          ],
        },
      ],
    },
    {
      name: 'url',
      type: 'text',
      required: true,
      label: 'Feed / page URL',
      admin: {
        description:
          'RSS/Atom feed ka link. Feed na pata ho to website ka home page daal dein — system RSS apne aap dhoondh lega.',
      },
      validate: (v: unknown) => (typeof v === 'string' && /^https?:\/\/[^\s]+$/i.test(v.trim()) ? true : 'http(s):// se shuru hone wala poora link'),
    },
    {
      type: 'row',
      fields: [
        {
          name: 'feedType',
          type: 'select',
          defaultValue: 'rss',
          label: 'Kaise padhein',
          admin: { width: '33%' },
          options: [
            { label: 'RSS / Atom feed', value: 'rss' },
            { label: 'Web page (links ki list)', value: 'page' },
          ],
        },
        {
          name: 'linkPattern',
          type: 'text',
          label: 'Article link pattern (page ke liye)',
          admin: {
            width: '33%',
            condition: (d) => d?.feedType === 'page',
            description: 'Khabar ke link mein jo hissa hamesha hota hai, jaise "/news-detail/" ya "PressRelease"',
          },
        },
        {
          name: 'lang',
          type: 'select',
          defaultValue: 'hi',
          label: 'Bhasha',
          admin: { width: '33%' },
          options: [
            { label: 'हिन्दी', value: 'hi' },
            { label: 'English', value: 'en' },
          ],
        },
      ],
    },
    {
      name: 'skipPattern',
      type: 'text',
      label: 'In shabdon wali headline chhod dein',
      admin: {
        description: 'Kaam ki na hone wali roz ki suchnayein hatane ke liye, "|" se alag: jaise "Appeal No|Recovery Certificate|Money Market"',
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'defaultCategory',
          type: 'relationship',
          relationTo: 'categories',
          label: 'Default category',
          admin: { width: '50%', description: 'Khaali = khabar ke shabdon se apne aap.' },
        },
        {
          name: 'creditLine',
          type: 'text',
          label: 'Credit line',
          admin: { width: '50%', description: 'Har khabar ke neeche: jaise "स्रोत: PIB" ya "(हिन्दुस्थान समाचार)"' },
        },
      ],
    },
    { name: 'active', type: 'checkbox', defaultValue: true, label: 'Chalu', admin: { position: 'sidebar' } },
    {
      name: 'intervalMin',
      type: 'number',
      defaultValue: 15,
      min: 5,
      max: 1440,
      label: 'Har kitne minute mein padhein',
      admin: { position: 'sidebar' },
    },
    {
      type: 'collapsible',
      label: '💳 Paid / licence (agency, akhbaar syndication)',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'authSecret',
          type: 'text',
          label: 'Login secret ka naam',
          admin: {
            description:
              'Agency ka password/API key yahan na likhein. Cloudflare → Worker → Settings → Variables mein secret banayein (jaise HS_FEED_AUTH = "Bearer xxx") aur yahan sirf uska naam likhein.',
          },
          validate: (v: unknown) => (v == null || v === '' || /^[A-Z][A-Z0-9_]{2,40}$/.test(String(v)) ? true : 'Sirf CAPITAL_AKSHAR_AUR_ANK'),
        },
        {
          type: 'row',
          fields: [
            { name: 'monthlyLimit', type: 'number', label: 'Mahine mein kitni khabrein (plan)', admin: { width: '50%' } },
            { name: 'contractEnds', type: 'date', label: 'Anubandh khatm', admin: { width: '50%', date: { pickerAppearance: 'dayOnly' } } },
          ],
        },
      ],
    },
    {
      type: 'collapsible',
      label: '📊 Haal (apne aap)',
      admin: { position: 'sidebar', initCollapsed: false },
      fields: [
        { name: 'lastFetchedAt', type: 'date', label: 'Aakhri baar padha', admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
        { name: 'lastOkAt', type: 'date', label: 'Aakhri safal', admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
        { name: 'lastError', type: 'text', label: 'Aakhri galti', admin: { readOnly: true } },
        { name: 'failCount', type: 'number', defaultValue: 0, admin: { readOnly: true } },
        { name: 'itemsTotal', type: 'number', defaultValue: 0, label: 'Kul khabrein mili', admin: { readOnly: true } },
        { name: 'approvedCount', type: 'number', defaultValue: 0, label: 'Manzoor', admin: { readOnly: true } },
        { name: 'rejectedCount', type: 'number', defaultValue: 0, label: 'Asvikaar', admin: { readOnly: true } },
        { name: 'discoveredFrom', type: 'text', label: 'Feed yahan se mila', admin: { readOnly: true, condition: (d) => Boolean(d?.discoveredFrom) } },
      ],
    },
  ],
}
