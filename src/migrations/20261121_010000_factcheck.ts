/** ✅ Fact-check fields on articles + "hide the AI line" switch in Site Settings. Safe to run twice. */
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  const add = async (q: ReturnType<typeof sql>) => {
    try {
      await db.run(q)
    } catch (err: any) {
      if (!/duplicate column/i.test(`${err?.message || ''} ${err?.cause?.message || ''}`)) throw err
    }
  }
  await add(sql`ALTER TABLE \`articles\` ADD \`fact_claim\` text;`)
  await add(sql`ALTER TABLE \`articles\` ADD \`fact_verdict\` text;`)
  await add(sql`ALTER TABLE \`_articles_v\` ADD \`version_fact_claim\` text;`)
  await add(sql`ALTER TABLE \`_articles_v\` ADD \`version_fact_verdict\` text;`)
  await add(sql`ALTER TABLE \`site_settings\` ADD \`hide_ai_note\` integer DEFAULT false;`)
}

export async function down(_: MigrateDownArgs): Promise<void> {}
