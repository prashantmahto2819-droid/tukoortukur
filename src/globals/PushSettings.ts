import type { GlobalConfig } from 'payload'
import { isAdmin } from '../access'

/** Push notification settings + the site's VAPID keys (created automatically, admin-only). */
export const PushSettings: GlobalConfig = {
  slug: 'push-settings',
  label: 'Push & Alerts',
  admin: { group: '📣 Push & Channels' },
  access: { read: isAdmin, update: isAdmin },
  fields: [
    {
      name: 'autoBreaking',
      type: 'checkbox',
      defaultValue: true,
      label: '🔴 Breaking khabar publish hote hi sabko notification apne aap jaaye',
    },
    {
      name: 'staffAlerts',
      type: 'checkbox',
      defaultValue: true,
      label: 'Nayi shikayat / review ke liye lekh aane par staff ko alert (jo staff site par notification chalu karein)',
    },
    {
      name: 'contactEmail',
      type: 'email',
      label: 'Push service ke liye sampark email (optional)',
    },
    {
      name: 'vapidPublic',
      type: 'text',
      label: 'Public key (apne aap banti hai)',
      admin: { readOnly: true },
    },
    { name: 'vapidPrivate', type: 'textarea', admin: { hidden: true } },
  ],
}
