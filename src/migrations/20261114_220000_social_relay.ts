/**
 * 📣 Channel / Group auto-post (global "social-relay") + relay_log (which article went where).
 * Safe to run twice.
 */
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`social_relay\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`enabled\` integer DEFAULT true,
  	\`updated_at\` text,
  	\`created_at\` text
  );
  `)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`social_relay_targets\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`label\` text NOT NULL,
  	\`kind\` text DEFAULT 'telegram' NOT NULL,
  	\`enabled\` integer DEFAULT true,
  	\`chat_id\` text,
  	\`secret_name\` text NOT NULL,
  	\`categories\` text,
  	\`breaking_only\` integer,
  	\`with_image\` integer DEFAULT true,
  	\`template\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`social_relay\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`social_relay_targets_order_idx\` ON \`social_relay_targets\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`social_relay_targets_parent_id_idx\` ON \`social_relay_targets\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS relay_log (
    article_id integer NOT NULL, target_id text NOT NULL, target_label text, status text,
    error text, at text, PRIMARY KEY (article_id, target_id))`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE IF EXISTS \`social_relay_targets\`;`)
  await db.run(sql`DROP TABLE IF EXISTS \`social_relay\`;`)
}
