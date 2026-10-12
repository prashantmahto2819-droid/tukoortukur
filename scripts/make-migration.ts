/**
 * Non-interactive migration generator (used by the GitHub "Prepare project" action).
 *
 * drizzle-kit asks "is this column new or renamed?" whenever one table both gains and loses
 * columns in the same diff, and that prompt hangs in CI. We never rename columns, so we split
 * every diff in two: first only ADD (new tables/columns), then only REMOVE/CHANGE. Neither half
 * is ambiguous, so no prompt appears. Output files are the normal Payload migration files.
 *
 * Run: pnpm payload run scripts/make-migration.ts
 */
import fs from 'fs'
import path from 'path'
import { getPayload } from 'payload'
import config from '@payload-config'

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))

/** prev + everything `cur` adds (new tables, new columns). Nothing removed, nothing renamed. */
function additionsOnly(prev: any, cur: any) {
  const mid = clone(prev)
  mid.tables = mid.tables || {}
  for (const [name, table] of Object.entries<any>(cur.tables || {})) {
    if (!mid.tables[name]) {
      mid.tables[name] = clone(table)
      continue
    }
    const target = mid.tables[name]
    for (const [col, def] of Object.entries<any>(table.columns || {})) {
      if (!target.columns[col]) target.columns[col] = clone(def)
    }
  }
  return mid
}

const run = async () => {
  const payload = await getPayload({ config })
  const db: any = payload.db
  const original = db.requireDrizzleKit.bind(db)

  db.requireDrizzleKit = () => {
    const kit = original()
    const generate = kit.generateMigration
    return {
      ...kit,
      generateMigration: async (prev: any, cur: any) => {
        const mid = additionsOnly(prev, cur)
        const first = await generate(prev, mid) // only additions
        const second = await generate(mid, cur) // only removals / changes
        return [...(first || []), ...(second || [])]
      },
    }
  }

  const dir = db.migrationDir as string
  const count = () => fs.readdirSync(dir).filter((f) => f.endsWith('.ts') && f !== 'index.ts').length
  const before = count()

  // Written only after the migration is on disk. If the process ends early (or there was
  // nothing to change), the file is missing and CI stops before releasing to main.
  const marker = path.resolve(process.cwd(), '.migration-status')
  await db.createMigration({ migrationName: 'update', payload, skipEmpty: true })
  const created = count() > before
  fs.writeFileSync(marker, created ? 'created' : 'none')
  payload.logger.info(`✅ migration step finished: ${created ? 'new migration created' : 'no schema changes'}`)
}

// Top-level await: `payload run` must not exit before the migration is written.
try {
  await run()
  process.exit(0)
} catch (err) {
  console.error(err)
  process.exit(1)
}
