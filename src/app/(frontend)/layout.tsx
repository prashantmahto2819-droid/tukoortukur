import React from 'react'
import type { Metadata, Viewport } from 'next'
import { Baloo_2, Mukta } from 'next/font/google'
import Script from 'next/script'
import { Header, Ticker } from '@/components/Header'
import { Footer } from '@/components/Footer'
import { JsonLd } from '@/components/JsonLd'
import { getSettings } from '@/lib/queries'
import { absUrl, mediaOf, siteUrl } from '@/lib/utils'
import './styles.css'

// Content changes every minute — always render fresh. Edge caching is set up with a
// Cloudflare Cache Rule (see README) so viral traffic is still served from cache.
export const dynamic = 'force-dynamic'

const mukta = Mukta({
  subsets: ['devanagari', 'latin'],
  weight: ['400', '600', '700', '800'],
  variable: '--font-mukta',
  display: 'swap',
})
const baloo = Baloo_2({
  subsets: ['devanagari', 'latin'],
  weight: ['700', '800'],
  variable: '--font-baloo',
  display: 'swap',
})

export const viewport: Viewport = { themeColor: '#ffc93c', width: 'device-width', initialScale: 1 }

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings()
  const name = s?.siteName || 'Tukoor Tukur'
  const share = mediaOf(s?.defaultShareImage)
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: `${name} — ${s?.tagline || 'हर ख़बर पर नज़र'}`, template: `%s | ${name}` },
    description: s?.homeSeoDescription,
    applicationName: name,
    icons: { icon: '/icon-192.png', apple: '/apple-icon.png' },
    alternates: {
      canonical: '/',
      types: { 'application/rss+xml': [{ url: '/feed.xml', title: `${name} RSS` }] },
    },
    openGraph: { siteName: name, locale: 'hi_IN', type: 'website', images: share ? [share.url] : undefined },
    twitter: { card: 'summary_large_image' },
    robots: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 },
    verification: s?.googleSiteVerification ? { google: s.googleSiteVerification } : undefined,
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings()
  const name = s?.siteName || 'Tukoor Tukur'
  const logo = mediaOf(s?.logo)
  const sameAs = [s?.instagram, s?.facebook, s?.youtube, s?.x, s?.telegram, s?.whatsappChannel].filter(Boolean)

  return (
    <html lang="hi" className={`${mukta.variable} ${baloo.variable}`}>
      <body>
        <a href="#main" className="sr-only">
          मुख्य सामग्री पर जाएँ
        </a>
        <Header />
        <Ticker />
        <main id="main">{children}</main>
        <Footer />

        <JsonLd
          data={[
            {
              '@context': 'https://schema.org',
              '@type': 'NewsMediaOrganization',
              name,
              alternateName: s?.siteNameHi,
              url: absUrl('/'),
              logo: absUrl(logo?.url || '/logo-full.png'),
              sameAs,
            },
            {
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name,
              url: absUrl('/'),
              potentialAction: {
                '@type': 'SearchAction',
                target: `${absUrl('/search')}?q={search_term_string}`,
                'query-input': 'required name=search_term_string',
              },
            },
          ]}
        />

        {/^G-[A-Z0-9]+$/.test(s?.gaMeasurementId || '') && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${s.gaMeasurementId}`} strategy="afterInteractive" />
            <Script id="ga" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${s.gaMeasurementId}');`}
            </Script>
          </>
        )}
        {s?.adsEnabled && s?.adsenseClient && (
          <Script
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${s.adsenseClient}`}
            strategy="afterInteractive"
            crossOrigin="anonymous"
          />
        )}
      </body>
    </html>
  )
}
