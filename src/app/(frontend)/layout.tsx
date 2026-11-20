import React from 'react'
import type { Metadata, Viewport } from 'next'
import { Mukta } from 'next/font/google'
import Script from 'next/script'
import { pushLabels, Header, Ticker } from '@/components/Header'
import { Footer } from '@/components/Footer'
import { AdSlot, MobileStickyAd } from '@/components/AdSlot'
import { JsonLd } from '@/components/JsonLd'
import { CookieConsent } from '@/components/client/CookieConsent'
import { BackToTop } from '@/components/client/BackToTop'
import { InstallPrompt } from '@/components/client/InstallPrompt'
import { PushPrompt } from '@/components/client/Push'
import { BottomNav } from '@/components/BottomNav'
import { getSettings } from '@/lib/queries'
import { looksHindi, getLang, getPath, lp, t } from '@/lib/i18n'
import { absUrl, mediaOf, ROBOTS_FULL, siteUrl } from '@/lib/utils'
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

export const viewport: Viewport = { themeColor: '#0a4ba0', width: 'device-width', initialScale: 1 }

export async function generateMetadata(): Promise<Metadata> {
  const [s, lang, path] = await Promise.all([getSettings(), getLang(), getPath()])
  const name = s?.siteName || 'Tukoor Tukur'
  const share = mediaOf(s?.defaultShareImage)
  const fallbackTag = lang === 'en' ? 'Every story, watched closely' : 'हर ख़बर पर नज़र'
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: `${name} — ${s?.tagline && !(lang === 'en' && looksHindi(s.tagline)) ? s.tagline : fallbackTag}`, template: `%s | ${name}` },
    description:
      s?.homeSeoDescription ||
      (lang === 'en'
        ? 'Latest news from India and the world — breaking news, sports, entertainment, viral videos, web stories and live updates.'
        : 'देश-दुनिया की ताज़ा ख़बरें — ब्रेकिंग न्यूज़, खेल, मनोरंजन, वायरल वीडियो, वेब स्टोरी और लाइव अपडेट, सबसे पहले।'),
    applicationName: name,
    icons: { icon: '/icon-192.png', apple: '/apple-icon.png' },
    alternates: {
      canonical: lp(lang, path),
      languages: { 'hi-IN': lp('hi', path), 'en-IN': lp('en', path), 'x-default': lp('hi', path) },
      types: { 'application/rss+xml': [{ url: '/feed.xml', title: `${name} RSS` }] },
    },
    openGraph: { siteName: name, locale: lang === 'en' ? 'en_IN' : 'hi_IN', type: 'website', images: [share?.url || '/og-default.png'] },
    twitter: { card: 'summary_large_image', images: [share?.url || '/og-default.png'] },
    robots: ROBOTS_FULL,
    verification: s?.googleSiteVerification ? { google: s.googleSiteVerification } : undefined,
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [s, lang] = await Promise.all([getSettings(), getLang()])
  const name = s?.siteName || 'Tukoor Tukur'
  const logo = mediaOf(s?.logo)
  const sameAs = [s?.instagram, s?.facebook, s?.youtube, s?.x, s?.telegram, s?.whatsappChannel].filter(Boolean)

  return (
    <html lang={lang} className={mukta.variable} suppressHydrationWarning>
      <body>
        {/* dark mode chosen earlier: apply before the page paints (no white flash) */}
        <Script id="theme-init" strategy="beforeInteractive">
          {`try{if(localStorage.getItem('tt-theme')==='dark')document.documentElement.dataset.theme='dark'}catch(e){}`}
        </Script>
        {/* Google Consent Mode v2: everything denied until the reader accepts (DPDP) */}
        <Script id="consent-default" strategy="beforeInteractive">
          {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500});`}
        </Script>
        <a href="#main" className="sr-only skip">
          {t(lang, 'skip')}
        </a>
        <Header />
        <Ticker />
        <div className="wrap">
          <AdSlot pos="header" />
        </div>
        <main id="main">{children}</main>
        <BackToTop label={t(lang, 'backToTop')} />
        <PushPrompt lang={lang} labels={pushLabels(lang)} />
        <InstallPrompt lang={lang} />
        <BottomNav />
        <div className="wrap">
          <AdSlot pos="footer" />
        </div>
        <Footer />
        <MobileStickyAd />
        <CookieConsent
          privacyHref={lp(lang, '/privacy-policy')}
          labels={{ text: t(lang, 'cookieText'), privacy: t(lang, 'privacyPolicy'), accept: t(lang, 'accept'), reject: t(lang, 'reject') }}
        />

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
              publishingPrinciples: absUrl('/editorial-policy'),
              ethicsPolicy: absUrl('/editorial-policy'),
              correctionsPolicy: absUrl('/editorial-policy'),
              actionableFeedbackPolicy: absUrl('/grievance'),
              diversityPolicy: absUrl('/editorial-policy'),
              masthead: absUrl('/team'),
            },
            {
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name,
              url: absUrl('/'),
              potentialAction: {
                '@type': 'SearchAction',
                target: `${absUrl(lp(lang, '/search'))}?q={search_term_string}`,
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
