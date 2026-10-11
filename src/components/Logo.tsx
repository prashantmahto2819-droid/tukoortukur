import Link from 'next/link'

/** Brand logo image. An uploaded logo (Admin → Site Settings → Logo) replaces /logo.png. */
export function Logo({ src = '/logo.png', en = 'Tukoor Tukur' }: { src?: string; en?: string; name?: string }) {
  return (
    <Link href="/" className="logo" aria-label={`${en} — होम`}>
      <img src={src} alt={en} width={344} height={120} fetchPriority="high" />
    </Link>
  )
}
