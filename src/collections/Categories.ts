import type { CollectionConfig } from 'payload'
import { anyone, hasRole, isEditorOrAdmin } from '../access'
import { STANDARD_CATEGORIES } from '../lib/standardCategories'
import { seoField } from '../fields/seo'
import { slugField } from '../fields/slug'
import { autoTranslate, autoTranslatedField } from '../lib/translate'

/** Fully dynamic categories with optional parent (e.g. Sports → Cricket). */
export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: { singular: 'Category', plural: 'Categories' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'slug', 'parent', 'showInMenu', 'order'],
    group: '🗂️ Library',
  },
  access: { read: anyone, create: isEditorOrAdmin, update: isEditorOrAdmin, delete: isEditorOrAdmin },
  defaultSort: 'order',
  endpoints: [
    {
      // POST /api/categories/setup-defaults — dashboard button: add missing standard categories,
      // put all standard ones in menu order with the right parent. Names editors changed stay.
      path: '/setup-defaults',
      method: 'post',
      handler: async (req) => {
        if (!hasRole(req.user, 'admin', 'editor')) return Response.json({ error: 'Not allowed' }, { status: 403 })
        const ids: Record<string, number | string> = {}
        let created = 0
        let updated = 0
        for (const [i, c] of STANDARD_CATEGORIES.entries()) {
          const order = (i + 1) * 10
          const parent = c.parent ? ids[c.parent] : null
          const found = await req.payload.find({
            collection: 'categories',
            where: { slug: { equals: c.slug } },
            limit: 1,
            depth: 0,
            req,
          })
          const existing = found.docs[0] as any
          const layout = {
            order,
            parent: parent ?? null,
            showInMenu: Boolean(c.menu),
            showOnHome: Boolean(c.home),
          }
          if (existing) {
            ids[c.slug] = existing.id
            await req.payload.update({
              collection: 'categories',
              id: existing.id,
              data: {
                ...layout,
                icon: existing.icon || c.icon,
                color: existing.color && existing.color !== '#E11D2E' ? existing.color : c.color,
              } as any,
              depth: 0,
              req,
              context: { skipTranslate: true },
            })
            updated++
          } else {
            const doc = await req.payload.create({
              collection: 'categories',
              locale: 'hi',
              data: { ...layout, name: c.name, nameEn: c.nameEn, slug: c.slug, icon: c.icon, color: c.color, description: c.description } as any,
              depth: 0,
              req,
            })
            ids[c.slug] = doc.id
            created++
            // English menu name straight away (translation runs in the background otherwise)
            await req.payload.update({
              collection: 'categories',
              id: doc.id,
              locale: 'en',
              data: { name: c.nameEn } as any,
              depth: 0,
              req,
              context: { skipTranslate: true },
            })
          }
        }
        // Categories that are not in the standard list go after the standard ones
        const others = await req.payload.find({
          collection: 'categories',
          where: { slug: { not_in: STANDARD_CATEGORIES.map((c) => c.slug) } },
          limit: 200,
          depth: 0,
          req,
        })
        for (const [i, d] of others.docs.entries()) {
          if (((d as any).order ?? 0) < 1000) {
            await req.payload.update({
              collection: 'categories',
              id: d.id,
              data: { order: 1000 + i * 10 } as any,
              depth: 0,
              req,
              context: { skipTranslate: true },
            })
          }
        }
        const back = new URL('/admin?categories=' + created + '-' + updated, req.url || 'http://localhost')
        return Response.redirect(back.toString(), 303)
      },
    },
  ],
  hooks: {
    afterChange: [
      autoTranslate((doc, job) => {
        const d: any = {}
        if (doc.nameEn && !/[\u0900-\u097F]/.test(doc.nameEn) && doc.name !== doc.nameEn) {
          d.name = doc.nameEn // English name is already known
        } else job.add(doc.name, (v) => (d.name = v))
        job.add(doc.description, (v) => (d.description = v))
        return d
      }),
    ],
  },
  fields: [
    { name: 'name', type: 'text', required: true, localized: true, label: 'Naam', admin: { description: 'Jaise "खेल" (English tab mein "Sports")' } },
    { name: 'nameEn', type: 'text', label: 'URL ke liye English naam', admin: { description: 'Jaise "Sports" — isi se URL banta hai' } },
    slugField('nameEn', { reserved: true }),
    {
      name: 'parent',
      type: 'relationship',
      relationTo: 'categories',
      label: 'Parent category',
      admin: { position: 'sidebar', description: 'Sub-category ho to parent chunein (Cricket → Sports).' },
      // on create there is no id yet; `not_equals: undefined` would reach D1 as an unbindable value
      filterOptions: ({ id }) => (id ? { id: { not_equals: id } } : true),
    },
    { name: 'description', type: 'textarea', localized: true },
    {
      type: 'row',
      fields: [
        { name: 'color', type: 'text', defaultValue: '#E11D2E', admin: { width: '33%', description: 'Hex color' } },
        { name: 'icon', type: 'text', admin: { width: '33%', description: 'Emoji, jaise ⚽' } },
        { name: 'order', type: 'number', defaultValue: 10, admin: { width: '33%', description: 'Menu mein kram' } },
      ],
    },
    { name: 'showInMenu', type: 'checkbox', defaultValue: true, admin: { position: 'sidebar' } },
    {
      name: 'showOnHome',
      type: 'checkbox',
      defaultValue: true,
      label: 'Homepage par section dikhayein',
      admin: { position: 'sidebar' },
    },
    seoField,
    autoTranslatedField,
  ],
}
