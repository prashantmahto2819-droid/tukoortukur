/** Groq / OpenRouter model names on the AI desk + newsletter settings. Safe to run twice. */
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  const add = async (q: ReturnType<typeof sql>) => {
    try {
      await db.run(q)
    } catch (err: any) {
      if (!/duplicate column/i.test(`${err?.message || ''} ${err?.cause?.message || ''}`)) throw err
    }
  }
  await add(sql`ALTER TABLE \`ai_desk\` ADD \`groq_model\` text DEFAULT 'llama-3.3-70b-versatile';`)
  await add(sql`ALTER TABLE \`ai_desk\` ADD \`openrouter_model\` text;`)
  await add(sql`ALTER TABLE \`site_settings\` ADD \`newsletter_enabled\` integer DEFAULT false;`)
  await add(sql`ALTER TABLE \`site_settings\` ADD \`newsletter_day\` text DEFAULT 'sun';`)
  await add(sql`ALTER TABLE \`site_settings\` ADD \`newsletter_time\` text DEFAULT '08:00';`)
}

export async function down(_: MigrateDownArgs): Promise<void> {}
