import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Tukoor Tukur — टुकूर टुकुर',
    short_name: 'टुकूर टुकुर',
    description: 'हर ख़बर पर नज़र — देश, खेल, हेल्थ, साइंस, क्राइम और वायरल ख़बरें',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#0a4ba0',
    lang: 'hi',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  }
}
