/** 📊 Live scoreboards (election tally) + live_cache (cricket). Safe to run twice. */
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`scoreboards\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`title\` text NOT NULL,
  	\`kind\` text DEFAULT 'election' NOT NULL,
  	\`active\` integer DEFAULT true,
  	\`total_seats\` numeric,
  	\`majority\` numeric,
  	\`note\` text,
  	\`source_url\` text,
  	\`auto\` integer DEFAULT false,
  	\`last_fetched_at\` text,
  	\`last_via\` text,
  	\`last_error\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`scoreboards_updated_at_idx\` ON \`scoreboards\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`scoreboards_created_at_idx\` ON \`scoreboards\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`scoreboards_rows\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`label\` text NOT NULL,
  	\`short\` text,
  	\`won\` numeric DEFAULT 0,
  	\`leading\` numeric DEFAULT 0,
  	\`color\` text DEFAULT '#6b7280',
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`scoreboards\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`scoreboards_rows_order_idx\` ON \`scoreboards_rows\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`scoreboards_rows_parent_id_idx\` ON \`scoreboards_rows\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS live_cache (key text PRIMARY KEY NOT NULL, json text, at text)`)
  try {
    await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`scoreboards_id\` integer REFERENCES \`scoreboards\`(\`id\`) ON UPDATE no action ON DELETE cascade;`)
  } catch (err: any) {
    if (!/duplicate column/i.test(`${err?.message || ''} ${err?.cause?.message || ''}`)) throw err
  }
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_scoreboards_id_idx\` ON \`payload_locked_documents_rels\` (\`scoreboards_id\`);`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE IF EXISTS \`scoreboards_rows\`;`)
  await db.run(sql`DROP TABLE IF EXISTS \`scoreboards\`;`)
}
