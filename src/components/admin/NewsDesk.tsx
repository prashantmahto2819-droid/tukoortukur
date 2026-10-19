import type { AdminViewServerProps } from 'payload'
import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import { NewsDeskClient } from './NewsDeskClient'

/** /admin/news-desk — the AI News Desk page inside the admin panel. */
export function NewsDeskView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const user: any = initPageResult.req.user
  if (!user) redirect('/admin/login?redirect=%2Fadmin%2Fnews-desk')
  const allowed = ['admin', 'editor', 'author'].includes(user.role) && (user.status ?? 'active') === 'active'
  const sp: any = searchParams || {}
  return (
    <DefaultTemplate
      i18n={initPageResult.req.i18n}
      locale={initPageResult.locale}
      params={params}
      payload={initPageResult.req.payload}
      permissions={initPageResult.permissions}
      searchParams={searchParams}
      user={user || undefined}
      visibleEntities={initPageResult.visibleEntities}
    >
      <Gutter>
        {allowed ? (
          <NewsDeskClient
            role={user.role}
            initialStory={typeof sp.story === 'string' ? sp.story : undefined}
            initialTab={typeof sp.tab === 'string' ? sp.tab : undefined}
          />
        ) : (
          <p style={{ margin: '40px 0' }}>AI News Desk sirf Admin, Editor aur Reporter ke liye hai.</p>
        )}
      </Gutter>
    </DefaultTemplate>
  )
}
