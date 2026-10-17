import type { CollectionBeforeChangeHook } from 'payload'

/** First time a doc is published, stamp publishedAt (editors can still override it). */
export const populatePublishedAt: CollectionBeforeChangeHook = ({ data, operation, originalDoc }) => {
  // Only the first publish stamps the time. Later saves (typo fixes, the background English
  // translation) must not re-date an old story and push it back to the top.
  if ((operation === 'create' || operation === 'update') && !data.publishedAt && !originalDoc?.publishedAt) {
    if (data._status === 'published' || !('_status' in data)) {
      return { ...data, publishedAt: new Date().toISOString() }
    }
  }
  return data
}

/** New content defaults to the logged-in team member as author. */
export const setAuthor: CollectionBeforeChangeHook = ({ data, operation, req }) => {
  if (operation === 'create' && !data.author && req.user) {
    return { ...data, author: req.user.id }
  }
  return data
}
