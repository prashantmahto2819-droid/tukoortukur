import type { CollectionConfig, FieldAccess } from 'payload'
import type { Where } from 'payload'
import { ROLE_OPTIONS, hasRole, isActiveUser, isAdmin, isAdminField } from '../access'
import { slugField } from '../fields/slug'

/** Private staff details: visible only to admin/editor and to the person themself. */
const selfOrManager: FieldAccess = ({ req: { user }, doc, id }) =>
  Boolean(user) && (hasRole(user, 'admin', 'editor') || String(user!.id) === String(doc?.id ?? id ?? ''))

/**
 * Team (staff) accounts. Admin creates the login here; the account works only after the
 * admin marks it "Verified / Active". Public author pages show only name, photo, designation,
 * bio, beats and social links — phone, email and verification details stay private (DPDP).
 */
export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Team Member', plural: 'Team (Staff)' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'role', 'status', 'designation', 'email'],
    group: '⚙️ Settings & Team',
    description:
      'Naya reporter/editor/columnist: "Create New" → email + password + role bharein. Pehchaan jaanchne ke baad Status "Verified / Active" karein — tabhi wo login karke kaam kar payenge.',
    listSearchableFields: ['name', 'email', 'designation'],
  },
  auth: {
    tokenExpiration: 60 * 60 * 24 * 7,
    maxLoginAttempts: 7,
    lockTime: 15 * 60 * 1000,
    forgotPassword: {
      generateEmailSubject: () => 'Tukoor Tukur — naya password banayein',
      generateEmailHTML: (args: any) => {
        const site = (process.env.SITE_URL || 'https://tukoortukur.com').replace(/\/$/, '')
        const link = `${site}/admin/reset/${args?.token}`
        return `<div style="font-family:Arial,sans-serif;font-size:16px;color:#0e1a2b;line-height:1.6"><p>Namaste ${args?.user?.name || ''},</p><p>Tukoor Tukur admin ka naya password banane ke liye neeche button dabayein. Ye link 1 ghante tak chalega.</p><p><a href="${link}" style="display:inline-block;background:#0a4ba0;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:bold">Naya password banayein</a></p><p style="font-size:13px;color:#5d6b7f">Agar aapne ye request nahi ki, to is email ko chhod dein — aapka password nahi badlega.</p></div>`
      },
    },
  },
  access: {
    // Only verified, active staff can open the admin panel
    admin: ({ req: { user } }) => isActiveUser(user),
    // Public (author pages) sees only active staff; private fields have their own access below
    read: ({ req: { user } }) =>
      isActiveUser(user) ? true : ({ or: [{ status: { equals: 'active' } }, { status: { exists: false } }] } as Where),
    create: isAdmin,
    delete: isAdmin,
    update: ({ req: { user } }) => {
      if (!user) return false
      if (hasRole(user, 'admin')) return true
      return { id: { equals: user.id } }
    },
  },
  hooks: {
    // NOTE: never strip `sessions` in an afterRead hook — Payload's login check reads the user
    // through the Local API and needs them (it logged everyone out). The built-in sessions
    // field is already readable only by the account owner.
    beforeChange: [
      async ({ data, originalDoc, operation, req }) => {
        // The very first account must be an active admin, otherwise nobody can manage the site
        if (operation === 'create') {
          const { totalDocs } = await req.payload.count({ collection: 'users', req })
          if (totalDocs === 0) {
            data.role = 'admin'
            data.status = 'active'
          }
          // New staff wait for verification unless the admin already marked them active
          if (!data.status) data.status = 'pending'
        }
        // Record who verified the person and when
        if (data.status === 'active' && originalDoc?.status !== 'active' && req.user) {
          data.verifiedBy = req.user.id
          data.verifiedAt = new Date().toISOString()
        }
        if (data.conductAccepted && !originalDoc?.conductAccepted) {
          data.conductAcceptedAt = new Date().toISOString()
        }
        return data
      },
    ],
  },
  fields: [
    {
      // Override default auth email so the public API never exposes staff emails
      name: 'email',
      type: 'email',
      required: true,
      unique: true,
      label: 'Login email',
      access: { read: selfOrManager },
    },
    { name: 'name', type: 'text', required: true, label: 'Poora naam' },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Profile (site par dikhega)',
          fields: [
            { name: 'photo', type: 'upload', relationTo: 'media', label: 'Profile photo (chehra saaf dikhe)' },
            {
              name: 'designation',
              type: 'text',
              label: 'Pad (Designation)',
              admin: { description: 'Jaise "Senior Reporter, Khel" ya "Stambhkar — Gaon Ki Baat"' },
            },
            {
              name: 'bio',
              type: 'textarea',
              maxLength: 400,
              label: 'Parichay (2–3 line)',
              admin: { description: 'Anubhav, kshetra, kis vishay par likhte hain — Google bhi isse lekhak ki vishwasniyata samajhta hai.' },
            },
            {
              name: 'beats',
              type: 'relationship',
              relationTo: 'categories',
              hasMany: true,
              label: 'Kin vishayon par likhte hain (Beat)',
            },
            {
              name: 'social',
              type: 'group',
              label: 'Social links',
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'x', type: 'text', label: 'X / Twitter URL', admin: { width: '33%' } },
                    { name: 'instagram', type: 'text', label: 'Instagram URL', admin: { width: '33%' } },
                    { name: 'linkedin', type: 'text', label: 'LinkedIn URL', admin: { width: '33%' } },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Sampark (private)',
          description: 'Ye jaankari sirf Admin/Editor aur khud us vyakti ko dikhti hai — site par kabhi nahi.',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'phone', type: 'text', label: 'Mobile', access: { read: selfOrManager }, admin: { width: '50%' } },
                { name: 'city', type: 'text', label: 'Shahar / Zila', access: { read: selfOrManager }, admin: { width: '50%' } },
              ],
            },
            {
              name: 'joinedOn',
              type: 'date',
              label: 'Judne ki taareekh',
              access: { read: selfOrManager, update: isAdminField },
              admin: { date: { pickerAppearance: 'dayOnly' } },
            },
            {
              name: 'conductAccepted',
              type: 'checkbox',
              label: 'Maine Tukoor Tukur ki sampadkiya aachar-sanhita padh li hai aur maanunga/maanungi (sach, nishpakshta, peedit ki pehchaan gupt, bina permission photo nahi)',
              access: { read: selfOrManager },
            },
            {
              name: 'conductAcceptedAt',
              type: 'date',
              access: { read: selfOrManager, update: () => false },
              admin: { readOnly: true, condition: (d) => Boolean(d?.conductAccepted) },
            },
          ],
        },
        {
          label: 'Verification (Admin)',
          description:
            'Pehchaan dekhne ke baad sirf ID ka prakar aur aakhri 4 ank likhein. Poora Aadhaar/PAN number ya uski photo yahan kabhi upload na karein (DPDP Act).',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'idType',
                  type: 'select',
                  label: 'ID ka prakar',
                  access: { read: selfOrManager, update: isAdminField },
                  admin: { width: '50%' },
                  options: [
                    { label: 'Aadhaar', value: 'aadhaar' },
                    { label: 'PAN', value: 'pan' },
                    { label: 'Voter ID', value: 'voter' },
                    { label: 'Driving Licence', value: 'dl' },
                    { label: 'Press / Media ID', value: 'press' },
                  ],
                },
                {
                  name: 'idLast4',
                  type: 'text',
                  label: 'ID ke aakhri 4 ank',
                  maxLength: 4,
                  access: { read: selfOrManager, update: isAdminField },
                  admin: { width: '50%' },
                  validate: (v: unknown) =>
                    v == null || v === '' || /^[0-9A-Za-z]{4}$/.test(String(v)) ? true : 'Sirf aakhri 4 ank/akshar',
                },
              ],
            },
            {
              name: 'adminNotes',
              type: 'textarea',
              label: 'Admin note (private)',
              access: { read: ({ req: { user } }) => hasRole(user, 'admin', 'editor'), update: isAdminField },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'verifiedBy',
                  type: 'relationship',
                  relationTo: 'users',
                  access: { read: selfOrManager, update: () => false },
                  admin: { readOnly: true, width: '50%' },
                },
                {
                  name: 'verifiedAt',
                  type: 'date',
                  access: { read: selfOrManager, update: () => false },
                  admin: { readOnly: true, width: '50%' },
                },
              ],
            },
          ],
        },
      ],
    },
    // ---------- Sidebar ----------
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'author',
      saveToJWT: true,
      access: { read: ({ req: { user } }) => Boolean(user), update: isAdminField },
      admin: { position: 'sidebar' },
      options: ROLE_OPTIONS,
    },
    {
      name: 'status',
      type: 'select',
      // No database default: accounts made before this field existed stay active (null = active)
      saveToJWT: true,
      label: 'Account status',
      access: { read: ({ req: { user } }) => Boolean(user), update: isAdminField },
      admin: {
        position: 'sidebar',
        description: 'Naya account Pending rehta hai. Pending / Suspended account admin panel nahi khol sakta.',
      },
      options: [
        { label: '⏳ Pending — jaanch baaki', value: 'pending' },
        { label: '✅ Verified / Active', value: 'active' },
        { label: '⛔ Suspended — kaam band', value: 'suspended' },
      ],
    },
    slugField('name'),
  ],
  versions: false,
}
