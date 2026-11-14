// Runs database migrations on deploy — but only for the production branch.
// Cloudflare Workers Builds also builds other branches (test/preview); those must never
// change the live database (a preview once applied an unfinished migration).
import { execSync } from 'node:child_process'

const branch = process.env.WORKERS_CI_BRANCH
if (branch && branch !== 'main') {
  console.log(`[deploy-db] branch "${branch}" is not main — skipping live database migrations`)
  process.exit(0)
}
const run = (cmd) => execSync(cmd, { stdio: 'inherit', env: { ...process.env, NODE_ENV: 'production', PAYLOAD_SECRET: 'ignore' } })
run('payload migrate')
run('wrangler d1 execute D1 --command "PRAGMA optimize" --remote')
