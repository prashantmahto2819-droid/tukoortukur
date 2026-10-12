# Tukur Tukoor — News Website

Next.js + Payload CMS. Website Cloudflare Workers par, database **Supabase (Postgres)** mein, jo Cloudflare **Hyperdrive** se tez judta hai. Photos/videos Cloudflare **R2** mein.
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

Zaroorat: Node.js 24+ (nodejs.org se LTS), Cloudflare account (**Workers Paid plan**, $5/mahina, aur R2 enable), Supabase project.

**A. Supabase**
1. supabase.com par naya project banayein, naam `tukur-tukoor`, region **Mumbai (ap-south-1)**. Database password note kar lein.
2. Project kholein → upar **Connect** → **Session pooler** wali connection string copy karein (port 5432). `[YOUR-PASSWORD]` ki jagah apna password daalein.
   (Transaction pooler / port 6543 wali string **mat** lein.)

**B. Command Prompt mein (project folder ke andar)**

```bash
npm install -g pnpm
pnpm install
npx wrangler login

# Photos ka storage
npx wrangler r2 bucket create tukur-tukoor-media

# Supabase ko Cloudflare se jodna (string ko double quotes mein)
npx wrangler hyperdrive create tukur-tukoor-db --connection-string="<Supabase Session pooler string>"
#   → jo id mile, wrangler.jsonc mein "HYPERDRIVE_ID" ki jagah paste karein
#   → wrangler.jsonc mein SITE_URL apne domain se badlein

# .env file
copy .env.example .env        # Mac/Linux: cp .env.example .env
#   → .env ko Notepad se kholein: PAYLOAD_SECRET (40-50 random akshar) aur
#     teeno DATABASE wali lines mein wahi Supabase string daalein

# Live site ke secrets
npx wrangler secret put PAYLOAD_SECRET     # .env wali hi value
npx wrangler secret put CRON_SECRET        # koi bhi lambi random string

# Database tables ka plan (ek baar, aur jab bhi collections badlein)
pnpm payload migrate:create initial
pnpm generate:importmap

# Live karein (pehle Supabase mein tables banti hain, phir site deploy hoti hai)
pnpm run deploy

# Default categories + About/Privacy/Disclaimer pages
pnpm seed
```

Deploy ke baad jo `https://tukur-tukoor.<naam>.workers.dev` link dikhe, uske aage `/admin` lagakar pehla account banayein (wo apne aap Admin banega).
Domain: Cloudflare dashboard → Workers & Pages → tukur-tukoor → **Settings → Domains & Routes → Add → Custom domain**.

**Baad mein har update:** code badlein → `pnpm run deploy`.
Collections (fields) badlein to pehle `pnpm payload migrate:create naam` chalayein.

`pnpm dev` (localhost) bhi isi Supabase database se judta hai, lekin uski photos sirf aapke computer par rehti hain — **photos hamesha live site ke admin se upload karein.**

## Zaroori Cloudflare settings (viral traffic ke liye)

Pages har request par fresh bante hain. Bheed mein bhi site fast aur sasti rahe, iske liye Cloudflare dashboard → aapka domain → **Caching → Cache Rules → Create rule**:

- **Rule 1 – "Bypass admin":** Agar URI path `/admin` ya `/api` ya `/preview` se shuru ho, **ya** cookie mein `payload-token` ho → *Bypass cache*
- **Rule 2 – "Cache news pages":** Baaki sab (hostname = aapka domain) → *Eligible for cache*, Edge TTL = **Ignore cache-control header, 60 seconds**, Browser TTL = 0

Matlab: ek khabar 1 lakh log padhein, to bhi Supabase par har minute sirf 1 baar load padega (Supabase free plan ke liye zaroori). Nayi khabar max 1 minute mein dikh jaati hai.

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
