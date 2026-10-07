import type { Access, FieldAccess, Where } from 'payload'

type Role = 'admin' | 'editor' | 'author'

const hasRole = (user: any, ...roles: Role[]) => Boolean(user && roles.includes(user.role))

export const isAdmin: Access = ({ req: { user } }) => hasRole(user, 'admin')
export const isAdminField: FieldAccess = ({ req: { user } }) => hasRole(user, 'admin')
export const isEditorOrAdmin: Access = ({ req: { user } }) => hasRole(user, 'admin', 'editor')
export const isLoggedIn: Access = ({ req: { user } }) => Boolean(user)
export const anyone: Access = () => true

/** Public sees only published docs; staff sees everything (drafts too). */
export const publishedOrStaff: Access = ({ req: { user } }) => {
  if (user) return true
  return { _status: { equals: 'published' } } as Where
}

/** Admin/editor can edit everything; an author only their own content. */
export const editorOrOwnContent: Access = ({ req: { user } }) => {
  if (!user) return false
  if (hasRole(user, 'admin', 'editor')) return true
  return { author: { equals: user.id } } as Where
}
