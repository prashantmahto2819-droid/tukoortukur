// `pnpm run deploy` (Cloudflare Workers Builds): migrate the live database, then build and deploy.
// Only for the production branch — test/preview branches must never touch the live database
// or replace the live site.
import { execSync } from 'node:child_process'

const branch = process.env.WORKERS_CI_BRANCH
if (branch && branch !== 'main') {
  console.log(`[deploy] branch "${branch}" is not main — skipping database migrations and site deploy`)
  process.exit(0)
}
execSync('pnpm run deploy:database', { stdio: 'inherit' })
execSync('pnpm run deploy:app', { stdio: 'inherit' })
