/**
 * Ad placements and their allowed creative sizes (standard IAB sizes used by Google & Indian publishers).
 * Desktop/mobile creatives must match one of these sizes exactly (or exactly 2× for sharp "retina" banners).
 */
export type Size = [number, number]

export type Placement = {
  label: string
  where: string
  desktop: Size[]
  mobile: Size[]
  /** AdSense fallback slot key in Site Settings */
  adsense: 'header' | 'inArticle' | 'sidebar' | 'feed' | 'footer'
}

export const PLACEMENTS = {
  header: {
    label: 'Header banner',
    where: 'Har page par menu ke neeche, sabse upar',
    desktop: [[970, 250], [970, 90], [728, 90]],
    mobile: [[320, 100], [320, 50]],
    adsense: 'header',
  },
  sidebarTop: {
    label: 'Sidebar — upar',
    where: 'Desktop par right sidebar mein Trending ke upar (mobile par article ke neeche)',
    desktop: [[300, 250], [336, 280]],
    mobile: [[300, 250], [336, 280]],
    adsense: 'sidebar',
  },
  sidebarSticky: {
    label: 'Sidebar — sticky (scroll ke saath)',
    where: 'Desktop sidebar ke neeche, scroll karne par chipka rehta hai',
    desktop: [[300, 600], [300, 250]],
    mobile: [[300, 250]],
    adsense: 'sidebar',
  },
  inArticle: {
    label: 'Khabar ke beech (1st)',
    where: 'Article ke 3rd paragraph ke baad',
    desktop: [[728, 90], [300, 250], [336, 280]],
    mobile: [[300, 250], [336, 280], [320, 100]],
    adsense: 'inArticle',
  },
  inArticle2: {
    label: 'Khabar ke ant mein',
    where: 'Article khatam hone ke baad, share buttons ke paas',
    desktop: [[728, 90], [300, 250], [336, 280]],
    mobile: [[300, 250], [336, 280], [320, 100]],
    adsense: 'inArticle',
  },
  feed: {
    label: 'News list ke beech',
    where: 'Homepage / category list mein har kuch khabron ke baad',
    desktop: [[728, 90], [970, 90]],
    mobile: [[300, 250], [320, 100]],
    adsense: 'feed',
  },
  footer: {
    label: 'Footer banner',
    where: 'Page ke ant mein, footer ke upar',
    desktop: [[970, 90], [728, 90]],
    mobile: [[320, 100], [320, 50]],
    adsense: 'footer',
  },
  mobileSticky: {
    label: 'Mobile sticky (neeche chipka)',
    where: 'Sirf mobile par screen ke neeche, band karne ka button ke saath',
    desktop: [],
    mobile: [[320, 50], [320, 100]],
    adsense: 'footer',
  },
} satisfies Record<string, Placement>

export type PlacementKey = keyof typeof PLACEMENTS

export const placementOptions = (Object.keys(PLACEMENTS) as PlacementKey[]).map((k) => {
  const p = PLACEMENTS[k] as Placement
  const fmt = (s: Size[]) => s.map(([w, h]) => `${w}×${h}`).join(', ')
  return {
    label: `${p.label} — Desktop: ${p.desktop.length ? fmt(p.desktop) : '—'} | Mobile: ${fmt(p.mobile)}`,
    value: k,
  }
})

/** True when w×h equals an allowed size or exactly 2× of it. */
export const fitsSize = (w: number, h: number, sizes: Size[]) =>
  sizes.some(([sw, sh]) => (w === sw && h === sh) || (w === sw * 2 && h === sh * 2))

export const sizeList = (sizes: Size[]) => sizes.map(([w, h]) => `${w}×${h}`).join(', ')

/** Space kept empty before an AdSense ad loads (prevents page jumping). */
export const RESERVE: Record<PlacementKey, { d: number; m: number }> = {
  header: { d: 90, m: 100 },
  sidebarTop: { d: 250, m: 250 },
  sidebarSticky: { d: 600, m: 250 },
  inArticle: { d: 280, m: 280 },
  inArticle2: { d: 280, m: 280 },
  feed: { d: 90, m: 250 },
  footer: { d: 90, m: 100 },
  mobileSticky: { d: 0, m: 50 },
}
