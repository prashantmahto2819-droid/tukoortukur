'use client'

/** Footer link that re-opens the cookie choice, so a reader can change or withdraw consent (DPDP). */
export function CookieSettingsLink({ label }: { label: string }) {
  return (
    <button type="button" className="linklike" onClick={() => window.dispatchEvent(new Event('tt-open-consent'))}>
      {label}
    </button>
  )
}
