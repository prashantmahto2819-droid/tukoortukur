/** 📣 Auto-post: Vivid Relay (own WhatsApp gateway) needs its address and website key. Safe to run twice. */
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const q of [
    sql`ALTER TABLE \`social_relay_targets\` ADD \`relay_url\` text DEFAULT 'https://relay.vividbrandify.com';`,
    sql`ALTER TABLE \`social_relay_targets\` ADD \`relay_key\` text;`,
  ]) {
    try {
      await db.run(q)
    } catch (err: any) {
      if (!/duplicate column/i.test(`${err?.message || ''} ${err?.cause?.message || ''}`)) throw err
    }
  }
}

export async function down(_: MigrateDownArgs): Promise<void> {}
