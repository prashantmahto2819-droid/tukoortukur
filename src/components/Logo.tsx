import Link from 'next/link'

/** Brand logo image. An uploaded logo (Admin → Site Settings → Logo) replaces /logo.png. */
export function Logo({ src = '/logo.png', en = 'Tukoor Tukur', href = '/' }: { src?: string; en?: string; href?: string }) {
  return (
    <Link href={href} className="logo" aria-label={en}>
      <img src={src} alt={en} width={344} height={120} fetchPriority="high" />
    </Link>
  )
}
