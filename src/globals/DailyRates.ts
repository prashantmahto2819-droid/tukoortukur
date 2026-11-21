import type { GlobalConfig } from 'payload'
import { isEditorOrAdmin } from '../access'

/**
 * 💰 "Aaj ke bhav": gold, silver, petrol, diesel — typed in by the desk each day from the official
 * published rates (there is no free, licensed live feed for these). Shown on /aaj with the date and source.
 */
export const DailyRates: GlobalConfig = {
  slug: 'daily-rates',
  label: 'Aaj ke bhav (sona, chandi, petrol)',
  admin: {
    group: '📰 Newsroom (Khabar)',
    description:
      'Roz subah bharein. Sona-chandi: IBJA (ibjarates.com) ya sthaniya sarafa sangh ka bhav. Petrol-diesel: IOCL / HPCL / BPCL ki site ya app par apne shahar ka bhav. Jis din ka bhav hai woh tareekh zaroor badlein — 2 din se purana bhav site par nahi dikhta.',
  },
  access: { read: () => true, update: isEditorOrAdmin },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'rateDate', type: 'date', required: true, label: 'Kis din ka bhav', admin: { width: '34%', date: { pickerAppearance: 'dayOnly', displayFormat: 'd MMM yyyy' } } },
        { name: 'city', type: 'text', defaultValue: 'रायपुर', label: 'Shahar', admin: { width: '33%' } },
        { name: 'sourceNote', type: 'text', defaultValue: 'IBJA / IOCL', label: 'Srot (site par dikhega)', admin: { width: '33%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'gold24', type: 'number', min: 0, label: 'Sona 24 carat (₹ / 10 gram)', admin: { width: '34%' } },
        { name: 'gold22', type: 'number', min: 0, label: 'Sona 22 carat (₹ / 10 gram)', admin: { width: '33%' } },
        { name: 'silver', type: 'number', min: 0, label: 'Chandi (₹ / kilo)', admin: { width: '33%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'petrol', type: 'number', min: 0, label: 'Petrol (₹ / litre)', admin: { width: '34%' } },
        { name: 'diesel', type: 'number', min: 0, label: 'Diesel (₹ / litre)', admin: { width: '33%' } },
        { name: 'lpg', type: 'number', min: 0, label: 'Rasoi gas 14.2 kg (₹)', admin: { width: '33%' } },
      ],
    },
  ],
}
