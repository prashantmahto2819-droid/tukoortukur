/** Clear "🚪 Logout" at the bottom of the admin menu (Payload's own icon is easy to miss on phones). */
export function LogoutNavLink() {
  return (
    <a href="/admin/logout" className="tt-logout-nav">
      🚪 Logout
    </a>
  )
}
