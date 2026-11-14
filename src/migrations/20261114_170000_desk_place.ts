/** AI Desk: city / district of a suggestion (for the place badge and filter). Hand-written. */
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  try {
    await db.run(sql`ALTER TABLE \`news_stories\` ADD \`place\` text;`)
  } catch (err: any) {
    if (!/duplicate column/i.test(`${err?.message || ''} ${err?.cause?.message || ''}`)) throw err
  }
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`news_stories_place_idx\` ON \`news_stories\` (\`place\`);`)
}

export async function down(_: MigrateDownArgs): Promise<void> {}
