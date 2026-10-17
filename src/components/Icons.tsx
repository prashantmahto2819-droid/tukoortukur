/** Small inline icons (no icon font = faster page). */
const s = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export const SearchIcon = () => (
  <svg viewBox="0 0 24 24" {...s} aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </svg>
)
export const UserIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
  </svg>
)

export const PlayIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
  </svg>
)
export const ShareIcon = () => (
  <svg viewBox="0 0 24 24" {...s} aria-hidden="true">
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
  </svg>
)
export const LinkIcon = () => (
  <svg viewBox="0 0 24 24" {...s} aria-hidden="true">
    <path d="M10 14a4.5 4.5 0 006.4 0l3-3a4.5 4.5 0 00-6.4-6.4l-1 1" />
    <path d="M14 10a4.5 4.5 0 00-6.4 0l-3 3a4.5 4.5 0 006.4 6.4l1-1" />
  </svg>
)
export const ArrowIcon = ({ dir = 'right' }: { dir?: 'left' | 'right' }) => (
  <svg viewBox="0 0 24 24" {...s} aria-hidden="true" style={dir === 'left' ? { transform: 'scaleX(-1)' } : undefined}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

/** Social badges styled like the footer strip of Tukoor Tukur posts. */
export const SOCIAL: Record<string, { bg: string; glyph: string }> = {
  instagram: { bg: 'linear-gradient(45deg,#f9a825,#e1306c,#8e24aa)', glyph: '◎' },
  youtube: { bg: '#e62117', glyph: '▶' },
  facebook: { bg: '#1877f2', glyph: 'f' },
  whatsapp: { bg: '#25d366', glyph: '✆' },
  x: { bg: '#111', glyph: '𝕏' },
  telegram: { bg: '#229ed9', glyph: '➤' },
  googlenews: { bg: '#4285f4', glyph: 'G' },
}
