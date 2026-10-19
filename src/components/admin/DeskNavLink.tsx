/** "🤖 AI News Desk" at the top of the admin menu (staff who can use it). */
export function DeskNavLink(props: any) {
  const role = props?.user?.role
  if (role && !['admin', 'editor', 'author'].includes(role)) return null
  return (
    <a href="/admin/news-desk" className="tt-desk-nav">
      🤖 AI News Desk
    </a>
  )
}
