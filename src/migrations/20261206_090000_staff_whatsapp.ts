/** Team WhatsApp notices (story handed to a reporter): settings on the auto-post global. Safe to run twice. */
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  const add = async (q: ReturnType<typeof sql>) => {
    try {
      await db.run(q)
    } catch (err: any) {
      if (!/duplicate column/i.test(`${err?.message || ''} ${err?.cause?.message || ''}`)) throw err
    }
  }
  await add(sql`ALTER TABLE \`social_relay\` ADD \`staff_notify\` integer DEFAULT false;`)
  await add(sql`ALTER TABLE \`social_relay\` ADD \`staff_relay_url\` text DEFAULT 'https://relay.vividbrandify.com';`)
  await add(sql`ALTER TABLE \`social_relay\` ADD \`staff_session\` text;`)
  await add(sql`ALTER TABLE \`social_relay\` ADD \`staff_secret_name\` text DEFAULT 'VIVID_RELAY_API_KEY';`)
}

export async function down(_: MigrateDownArgs): Promise<void> {}
