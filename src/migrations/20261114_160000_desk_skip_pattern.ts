/**
 * Repair: production got the first version of the newsdesk migration (from a preview-branch
 * build) without news_sources.skip_pattern. Adds the column only where it is missing.
 */
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  try {
    await db.run(sql`ALTER TABLE \`news_sources\` ADD \`skip_pattern\` text;`)
  } catch (err: any) {
    const msg = `${err?.message || ''} ${err?.cause?.message || ''}`
    if (!/duplicate column/i.test(msg)) throw err
  }
}

export async function down(_: MigrateDownArgs): Promise<void> {}
