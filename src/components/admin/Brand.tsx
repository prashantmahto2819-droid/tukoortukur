/** Tukoor Tukur branding inside the admin panel (login page logo + nav icon). */
export function Logo() {
  return (
    <div className="tt-logo">
      <img src="/logo-full.png" alt="Tukoor Tukur" width={300} height={105} />
      <p>Newsroom — Staff login</p>
    </div>
  )
}

export function Icon() {
  return <img src="/icon-192.png" alt="Tukoor Tukur" width={28} height={28} style={{ borderRadius: 6 }} />
}
