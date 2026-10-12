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

  await db.createMigration({ migrationName: 'update', payload, skipEmpty: true })
  payload.logger.info('✅ migration step finished')
  process.exit(0)
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
