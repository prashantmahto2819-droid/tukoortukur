import type { CollectionConfig } from 'payload'
import { anyone, isAdmin, isAdminField } from '../access'
import { slugField } from '../fields/slug'

/** Staff accounts: admin, editor, author. Public author pages use name/bio/photo. */
export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Team Member', plural: 'Team (Authors)' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'role'],
    group: 'Settings',
  },
  auth: { tokenExpiration: 60 * 60 * 24 * 7 },
  access: {
    read: anyone, // author pages are public; auth fields stay hidden
    create: isAdmin,
    delete: isAdmin,
    update: ({ req: { user } }) => {
      if (!user) return false
      if ((user as any).role === 'admin') return true
      return { id: { equals: user.id } }
    },
  },
  fields: [
    {
      // Override default auth email so the public API never exposes staff emails
      name: 'email',
      type: 'email',
      required: true,
      unique: true,
      access: { read: ({ req: { user } }) => Boolean(user) },
    },
    { name: 'name', type: 'text', required: true },
    slugField('name'),
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'author',
      saveToJWT: true,
      access: { update: isAdminField },
      hooks: {
        // The very first account (created at /admin) must be an admin, otherwise nobody can
        // manage users, settings, categories or pages.
        beforeChange: [
          async ({ value, operation, req }) => {
            if (operation === 'create') {
              const { totalDocs } = await req.payload.count({ collection: 'users', req })
              if (totalDocs === 0) return 'admin'
            }
            return value
          },
        ],
      },
      options: [
        { label: 'Admin (sab kuch)', value: 'admin' },
        { label: 'Editor (sabki news edit/publish)', value: 'editor' },
        { label: 'Author (sirf apni news)', value: 'author' },
      ],
    },
    { name: 'photo', type: 'upload', relationTo: 'media' },
    { name: 'designation', type: 'text', admin: { description: 'Jaise "Senior Reporter, Sports"' } },
    { name: 'bio', type: 'textarea' },
    {
      name: 'social',
      type: 'group',
      fields: [
        { name: 'x', type: 'text', label: 'X / Twitter URL' },
        { name: 'instagram', type: 'text', label: 'Instagram URL' },
        { name: 'linkedin', type: 'text', label: 'LinkedIn URL' },
      ],
    },
  ],
  versions: false,
}
