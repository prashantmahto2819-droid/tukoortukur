import { getPayload } from '@/lib/payload'
import { getSettings } from '@/lib/queries'
import { absUrl, articlePath, escapeXml as e, mediaOf } from '@/lib/utils'
import { getLang, lp, t } from '@/lib/i18n'

/**
 * Google Web Story (AMP). Served as raw HTML because AMP pages must not include Next.js scripts.
 * Validate any story at: https://search.google.com/test/amp
 */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload()
  const lang = await getLang()
  const res = await payload.find({
    collection: 'web-stories',
    where: { and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }] },
    limit: 1,
    depth: 2,
    locale: lang,
  })
  const s: any = res.docs[0]
  if (!s) return new Response('Not found', { status: 404 })

  const settings = await getSettings()
  const siteName = settings?.siteName || 'Tukoor Tukur'
  const logo = mediaOf(settings?.logo)
  const cover = mediaOf(s.cover)
  const url = absUrl(lp(lang, `/web-stories/${s.slug}`))
  const cta = s.ctaArticle && typeof s.ctaArticle === 'object' ? s.ctaArticle : null
  const ga = /^G-[A-Z0-9]+$/.test(settings?.gaMeasurementId || '') ? settings.gaMeasurementId : null
  const logoUrl = logo ? absUrl(logo.url) : absUrl('/logo-full.png')

  const slides = (s.slides || [])
    .map((sl: any, i: number) => {
      const img = mediaOf(sl.image)
      if (!img) return ''
      const top = sl.textPosition === 'top'
      return `
    <amp-story-page id="p${i + 1}" auto-advance-after="7s">
      <amp-story-grid-layer template="fill">
        <amp-img src="${e(absUrl(img.url))}" width="720" height="1280" layout="responsive" alt="${e(img.alt)}"></amp-img>
      </amp-story-grid-layer>
      ${
        sl.heading || sl.text
          ? `<amp-story-grid-layer template="vertical" class="${top ? 'top' : 'bottom'}">
        <div class="box" animate-in="fly-in-bottom" animate-in-duration="0.5s">
          ${sl.heading ? `<h2>${e(sl.heading)}</h2>` : ''}
          ${sl.text ? `<p>${e(sl.text)}</p>` : ''}
          ${img.credit ? `<small>फ़ोटो: ${e(img.credit)}</small>` : ''}
        </div>
      </amp-story-grid-layer>`
          : ''
      }
    </amp-story-page>`
    })
    .join('')

  const ctaPage = cta
    ? `
    <amp-story-page id="cta">
      <amp-story-grid-layer template="fill">
        ${cover ? `<amp-img src="${e(absUrl(cover.url))}" width="720" height="1280" layout="responsive" alt=""></amp-img>` : ''}
      </amp-story-grid-layer>
      <amp-story-grid-layer template="vertical" class="bottom">
        <div class="box"><h2>${e(cta.title)}</h2><p>${e(t(lang, 'swipeUp'))}</p></div>
      </amp-story-grid-layer>
      <amp-story-page-outlink layout="nodisplay" theme="custom" cta-accent-element="background" cta-accent-color="#e1262d">
        <a href="${e(absUrl(articlePath(cta, lang)))}">${e(t(lang, 'readFull'))}</a>
      </amp-story-page-outlink>
    </amp-story-page>`
    : ''

  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: s.title,
    image: cover ? [absUrl(cover.url)] : undefined,
    datePublished: s.publishedAt,
    dateModified: s.updatedAt,
    mainEntityOfPage: url,
    publisher: { '@type': 'Organization', name: siteName, logo: { '@type': 'ImageObject', url: logoUrl } },
  }).replace(/</g, '\\u003c')

  const html = `<!doctype html>
<html ⚡ lang="${lang}">
<head>
  <meta charset="utf-8">
  <title>${e(s.title)} | ${e(siteName)}</title>
  <link rel="canonical" href="${e(url)}">
  <link rel="alternate" hreflang="hi-IN" href="${e(absUrl(`/web-stories/${s.slug}`))}">
  <link rel="alternate" hreflang="en-IN" href="${e(absUrl(`/en/web-stories/${s.slug}`))}">
  <meta name="viewport" content="width=device-width,minimum-scale=1,initial-scale=1">
  <meta name="description" content="${e(s.title)}">
  <meta property="og:title" content="${e(s.title)}">
  ${cover ? `<meta property="og:image" content="${e(absUrl(cover.url))}">` : ''}
  <script async src="https://cdn.ampproject.org/v0.js"></script>
  <script async custom-element="amp-story" src="https://cdn.ampproject.org/v0/amp-story-1.0.js"></script>
  ${ga ? '<script async custom-element="amp-analytics" src="https://cdn.ampproject.org/v0/amp-analytics-0.1.js"></script>' : ''}
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Mukta:wght@600;800&display=swap" rel="stylesheet">
  <script type="application/ld+json">${ld}</script>
  <style amp-boilerplate>body{-webkit-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-moz-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-ms-animation:-amp-start 8s steps(1,end) 0s 1 normal both;animation:-amp-start 8s steps(1,end) 0s 1 normal both}@-webkit-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-moz-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-ms-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-o-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}</style><noscript><style amp-boilerplate>body{-webkit-animation:none;-moz-animation:none;-ms-animation:none;animation:none}</style></noscript>
  <style amp-custom>
    amp-story{font-family:'Mukta',sans-serif;color:#fff}
    .bottom{align-content:end;padding:0 0 64px}
    .top{align-content:start;padding:72px 0 0}
    .box{background:linear-gradient(transparent,rgba(6,48,107,.9) 30%);padding:28px 20px 16px}
    .top .box{background:linear-gradient(rgba(6,48,107,.9) 70%,transparent)}
    h1{font-size:30px;line-height:1.2;font-weight:800;margin:0}
    h2{font-size:24px;line-height:1.25;font-weight:800;margin:0 0 6px}
    p{font-size:18px;line-height:1.45;margin:0}
    small{display:block;margin-top:8px;font-size:12px;opacity:.75}
    .brand{display:inline-block;background:#e1262d;color:#fff;font-weight:800;padding:2px 10px;border-radius:6px;margin-bottom:10px}
  </style>
</head>
<body>
  <amp-story standalone
    title="${e(s.title)}"
    publisher="${e(siteName)}"
    publisher-logo-src="${e(absUrl('/icon-512.png'))}"
    poster-portrait-src="${e(cover ? absUrl(cover.url) : logoUrl)}">
    <amp-story-page id="cover">
      <amp-story-grid-layer template="fill">
        ${cover ? `<amp-img src="${e(absUrl(cover.url))}" width="720" height="1280" layout="responsive" alt="${e(cover.alt)}"></amp-img>` : ''}
      </amp-story-grid-layer>
      <amp-story-grid-layer template="vertical" class="bottom">
        <div class="box"><span class="brand">${e(settings?.siteNameHi || siteName)}</span><h1>${e(s.title)}</h1></div>
      </amp-story-grid-layer>
    </amp-story-page>
    ${slides}
    ${ctaPage}
    ${
      ga
        ? `<amp-analytics type="gtag" data-credentials="omit"><script type="application/json">{"vars":{"gtag_id":"${ga}","config":{"${ga}":{"groups":"default","anonymize_ip":true,"allow_google_signals":false,"allow_ad_personalization_signals":false}}}}</script></amp-analytics>`
        : ''
    }
  </amp-story>
</body>
</html>`

  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })
}
