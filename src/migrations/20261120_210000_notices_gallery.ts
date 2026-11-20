/** 🎓 Jobs / results notices + 📸 photo gallery on stories. Safe to run twice. */
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`notices\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`title\` text NOT NULL,
  	\`kind\` text DEFAULT 'job' NOT NULL,
  	\`org\` text NOT NULL,
  	\`scope\` text DEFAULT 'cg',
  	\`active\` integer DEFAULT true,
  	\`posts\` numeric,
  	\`qualification\` text,
  	\`start_date\` text,
  	\`last_date\` text,
  	\`link\` text NOT NULL,
  	\`details\` text,
  	\`article_id\` integer,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`article_id\`) REFERENCES \`articles\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`notices_kind_idx\` ON \`notices\` (\`kind\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`notices_last_date_idx\` ON \`notices\` (\`last_date\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`notices_article_idx\` ON \`notices\` (\`article_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`notices_updated_at_idx\` ON \`notices\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`notices_created_at_idx\` ON \`notices\` (\`created_at\`);`)

  await db.run(sql`CREATE TABLE IF NOT EXISTS \`articles_gallery\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`image_id\` integer,
  	\`caption\` text,
  	FOREIGN KEY (\`image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`articles\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`articles_gallery_order_idx\` ON \`articles_gallery\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`articles_gallery_parent_id_idx\` ON \`articles_gallery\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`articles_gallery_image_idx\` ON \`articles_gallery\` (\`image_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`_articles_v_version_gallery\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`image_id\` integer,
  	\`caption\` text,
  	\`_uuid\` text,
  	FOREIGN KEY (\`image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_articles_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_articles_v_version_gallery_order_idx\` ON \`_articles_v_version_gallery\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_articles_v_version_gallery_parent_id_idx\` ON \`_articles_v_version_gallery\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_articles_v_version_gallery_image_idx\` ON \`_articles_v_version_gallery\` (\`image_id\`);`)

  try {
    await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`notices_id\` integer REFERENCES \`notices\`(\`id\`) ON UPDATE no action ON DELETE cascade;`)
  } catch (err: any) {
    if (!/duplicate column/i.test(`${err?.message || ''} ${err?.cause?.message || ''}`)) throw err
  }
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_notices_id_idx\` ON \`payload_locked_documents_rels\` (\`notices_id\`);`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE IF EXISTS \`notices\`;`)
  await db.run(sql`DROP TABLE IF EXISTS \`articles_gallery\`;`)
  await db.run(sql`DROP TABLE IF EXISTS \`_articles_v_version_gallery\`;`)
}
