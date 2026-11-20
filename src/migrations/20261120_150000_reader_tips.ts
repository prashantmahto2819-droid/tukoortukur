/** 📨 Reader news tips. Safe to run twice. */
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`reader_tips\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`status\` text DEFAULT 'new' NOT NULL,
  	\`name\` text NOT NULL,
  	\`phone\` text,
  	\`place\` text,
  	\`message\` text NOT NULL,
  	\`note\` text,
  	\`article_id\` integer,
  	\`ip_hash\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`article_id\`) REFERENCES \`articles\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`reader_tips_status_idx\` ON \`reader_tips\` (\`status\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`reader_tips_article_idx\` ON \`reader_tips\` (\`article_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`reader_tips_ip_hash_idx\` ON \`reader_tips\` (\`ip_hash\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`reader_tips_updated_at_idx\` ON \`reader_tips\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`reader_tips_created_at_idx\` ON \`reader_tips\` (\`created_at\`);`)
  try {
    await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`reader_tips_id\` integer REFERENCES \`reader_tips\`(\`id\`) ON UPDATE no action ON DELETE cascade;`)
  } catch (err: any) {
    if (!/duplicate column/i.test(`${err?.message || ''} ${err?.cause?.message || ''}`)) throw err
  }
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_reader_tips_id_idx\` ON \`payload_locked_documents_rels\` (\`reader_tips_id\`);`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE IF EXISTS \`reader_tips\`;`)
}
