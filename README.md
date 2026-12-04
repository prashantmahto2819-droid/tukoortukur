# Tukoor Tukur — News Website

Next.js + Payload CMS, poori site Cloudflare par (Workers + D1 database + R2 storage).
Admin panel: `https://aapka-domain.com/admin`

## Site mein kya-kya hai

| Hissa | URL | Admin mein kahan |
|---|---|---|
| Homepage (breaking ticker, story circles, top news, trending, reels, category sections) | `/` | — |
| Category page + sub-categories | `/sports`, `/cricket` | Content → Categories |
| News article (schema, share, related, in-article ad) | `/sports/india-wins-final` | Content → News Articles |
| Reels (vertical swipe feed) | `/reels`, `/reels/<slug>` | Content → Reels |
| Image Stories (Google Web Stories / AMP) | `/web-stories`, `/web-stories/<slug>` | Content → Image Stories |
| Live updates (auto refresh 30 sec) | `/live/<slug>` | Content → Live Updates |
| Author page | `/author/<slug>` | Settings → Team |
| Tag page, Search | `/tag/<slug>`, `/search` | Content → Tags |
| About, Contact, Privacy, Disclaimer… | `/about`, `/privacy-policy` | Settings → Pages |
| Sitemap, Google News sitemap, RSS, robots, ads.txt | `/sitemap.xml`, `/news-sitemap.xml`, `/feed.xml`, `/robots.txt`, `/ads.txt` | apne aap |

Logo, social links, ticker lines, Google Analytics, Search Console code aur AdSense — sab **Admin → Settings → Site Settings** se.

Team roles: **Admin** (sab kuch), **Editor** (sabki news edit/publish), **Author** (sirf apni news).

---

## Pehli baar setup (ek baar, apne computer par)

Zaroorat: Node.js 24+, pnpm (`npm i -g pnpm`), Cloudflare account (Workers Paid plan, $5/mahina — Payload free plan ki size limit mein nahi aata).

```bash
pnpm install
npx wrangler login

# 1. Database aur storage banayein
npx wrangler d1 create tukoor-tukur-db        # jo database_id mile, wrangler.jsonc mein paste karein
npx wrangler r2 bucket create tukoor-tukur-media

# 2. wrangler.jsonc mein SITE_URL apne domain se badlein

# 3. Secrets
cp .env.example .env                           # PAYLOAD_SECRET mein `openssl rand -hex 32` ka output daalein
npx wrangler secret put PAYLOAD_SECRET         # wahi value
npx wrangler secret put CRON_SECRET            # koi bhi lambi random string
npx wrangler secret put STUDIO_INGEST_KEY      # (optional) AI Studio se draft khabar lene ke liye; 24+ akshar

# 4. Local chala kar dekhein (http://localhost:3000/admin par pehla Admin account banayein)
pnpm dev

# 5. Database tables ki migration banayein (ek baar, aur jab bhi collections badlein)
pnpm payload migrate:create initial
pnpm generate:importmap

# 6. Live karein
pnpm run deploy

# 7. Default categories + About/Privacy/Disclaimer pages daalein (live database mein)
NODE_ENV=production pnpm seed
```

Phir Cloudflare dashboard → Workers → tukoor-tukur → **Settings → Domains & Routes** mein apna domain jodein,
aur `https://domain/admin` par jaa kar pehla Admin account banayein.

**Baad mein har update:** code badlein → `pnpm run deploy`.
(Chahein to GitHub repo ko Cloudflare **Workers Builds** se jod dein, phir har push par apne aap deploy.)

---

## Hindi / English (do bhasha)

- Website do bhasha mein hai: Hindi `tukoortukur.com/...` aur English `tukoortukur.com/en/...`. Header mein **हिंदी | EN** button se badlein.
- Admin mein har khabar ke upar language chunne ka option hota hai (हिन्दी / English).
- **Auto-translate:** khabar kisi bhi ek bhasha mein likh kar **Publish** karein — 1–2 minute mein doosri bhasha apne aap ban jaati hai (Cloudflare Workers AI se).
- Translation galat lage to us bhasha mein jaa kar theek karein aur save karein — phir wo bhasha "hand-edited" maani jaayegi aur dobara overwrite nahi hogi.
- Sirf **Published** khabar translate hoti hai (draft/autosave nahi), taaki AI ka kharcha na badhe. Workers AI ka roz ka free hissa chhoti news site ke liye kaafi hai.

## Database badlav (naye fields) kaise deploy karein

Code mein collections badalne ke baad use `schema/<naam>` branch par push karein. GitHub Action
"Prepare project" migration banakar commit karega aur `main` par bhej dega — Cloudflare phir code + migration ek saath deploy karega.

## Zaroori Cloudflare settings (viral traffic ke liye)

Pages har request par fresh bante hain. Bheed mein bhi site fast aur sasti rahe, iske liye Cloudflare dashboard → aapka domain → **Caching → Cache Rules → Create rule**:

- **Rule 1 – "Bypass admin":** Agar URI path `/admin` ya `/api` ya `/preview` se shuru ho, **ya** cookie mein `payload-token` ho → *Bypass cache*
- **Rule 2 – "Cache news pages":** Baaki sab (hostname = aapka domain) → *Eligible for cache*, Edge TTL = **Ignore cache-control header, 60 seconds**, Browser TTL = 0

Matlab: ek khabar 1 lakh log padhein, to bhi database par har minute sirf 1 baar load padega. Nayi khabar max 1 minute mein dikh jaati hai.

Aur on karein: **Speed → Optimization → Brotli**, **Web Analytics** (free).

## Scheduled publish (khabar baad ke time par publish karna)

[cron-job.org](https://cron-job.org) (free) par har 5 minute ka job banayein:
- URL: `https://aapka-domain.com/api/payload-jobs/run`
- Header: `Authorization: Bearer <CRON_SECRET>`

## Google aur AdSense checklist

1. Google Search Console mein domain jodein → verification code Site Settings mein daalein → `sitemap.xml` aur `news-sitemap.xml` submit karein.
2. Google News Publisher Center mein site jodein (`/feed.xml` de sakte hain).
3. 30–50 original articles + About/Contact/Privacy/Disclaimer pages poore bharne ke baad AdSense apply karein.
4. Approval ke baad: Site Settings → "Ads chalu karein" ✔, publisher ID aur har ad unit ka slot ID daalein. `ads.txt` apne aap ban jaata hai.

**Content rules (warna Google/AdSense rok dega):** doosri site se copy nahi, clickbait/jhoothi headline nahi, bina permission doosron ki photo nahi.
Crime news mein yaun apradh peedit ya naabalig ki pehchaan (naam, photo, school, ghar) kabhi nahi — ye kanoonan mana hai.

## Photos

Workers par image resize nahi hota, isliye upload se pehle photo ko **1200px chaudi WebP** mein compress karein (squoosh.app free hai). Web Story photos 720×1280.
Har article ki main photo kam se kam 1200px chaudi ho — Google Discover ke liye zaroori.

## Code ka naksha

```
src/collections/   Articles, Reels, WebStories, LiveBlogs, Categories, Tags, Pages, Media, Users
src/globals/       SiteSettings
src/app/(frontend) Website ke pages
src/app/(payload)  Admin panel (Payload, mat badlein)
src/components/    Header, Cards, AdSlot, ArticleView, RichText, client/ (ReelsFeed, ShareBar…)
src/lib/queries.ts Saare database queries
src/seed.ts        Default categories + pages
```
