/** 💰 Daily rates global. Safe to run twice. */
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`daily_rates\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`rate_date\` text,
  	\`city\` text DEFAULT 'रायपुर',
  	\`source_note\` text DEFAULT 'IBJA / IOCL',
  	\`gold24\` numeric,
  	\`gold22\` numeric,
  	\`silver\` numeric,
  	\`petrol\` numeric,
  	\`diesel\` numeric,
  	\`lpg\` numeric,
  	\`updated_at\` text,
  	\`created_at\` text
  );
  `)
  try {
    await db.run(sql`ALTER TABLE \`notices\` ADD \`auto\` integer DEFAULT false;`)
  } catch (err: any) {
    if (!/duplicate column/i.test(`${err?.message || ''} ${err?.cause?.message || ''}`)) throw err
  }
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE IF EXISTS \`daily_rates\`;`)
}
