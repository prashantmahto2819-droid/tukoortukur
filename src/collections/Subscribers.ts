import type { CollectionConfig } from 'payload'
import { isAdmin, isEditorOrAdmin } from '../access'
import { newsletterEndpoints } from '../lib/newsletter'

const csv = (v: unknown) => {
  const s = v == null ? '' : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/**
 * Readers who asked for news by email / WhatsApp (with consent, DPDP). Added only through the
 * site form; every message must carry the unsubscribe link (/unsubscribe?t=…).
 */
export const Subscribers: CollectionConfig = {
  slug: 'subscribers',
  labels: { singular: 'Subscriber', plural: 'Subscribers (Email / WhatsApp)' },
  admin: {
    group: '💬 Paathak (Readers)',
    useAsTitle: 'email',
    defaultColumns: ['name', 'email', 'whatsapp', 'lang', 'status', 'createdAt'],
    listSearchableFields: ['name', 'email', 'whatsapp'],
    description:
      'Site ke form se jude pathak. CSV download: /api/subscribers/export (Admin login ke saath) — WhatsApp broadcast ya email ke liye. Sirf "Active" walon ko bhejein.',
  },
  access: { read: isEditorOrAdmin, create: () => false, update: isAdmin, delete: isAdmin },
  defaultSort: '-createdAt',
  endpoints: [
    ...newsletterEndpoints,
    {
      // GET /api/subscribers/export — CSV of active subscribers (admin only)
      path: '/export',
      method: 'get',
      handler: async (req) => {
        if ((req.user as any)?.role !== 'admin') return Response.json({ error: 'Not allowed' }, { status: 403 })
        const rows: string[] = ['name,email,whatsapp,lang,joined']
        let page = 1
        for (;;) {
          const r = await req.payload.find({
            collection: 'subscribers',
            where: { status: { equals: 'active' } },
            limit: 500,
            page,
            depth: 0,
            overrideAccess: true,
            select: { name: true, email: true, whatsapp: true, lang: true, createdAt: true },
          })
          for (const d of r.docs as any[]) rows.push([d.name, d.email, d.whatsapp, d.lang, d.createdAt?.slice(0, 10)].map(csv).join(','))
          if (!r.hasNextPage || page >= 200) break
          page++
        }
        return new Response('﻿' + rows.join('\n'), {
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="tukoor-tukur-subscribers-${new Date().toISOString().slice(0, 10)}.csv"`,
            'Cache-Control': 'no-store',
          },
        })
      },
    },
  ],
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'name', type: 'text', admin: { width: '33%' } },
        { name: 'email', type: 'email', index: true, admin: { width: '33%' } },
        { name: 'whatsapp', type: 'text', index: true, label: 'WhatsApp (+91)', admin: { width: '33%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'lang',
          type: 'select',
          defaultValue: 'hi',
          admin: { width: '33%' },
          options: [
            { label: 'हिंदी', value: 'hi' },
            { label: 'English', value: 'en' },
          ],
        },
        {
          name: 'status',
          type: 'select',
          defaultValue: 'active',
          admin: { width: '33%' },
          options: [
            { label: '✅ Active', value: 'active' },
            { label: '✖ Unsubscribed', value: 'unsubscribed' },
          ],
        },
        { name: 'source', type: 'text', label: 'Kahan se juda', admin: { width: '33%' } },
      ],
    },
    { name: 'consentAt', type: 'date', label: 'Sahmati di', admin: { readOnly: true } },
    { name: 'token', type: 'text', index: true, admin: { hidden: true } },
  ],
}
