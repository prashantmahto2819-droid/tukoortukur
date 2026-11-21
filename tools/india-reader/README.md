# India reader

Many Indian government sites (`*.gov.in`, `*.nic.in`) accept connections only from inside India.
The Tukoor Tukur server is often abroad, so those sources show "HTTP 522" or "site ne samay par jawab nahi diya".
This small program runs on a computer in India and reads such a page when the site asks for it.

It reads only `https://…gov.in` / `…nic.in` pages, only with the secret key, and stores nothing.

## Run (Ubuntu with Docker)

```bash
mkdir -p ~/india-reader && cd ~/india-reader
curl -fsSLO https://raw.githubusercontent.com/prashantmahto2819-droid/tukoortukur/main/tools/india-reader/india-reader.mjs
docker run --rm node:22-alpine node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"   # the key: copy it
docker run -d --name india-reader --restart=always --network host \
  -e READER_KEY='PASTE_THE_KEY' -v "$PWD/india-reader.mjs:/app/india-reader.mjs:ro" \
  node:22-alpine node /app/india-reader.mjs
curl -H "x-reader-key: PASTE_THE_KEY" http://127.0.0.1:8790/ping     # {"ok":true,…}
```

Give it a public https address with a Cloudflare Tunnel (public hostname → `http://localhost:8790`),
then in Cloudflare → Workers → tukoor-tukur → Settings → Variables and Secrets:

- `INDIA_READER_URL` = `https://reader.tukoortukur.com` (Text)
- `INDIA_READER_KEY` = the key (Secret)

Check: open `/api/news-stories/reader-ping` while logged in to the admin.
