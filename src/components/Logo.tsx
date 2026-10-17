import Link from 'next/link'

/** Brand logo image. An uploaded logo (Admin → Site Settings → Logo) replaces /logo.png. */
export function Logo({
  src = '/logo.webp',
  en = 'Tukoor Tukur',
  href = '/',
  priority = false,
}: {
  src?: string
  en?: string
  href?: string
  priority?: boolean
}) {
  return (
    <Link href={href} className="logo" aria-label={en}>
      <img src={src} alt={en} width={344} height={120} fetchPriority={priority ? 'high' : undefined} loading={priority ? undefined : 'lazy'} />
    </Link>
  )
}
