/**
 * Slider Studio tables. Hand-checked like the newsroom migration: the generated version rebuilt
 * payload_locked_documents_rels (DROP + re-create) to attach one foreign key; on D1 that is
 * replaced by ADD COLUMN ... REFERENCES. Only CREATE TABLE / ADD COLUMN / CREATE INDEX here.
 */
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`sliders_slides\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`kind\` text DEFAULT 'custom',
  	\`article_id\` integer,
  	\`image_id\` integer,
  	\`mobile_image_id\` integer,
  	\`video_id\` integer,
  	\`button_link\` text,
  	\`button2_link\` text,
  	FOREIGN KEY (\`article_id\`) REFERENCES \`articles\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`mobile_image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`video_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`sliders\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`sliders_slides_order_idx\` ON \`sliders_slides\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`sliders_slides_parent_id_idx\` ON \`sliders_slides\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`sliders_slides_article_idx\` ON \`sliders_slides\` (\`article_id\`);`)
  await db.run(sql`CREATE INDEX \`sliders_slides_image_idx\` ON \`sliders_slides\` (\`image_id\`);`)
  await db.run(sql`CREATE INDEX \`sliders_slides_mobile_image_idx\` ON \`sliders_slides\` (\`mobile_image_id\`);`)
  await db.run(sql`CREATE INDEX \`sliders_slides_video_idx\` ON \`sliders_slides\` (\`video_id\`);`)
  await db.run(sql`CREATE TABLE \`sliders_slides_locales\` (
  	\`badge\` text,
  	\`title\` text,
  	\`text\` text,
  	\`button_text\` text,
  	\`button2_text\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`sliders_slides\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`sliders_slides_locales_locale_parent_id_unique\` ON \`sliders_slides_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`sliders_placements\` (
  	\`order\` integer NOT NULL,
  	\`parent_id\` integer NOT NULL,
  	\`value\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`sliders\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`sliders_placements_order_idx\` ON \`sliders_placements\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`sliders_placements_parent_idx\` ON \`sliders_placements\` (\`parent_id\`);`)
  await db.run(sql`CREATE TABLE \`sliders\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`name\` text,
  	\`source\` text DEFAULT 'manual',
  	\`count\` numeric DEFAULT 5,
  	\`category_id\` integer,
  	\`effect\` text DEFAULT 'slide',
  	\`text_anim\` text DEFAULT 'rise',
  	\`aspect\` text DEFAULT 'video',
  	\`m_aspect\` text DEFAULT 'portrait',
  	\`text_pos\` text DEFAULT 'bottom-left',
  	\`overlay\` text DEFAULT 'gradient',
  	\`interval\` numeric DEFAULT 5,
  	\`speed\` numeric DEFAULT 700,
  	\`accent\` text DEFAULT '#e1262d',
  	\`autoplay\` integer DEFAULT true,
  	\`loop\` integer DEFAULT true,
  	\`pause_on_hover\` integer DEFAULT true,
  	\`rounded\` integer DEFAULT true,
  	\`arrows\` integer DEFAULT true,
  	\`dots\` integer DEFAULT true,
  	\`progress\` integer DEFAULT true,
  	\`thumbs\` integer DEFAULT false,
  	\`counter\` integer DEFAULT false,
  	\`language\` text DEFAULT 'both',
  	\`start_date\` text,
  	\`end_date\` text,
  	\`order\` numeric DEFAULT 10,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`_status\` text DEFAULT 'draft',
  	FOREIGN KEY (\`category_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`sliders_category_idx\` ON \`sliders\` (\`category_id\`);`)
  await db.run(sql`CREATE INDEX \`sliders_updated_at_idx\` ON \`sliders\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`sliders_created_at_idx\` ON \`sliders\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`sliders__status_idx\` ON \`sliders\` (\`_status\`);`)
  await db.run(sql`CREATE TABLE \`sliders_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`categories_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`sliders\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`categories_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`sliders_rels_order_idx\` ON \`sliders_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`sliders_rels_parent_idx\` ON \`sliders_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`sliders_rels_path_idx\` ON \`sliders_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`sliders_rels_categories_id_idx\` ON \`sliders_rels\` (\`categories_id\`);`)
  await db.run(sql`CREATE TABLE \`_sliders_v_version_slides\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`kind\` text DEFAULT 'custom',
  	\`article_id\` integer,
  	\`image_id\` integer,
  	\`mobile_image_id\` integer,
  	\`video_id\` integer,
  	\`button_link\` text,
  	\`button2_link\` text,
  	\`_uuid\` text,
  	FOREIGN KEY (\`article_id\`) REFERENCES \`articles\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`mobile_image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`video_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_sliders_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_sliders_v_version_slides_order_idx\` ON \`_sliders_v_version_slides\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_sliders_v_version_slides_parent_id_idx\` ON \`_sliders_v_version_slides\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_sliders_v_version_slides_article_idx\` ON \`_sliders_v_version_slides\` (\`article_id\`);`)
  await db.run(sql`CREATE INDEX \`_sliders_v_version_slides_image_idx\` ON \`_sliders_v_version_slides\` (\`image_id\`);`)
  await db.run(sql`CREATE INDEX \`_sliders_v_version_slides_mobile_image_idx\` ON \`_sliders_v_version_slides\` (\`mobile_image_id\`);`)
  await db.run(sql`CREATE INDEX \`_sliders_v_version_slides_video_idx\` ON \`_sliders_v_version_slides\` (\`video_id\`);`)
  await db.run(sql`CREATE TABLE \`_sliders_v_version_slides_locales\` (
  	\`badge\` text,
  	\`title\` text,
  	\`text\` text,
  	\`button_text\` text,
  	\`button2_text\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_sliders_v_version_slides\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`_sliders_v_version_slides_locales_locale_parent_id_unique\` ON \`_sliders_v_version_slides_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_sliders_v_version_placements\` (
  	\`order\` integer NOT NULL,
  	\`parent_id\` integer NOT NULL,
  	\`value\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_sliders_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_sliders_v_version_placements_order_idx\` ON \`_sliders_v_version_placements\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_sliders_v_version_placements_parent_idx\` ON \`_sliders_v_version_placements\` (\`parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_sliders_v\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`parent_id\` integer,
  	\`version_name\` text,
  	\`version_source\` text DEFAULT 'manual',
  	\`version_count\` numeric DEFAULT 5,
  	\`version_category_id\` integer,
  	\`version_effect\` text DEFAULT 'slide',
  	\`version_text_anim\` text DEFAULT 'rise',
  	\`version_aspect\` text DEFAULT 'video',
  	\`version_m_aspect\` text DEFAULT 'portrait',
  	\`version_text_pos\` text DEFAULT 'bottom-left',
  	\`version_overlay\` text DEFAULT 'gradient',
  	\`version_interval\` numeric DEFAULT 5,
  	\`version_speed\` numeric DEFAULT 700,
  	\`version_accent\` text DEFAULT '#e1262d',
  	\`version_autoplay\` integer DEFAULT true,
  	\`version_loop\` integer DEFAULT true,
  	\`version_pause_on_hover\` integer DEFAULT true,
  	\`version_rounded\` integer DEFAULT true,
  	\`version_arrows\` integer DEFAULT true,
  	\`version_dots\` integer DEFAULT true,
  	\`version_progress\` integer DEFAULT true,
  	\`version_thumbs\` integer DEFAULT false,
  	\`version_counter\` integer DEFAULT false,
  	\`version_language\` text DEFAULT 'both',
  	\`version_start_date\` text,
  	\`version_end_date\` text,
  	\`version_order\` numeric DEFAULT 10,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`version__status\` text DEFAULT 'draft',
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`snapshot\` integer,
  	\`published_locale\` text,
  	\`latest\` integer,
  	\`autosave\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`sliders\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_category_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_sliders_v_parent_idx\` ON \`_sliders_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_sliders_v_version_version_category_idx\` ON \`_sliders_v\` (\`version_category_id\`);`)
  await db.run(sql`CREATE INDEX \`_sliders_v_version_version_updated_at_idx\` ON \`_sliders_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_sliders_v_version_version_created_at_idx\` ON \`_sliders_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_sliders_v_version_version__status_idx\` ON \`_sliders_v\` (\`version__status\`);`)
  await db.run(sql`CREATE INDEX \`_sliders_v_created_at_idx\` ON \`_sliders_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_sliders_v_updated_at_idx\` ON \`_sliders_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_sliders_v_snapshot_idx\` ON \`_sliders_v\` (\`snapshot\`);`)
  await db.run(sql`CREATE INDEX \`_sliders_v_published_locale_idx\` ON \`_sliders_v\` (\`published_locale\`);`)
  await db.run(sql`CREATE INDEX \`_sliders_v_latest_idx\` ON \`_sliders_v\` (\`latest\`);`)
  await db.run(sql`CREATE INDEX \`_sliders_v_autosave_idx\` ON \`_sliders_v\` (\`autosave\`);`)
  await db.run(sql`CREATE TABLE \`_sliders_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`categories_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_sliders_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`categories_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_sliders_v_rels_order_idx\` ON \`_sliders_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_sliders_v_rels_parent_idx\` ON \`_sliders_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_sliders_v_rels_path_idx\` ON \`_sliders_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_sliders_v_rels_categories_id_idx\` ON \`_sliders_v_rels\` (\`categories_id\`);`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`sliders_id\` integer REFERENCES \`sliders\`(\`id\`) ON UPDATE no action ON DELETE cascade;`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_sliders_id_idx\` ON \`payload_locked_documents_rels\` (\`sliders_id\`);`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE IF EXISTS \`_sliders_v_rels\`;`)
  await db.run(sql`DROP TABLE IF EXISTS \`_sliders_v_version_placements\`;`)
  await db.run(sql`DROP TABLE IF EXISTS \`_sliders_v_version_slides_locales\`;`)
  await db.run(sql`DROP TABLE IF EXISTS \`_sliders_v_version_slides\`;`)
  await db.run(sql`DROP TABLE IF EXISTS \`sliders_rels\`;`)
  await db.run(sql`DROP TABLE IF EXISTS \`sliders_placements\`;`)
  await db.run(sql`DROP TABLE IF EXISTS \`sliders_slides_locales\`;`)
  await db.run(sql`DROP TABLE IF EXISTS \`sliders_slides\`;`)
}
