import type { Access, FieldAccess, Where } from 'payload'

/**
 * Team roles
 * - admin       : sab kuch (staff, settings, ads)
 * - editor      : sabki khabar edit/publish, review queue, categories
 * - author      : Reporter — apni khabar likhe aur publish kare
 * - columnist   : apna column likhe; publish editor karega
 * - contributor : guest lekhak; publish editor karega
 */
export type Role = 'admin' | 'editor' | 'author' | 'columnist' | 'contributor'

export const ROLE_OPTIONS: { label: string; value: Role }[] = [
  { label: 'Admin — sab kuch (staff, settings, ads)', value: 'admin' },
  { label: 'Editor — sabki khabar edit/publish + review', value: 'editor' },
  { label: 'Reporter — apni khabar likhe aur publish kare', value: 'author' },
  { label: 'Columnist (स्तंभकार) — column likhe, publish editor kare', value: 'columnist' },
  { label: 'Contributor / Guest — likhe, publish editor kare', value: 'contributor' },
]

export const hasRole = (user: any, ...roles: Role[]) => Boolean(user && roles.includes(user.role))

/** Account allowed to work: verified/active (old accounts without a status count as active). */
export const isActiveUser = (user: any) => Boolean(user) && (user.status ?? 'active') === 'active'

/** Roles whose work goes live only after an editor approves it. */
export const needsReview = (user: any) => hasRole(user, 'columnist', 'contributor')
export const canPublish = (user: any) => isActiveUser(user) && hasRole(user, 'admin', 'editor', 'author')

export const isAdmin: Access = ({ req: { user } }) => hasRole(user, 'admin')
export const isAdminField: FieldAccess = ({ req: { user } }) => hasRole(user, 'admin')
export const isEditorOrAdmin: Access = ({ req: { user } }) => isActiveUser(user) && hasRole(user, 'admin', 'editor')
export const isLoggedIn: Access = ({ req: { user } }) => isActiveUser(user)
export const anyone: Access = () => true

/** Public sees only published docs; staff sees everything (drafts too). */
export const publishedOrStaff: Access = ({ req: { user } }) => {
  if (isActiveUser(user)) return true
  return { _status: { equals: 'published' } } as Where
}

/** Like publishedOrStaff, but a story scheduled for later stays hidden until its time. */
export const publishedNowOrStaff: Access = ({ req: { user } }) => {
  if (isActiveUser(user)) return true
  return {
    and: [
      { _status: { equals: 'published' } },
      { or: [{ publishedAt: { less_than_equal: new Date().toISOString() } }, { publishedAt: { exists: false } }] },
    ],
  } as Where
}

/** Old versions / drafts history: only active staff. */
export const staffOnly: Access = ({ req: { user } }) => isActiveUser(user)

/** Admin/editor can edit everything; everyone else only their own content. */
export const editorOrOwnContent: Access = ({ req: { user } }) => {
  if (!isActiveUser(user)) return false
  if (hasRole(user, 'admin', 'editor')) return true
  return { author: { equals: user!.id } } as Where
}
