/** 🗞️ Daily bulletin settings on the auto-post global. Safe to run twice. */
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const q of [
    sql`ALTER TABLE \`social_relay\` ADD \`bulletin_enabled\` integer DEFAULT false;`,
    sql`ALTER TABLE \`social_relay\` ADD \`bulletin_times\` text DEFAULT '07:30, 19:30';`,
    sql`ALTER TABLE \`social_relay\` ADD \`bulletin_count\` numeric DEFAULT 5;`,
    sql`ALTER TABLE \`social_relay\` ADD \`bulletin_title\` text DEFAULT 'आज की बड़ी खबरें';`,
    sql`ALTER TABLE \`social_relay\` ADD \`bulletin_last\` text;`,
    sql`ALTER TABLE \`social_relay_targets\` ADD \`bulletin\` integer DEFAULT true;`,
  ]) {
    try {
      await db.run(q)
    } catch (err: any) {
      if (!/duplicate column/i.test(`${err?.message || ''} ${err?.cause?.message || ''}`)) throw err
    }
  }
}

export async function down(_: MigrateDownArgs): Promise<void> {}
