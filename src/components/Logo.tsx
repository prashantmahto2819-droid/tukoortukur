import Link from 'next/link'

/** Wordmark with two "staring" eyes — the brand's one playful element (blinks once on load). */
export function Logo({ name = 'टुकुर टुकुर', en = 'Tukur Tukoor', asH1 = false }: { name?: string; en?: string; asH1?: boolean }) {
  const inner = (
    <>
      <span className="eyes" aria-hidden="true">
        <span className="eye" />
        <span className="eye" />
      </span>
      <span>
        {name}
        <span className="en">{en}</span>
      </span>
    </>
  )
  return (
    <Link href="/" className="logo" aria-label={`${en} — होम`}>
      {asH1 ? <h1 style={{ font: 'inherit', display: 'contents' }}>{inner}</h1> : inner}
    </Link>
  )
}
