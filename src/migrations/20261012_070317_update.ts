import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`articles_highlights_locales\` (
  	\`point\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`articles_highlights\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`articles_highlights_locales_locale_parent_id_unique\` ON \`articles_highlights_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`articles_locales\` (
  	\`title\` text,
  	\`excerpt\` text,
  	\`content\` text,
  	\`location\` text,
  	\`correction\` text,
  	\`seo_meta_title\` text,
  	\`seo_meta_description\` text,
  	\`auto_translated\` integer DEFAULT false,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`articles\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`articles_locales_locale_parent_id_unique\` ON \`articles_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_articles_v_version_highlights_locales\` (
  	\`point\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_articles_v_version_highlights\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`_articles_v_version_highlights_locales_locale_parent_id_uniq\` ON \`_articles_v_version_highlights_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_articles_v_locales\` (
  	\`version_title\` text,
  	\`version_excerpt\` text,
  	\`version_content\` text,
  	\`version_location\` text,
  	\`version_correction\` text,
  	\`version_seo_meta_title\` text,
  	\`version_seo_meta_description\` text,
  	\`version_auto_translated\` integer DEFAULT false,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_articles_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`_articles_v_locales_locale_parent_id_unique\` ON \`_articles_v_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`reels_locales\` (
  	\`title\` text,
  	\`caption\` text,
  	\`auto_translated\` integer DEFAULT false,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`reels\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`reels_locales_locale_parent_id_unique\` ON \`reels_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_reels_v_locales\` (
  	\`version_title\` text,
  	\`version_caption\` text,
  	\`version_auto_translated\` integer DEFAULT false,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_reels_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`_reels_v_locales_locale_parent_id_unique\` ON \`_reels_v_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`web_stories_slides_locales\` (
  	\`heading\` text,
  	\`text\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`web_stories_slides\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`web_stories_slides_locales_locale_parent_id_unique\` ON \`web_stories_slides_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`web_stories_locales\` (
  	\`title\` text,
  	\`auto_translated\` integer DEFAULT false,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`web_stories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`web_stories_locales_locale_parent_id_unique\` ON \`web_stories_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_web_stories_v_version_slides_locales\` (
  	\`heading\` text,
  	\`text\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_web_stories_v_version_slides\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`_web_stories_v_version_slides_locales_locale_parent_id_uniqu\` ON \`_web_stories_v_version_slides_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_web_stories_v_locales\` (
  	\`version_title\` text,
  	\`version_auto_translated\` integer DEFAULT false,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_web_stories_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`_web_stories_v_locales_locale_parent_id_unique\` ON \`_web_stories_v_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`live_blogs_updates_locales\` (
  	\`headline\` text,
  	\`body\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`live_blogs_updates\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`live_blogs_updates_locales_locale_parent_id_unique\` ON \`live_blogs_updates_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`live_blogs_locales\` (
  	\`title\` text,
  	\`summary\` text,
  	\`auto_translated\` integer DEFAULT false,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`live_blogs\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`live_blogs_locales_locale_parent_id_unique\` ON \`live_blogs_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_live_blogs_v_version_updates_locales\` (
  	\`headline\` text,
  	\`body\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_live_blogs_v_version_updates\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`_live_blogs_v_version_updates_locales_locale_parent_id_uniqu\` ON \`_live_blogs_v_version_updates_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_live_blogs_v_locales\` (
  	\`version_title\` text,
  	\`version_summary\` text,
  	\`version_auto_translated\` integer DEFAULT false,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_live_blogs_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`_live_blogs_v_locales_locale_parent_id_unique\` ON \`_live_blogs_v_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`categories_locales\` (
  	\`name\` text NOT NULL,
  	\`description\` text,
  	\`seo_meta_title\` text,
  	\`seo_meta_description\` text,
  	\`auto_translated\` integer DEFAULT false,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`categories_locales_locale_parent_id_unique\` ON \`categories_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`pages_locales\` (
  	\`title\` text NOT NULL,
  	\`content\` text NOT NULL,
  	\`seo_meta_title\` text,
  	\`seo_meta_description\` text,
  	\`auto_translated\` integer DEFAULT false,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`pages_locales_locale_parent_id_unique\` ON \`pages_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`grievances\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`ticket\` text,
  	\`type\` text NOT NULL,
  	\`name\` text NOT NULL,
  	\`email\` text NOT NULL,
  	\`phone\` text,
  	\`url\` text,
  	\`message\` text NOT NULL,
  	\`status\` text DEFAULT 'new',
  	\`due_by\` text,
  	\`response\` text,
  	\`resolved_at\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`grievances_ticket_idx\` ON \`grievances\` (\`ticket\`);`)
  await db.run(sql`CREATE INDEX \`grievances_updated_at_idx\` ON \`grievances\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`grievances_created_at_idx\` ON \`grievances\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`site_settings_locales\` (
  	\`tagline\` text DEFAULT 'हर ख़बर पर नज़र',
  	\`home_seo_description\` text DEFAULT 'Tukoor Tukur पर पढ़ें देश-विदेश, खेल, हेल्थ, साइंस, क्राइम और वायरल ख़बरें — सबसे तेज़ अपडेट, रील्स और वेब स्टोरीज़।',
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`_locale\` text NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`site_settings\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`site_settings_locales_locale_parent_id_unique\` ON \`site_settings_locales\` (\`_locale\`,\`_parent_id\`);`)
  await db.run(sql`ALTER TABLE \`articles\` ADD \`is_sponsored\` integer;`)
  await db.run(sql`ALTER TABLE \`articles\` ADD \`sponsor_name\` text;`)
  await db.run(sql`ALTER TABLE \`articles\` ADD \`sensitive_case\` integer;`)
  await db.run(sql`ALTER TABLE \`articles\` ADD \`identity_hidden\` integer;`)
  await db.run(sql`ALTER TABLE \`articles\` ADD \`corrected_at\` text;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` ADD \`version_is_sponsored\` integer;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` ADD \`version_sponsor_name\` text;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` ADD \`version_sensitive_case\` integer;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` ADD \`version_identity_hidden\` integer;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` ADD \`version_corrected_at\` text;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` ADD \`snapshot\` integer;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` ADD \`published_locale\` text;`)
  await db.run(sql`ALTER TABLE \`_reels_v\` ADD \`snapshot\` integer;`)
  await db.run(sql`ALTER TABLE \`_reels_v\` ADD \`published_locale\` text;`)
  await db.run(sql`ALTER TABLE \`_web_stories_v\` ADD \`snapshot\` integer;`)
  await db.run(sql`ALTER TABLE \`_web_stories_v\` ADD \`published_locale\` text;`)
  await db.run(sql`ALTER TABLE \`_live_blogs_v\` ADD \`snapshot\` integer;`)
  await db.run(sql`ALTER TABLE \`_live_blogs_v\` ADD \`published_locale\` text;`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`grievances_id\` integer;`)
  await db.run(sql`ALTER TABLE \`site_settings_ticker_items\` ADD \`_locale\` text NOT NULL;`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`publisher_name\` text;`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`editor_name\` text;`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`registered_address\` text;`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`grievance_name\` text;`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`grievance_designation\` text DEFAULT 'Grievance Officer';`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`grievance_email\` text;`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`grievance_phone\` text;`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`grievance_address\` text;`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`notify_email\` text;`)
  await db.run(sql`CREATE INDEX \`_articles_v_snapshot_idx\` ON \`_articles_v\` (\`snapshot\`);`)
  await db.run(sql`CREATE INDEX \`_articles_v_published_locale_idx\` ON \`_articles_v\` (\`published_locale\`);`)
  await db.run(sql`ALTER TABLE \`_articles_v\` DROP COLUMN \`version_title\`;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` DROP COLUMN \`version_excerpt\`;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` DROP COLUMN \`version_content\`;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` DROP COLUMN \`version_location\`;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` DROP COLUMN \`version_seo_meta_title\`;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` DROP COLUMN \`version_seo_meta_description\`;`)
  await db.run(sql`CREATE INDEX \`_reels_v_snapshot_idx\` ON \`_reels_v\` (\`snapshot\`);`)
  await db.run(sql`CREATE INDEX \`_reels_v_published_locale_idx\` ON \`_reels_v\` (\`published_locale\`);`)
  await db.run(sql`ALTER TABLE \`_reels_v\` DROP COLUMN \`version_title\`;`)
  await db.run(sql`ALTER TABLE \`_reels_v\` DROP COLUMN \`version_caption\`;`)
  await db.run(sql`CREATE INDEX \`_web_stories_v_snapshot_idx\` ON \`_web_stories_v\` (\`snapshot\`);`)
  await db.run(sql`CREATE INDEX \`_web_stories_v_published_locale_idx\` ON \`_web_stories_v\` (\`published_locale\`);`)
  await db.run(sql`ALTER TABLE \`_web_stories_v\` DROP COLUMN \`version_title\`;`)
  await db.run(sql`CREATE INDEX \`_live_blogs_v_snapshot_idx\` ON \`_live_blogs_v\` (\`snapshot\`);`)
  await db.run(sql`CREATE INDEX \`_live_blogs_v_published_locale_idx\` ON \`_live_blogs_v\` (\`published_locale\`);`)
  await db.run(sql`ALTER TABLE \`_live_blogs_v\` DROP COLUMN \`version_title\`;`)
  await db.run(sql`ALTER TABLE \`_live_blogs_v\` DROP COLUMN \`version_summary\`;`)
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_payload_locked_documents_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`articles_id\` integer,
  	\`reels_id\` integer,
  	\`web_stories_id\` integer,
  	\`live_blogs_id\` integer,
  	\`categories_id\` integer,
  	\`tags_id\` integer,
  	\`media_id\` integer,
  	\`pages_id\` integer,
  	\`grievances_id\` integer,
  	\`users_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_locked_documents\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`articles_id\`) REFERENCES \`articles\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`reels_id\`) REFERENCES \`reels\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`web_stories_id\`) REFERENCES \`web_stories\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`live_blogs_id\`) REFERENCES \`live_blogs\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`categories_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`tags_id\`) REFERENCES \`tags\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`media_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`pages_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`grievances_id\`) REFERENCES \`grievances\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new_payload_locked_documents_rels\`("id", "order", "parent_id", "path", "articles_id", "reels_id", "web_stories_id", "live_blogs_id", "categories_id", "tags_id", "media_id", "pages_id", "grievances_id", "users_id") SELECT "id", "order", "parent_id", "path", "articles_id", "reels_id", "web_stories_id", "live_blogs_id", "categories_id", "tags_id", "media_id", "pages_id", "grievances_id", "users_id" FROM \`payload_locked_documents_rels\`;`)
  await db.run(sql`DROP TABLE \`payload_locked_documents_rels\`;`)
  await db.run(sql`ALTER TABLE \`__new_payload_locked_documents_rels\` RENAME TO \`payload_locked_documents_rels\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_order_idx\` ON \`payload_locked_documents_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_parent_idx\` ON \`payload_locked_documents_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_path_idx\` ON \`payload_locked_documents_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_articles_id_idx\` ON \`payload_locked_documents_rels\` (\`articles_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_reels_id_idx\` ON \`payload_locked_documents_rels\` (\`reels_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_web_stories_id_idx\` ON \`payload_locked_documents_rels\` (\`web_stories_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_live_blogs_id_idx\` ON \`payload_locked_documents_rels\` (\`live_blogs_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_categories_id_idx\` ON \`payload_locked_documents_rels\` (\`categories_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_tags_id_idx\` ON \`payload_locked_documents_rels\` (\`tags_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_media_id_idx\` ON \`payload_locked_documents_rels\` (\`media_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_pages_id_idx\` ON \`payload_locked_documents_rels\` (\`pages_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_grievances_id_idx\` ON \`payload_locked_documents_rels\` (\`grievances_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_users_id_idx\` ON \`payload_locked_documents_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE INDEX \`site_settings_ticker_items_locale_idx\` ON \`site_settings_ticker_items\` (\`_locale\`);`)
  await db.run(sql`ALTER TABLE \`articles_highlights\` DROP COLUMN \`point\`;`)
  await db.run(sql`ALTER TABLE \`articles\` DROP COLUMN \`title\`;`)
  await db.run(sql`ALTER TABLE \`articles\` DROP COLUMN \`excerpt\`;`)
  await db.run(sql`ALTER TABLE \`articles\` DROP COLUMN \`content\`;`)
  await db.run(sql`ALTER TABLE \`articles\` DROP COLUMN \`location\`;`)
  await db.run(sql`ALTER TABLE \`articles\` DROP COLUMN \`seo_meta_title\`;`)
  await db.run(sql`ALTER TABLE \`articles\` DROP COLUMN \`seo_meta_description\`;`)
  await db.run(sql`ALTER TABLE \`_articles_v_version_highlights\` DROP COLUMN \`point\`;`)
  await db.run(sql`ALTER TABLE \`reels\` DROP COLUMN \`title\`;`)
  await db.run(sql`ALTER TABLE \`reels\` DROP COLUMN \`caption\`;`)
  await db.run(sql`ALTER TABLE \`web_stories_slides\` DROP COLUMN \`heading\`;`)
  await db.run(sql`ALTER TABLE \`web_stories_slides\` DROP COLUMN \`text\`;`)
  await db.run(sql`ALTER TABLE \`web_stories\` DROP COLUMN \`title\`;`)
  await db.run(sql`ALTER TABLE \`_web_stories_v_version_slides\` DROP COLUMN \`heading\`;`)
  await db.run(sql`ALTER TABLE \`_web_stories_v_version_slides\` DROP COLUMN \`text\`;`)
  await db.run(sql`ALTER TABLE \`live_blogs_updates\` DROP COLUMN \`headline\`;`)
  await db.run(sql`ALTER TABLE \`live_blogs_updates\` DROP COLUMN \`body\`;`)
  await db.run(sql`ALTER TABLE \`live_blogs\` DROP COLUMN \`title\`;`)
  await db.run(sql`ALTER TABLE \`live_blogs\` DROP COLUMN \`summary\`;`)
  await db.run(sql`ALTER TABLE \`_live_blogs_v_version_updates\` DROP COLUMN \`headline\`;`)
  await db.run(sql`ALTER TABLE \`_live_blogs_v_version_updates\` DROP COLUMN \`body\`;`)
  await db.run(sql`ALTER TABLE \`categories\` DROP COLUMN \`name\`;`)
  await db.run(sql`ALTER TABLE \`categories\` DROP COLUMN \`description\`;`)
  await db.run(sql`ALTER TABLE \`categories\` DROP COLUMN \`seo_meta_title\`;`)
  await db.run(sql`ALTER TABLE \`categories\` DROP COLUMN \`seo_meta_description\`;`)
  await db.run(sql`ALTER TABLE \`pages\` DROP COLUMN \`title\`;`)
  await db.run(sql`ALTER TABLE \`pages\` DROP COLUMN \`content\`;`)
  await db.run(sql`ALTER TABLE \`pages\` DROP COLUMN \`seo_meta_title\`;`)
  await db.run(sql`ALTER TABLE \`pages\` DROP COLUMN \`seo_meta_description\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`tagline\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`home_seo_description\`;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`articles_highlights\` ADD \`point\` text;`)
  await db.run(sql`ALTER TABLE \`articles\` ADD \`title\` text;`)
  await db.run(sql`ALTER TABLE \`articles\` ADD \`excerpt\` text;`)
  await db.run(sql`ALTER TABLE \`articles\` ADD \`content\` text;`)
  await db.run(sql`ALTER TABLE \`articles\` ADD \`location\` text;`)
  await db.run(sql`ALTER TABLE \`articles\` ADD \`seo_meta_title\` text;`)
  await db.run(sql`ALTER TABLE \`articles\` ADD \`seo_meta_description\` text;`)
  await db.run(sql`ALTER TABLE \`_articles_v_version_highlights\` ADD \`point\` text;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` ADD \`version_title\` text;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` ADD \`version_excerpt\` text;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` ADD \`version_content\` text;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` ADD \`version_location\` text;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` ADD \`version_seo_meta_title\` text;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` ADD \`version_seo_meta_description\` text;`)
  await db.run(sql`ALTER TABLE \`reels\` ADD \`title\` text;`)
  await db.run(sql`ALTER TABLE \`reels\` ADD \`caption\` text;`)
  await db.run(sql`ALTER TABLE \`_reels_v\` ADD \`version_title\` text;`)
  await db.run(sql`ALTER TABLE \`_reels_v\` ADD \`version_caption\` text;`)
  await db.run(sql`ALTER TABLE \`web_stories_slides\` ADD \`heading\` text;`)
  await db.run(sql`ALTER TABLE \`web_stories_slides\` ADD \`text\` text;`)
  await db.run(sql`ALTER TABLE \`web_stories\` ADD \`title\` text;`)
  await db.run(sql`ALTER TABLE \`_web_stories_v_version_slides\` ADD \`heading\` text;`)
  await db.run(sql`ALTER TABLE \`_web_stories_v_version_slides\` ADD \`text\` text;`)
  await db.run(sql`ALTER TABLE \`_web_stories_v\` ADD \`version_title\` text;`)
  await db.run(sql`ALTER TABLE \`live_blogs_updates\` ADD \`headline\` text;`)
  await db.run(sql`ALTER TABLE \`live_blogs_updates\` ADD \`body\` text;`)
  await db.run(sql`ALTER TABLE \`live_blogs\` ADD \`title\` text;`)
  await db.run(sql`ALTER TABLE \`live_blogs\` ADD \`summary\` text;`)
  await db.run(sql`ALTER TABLE \`_live_blogs_v_version_updates\` ADD \`headline\` text;`)
  await db.run(sql`ALTER TABLE \`_live_blogs_v_version_updates\` ADD \`body\` text;`)
  await db.run(sql`ALTER TABLE \`_live_blogs_v\` ADD \`version_title\` text;`)
  await db.run(sql`ALTER TABLE \`_live_blogs_v\` ADD \`version_summary\` text;`)
  await db.run(sql`ALTER TABLE \`categories\` ADD \`name\` text NOT NULL;`)
  await db.run(sql`ALTER TABLE \`categories\` ADD \`description\` text;`)
  await db.run(sql`ALTER TABLE \`categories\` ADD \`seo_meta_title\` text;`)
  await db.run(sql`ALTER TABLE \`categories\` ADD \`seo_meta_description\` text;`)
  await db.run(sql`ALTER TABLE \`pages\` ADD \`title\` text NOT NULL;`)
  await db.run(sql`ALTER TABLE \`pages\` ADD \`content\` text NOT NULL;`)
  await db.run(sql`ALTER TABLE \`pages\` ADD \`seo_meta_title\` text;`)
  await db.run(sql`ALTER TABLE \`pages\` ADD \`seo_meta_description\` text;`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`tagline\` text DEFAULT 'हर ख़बर पर नज़र';`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`home_seo_description\` text DEFAULT 'Tukoor Tukur पर पढ़ें देश-विदेश, खेल, हेल्थ, साइंस, क्राइम और वायरल ख़बरें — सबसे तेज़ अपडेट, रील्स और वेब स्टोरीज़।';`)
  await db.run(sql`DROP TABLE \`articles_highlights_locales\`;`)
  await db.run(sql`DROP TABLE \`articles_locales\`;`)
  await db.run(sql`DROP TABLE \`_articles_v_version_highlights_locales\`;`)
  await db.run(sql`DROP TABLE \`_articles_v_locales\`;`)
  await db.run(sql`DROP TABLE \`reels_locales\`;`)
  await db.run(sql`DROP TABLE \`_reels_v_locales\`;`)
  await db.run(sql`DROP TABLE \`web_stories_slides_locales\`;`)
  await db.run(sql`DROP TABLE \`web_stories_locales\`;`)
  await db.run(sql`DROP TABLE \`_web_stories_v_version_slides_locales\`;`)
  await db.run(sql`DROP TABLE \`_web_stories_v_locales\`;`)
  await db.run(sql`DROP TABLE \`live_blogs_updates_locales\`;`)
  await db.run(sql`DROP TABLE \`live_blogs_locales\`;`)
  await db.run(sql`DROP TABLE \`_live_blogs_v_version_updates_locales\`;`)
  await db.run(sql`DROP TABLE \`_live_blogs_v_locales\`;`)
  await db.run(sql`DROP TABLE \`categories_locales\`;`)
  await db.run(sql`DROP TABLE \`pages_locales\`;`)
  await db.run(sql`DROP TABLE \`grievances\`;`)
  await db.run(sql`DROP TABLE \`site_settings_locales\`;`)
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_payload_locked_documents_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`articles_id\` integer,
  	\`reels_id\` integer,
  	\`web_stories_id\` integer,
  	\`live_blogs_id\` integer,
  	\`categories_id\` integer,
  	\`tags_id\` integer,
  	\`media_id\` integer,
  	\`pages_id\` integer,
  	\`users_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_locked_documents\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`articles_id\`) REFERENCES \`articles\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`reels_id\`) REFERENCES \`reels\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`web_stories_id\`) REFERENCES \`web_stories\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`live_blogs_id\`) REFERENCES \`live_blogs\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`categories_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`tags_id\`) REFERENCES \`tags\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`media_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`pages_id\`) REFERENCES \`pages\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new_payload_locked_documents_rels\`("id", "order", "parent_id", "path", "articles_id", "reels_id", "web_stories_id", "live_blogs_id", "categories_id", "tags_id", "media_id", "pages_id", "users_id") SELECT "id", "order", "parent_id", "path", "articles_id", "reels_id", "web_stories_id", "live_blogs_id", "categories_id", "tags_id", "media_id", "pages_id", "users_id" FROM \`payload_locked_documents_rels\`;`)
  await db.run(sql`DROP TABLE \`payload_locked_documents_rels\`;`)
  await db.run(sql`ALTER TABLE \`__new_payload_locked_documents_rels\` RENAME TO \`payload_locked_documents_rels\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_order_idx\` ON \`payload_locked_documents_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_parent_idx\` ON \`payload_locked_documents_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_path_idx\` ON \`payload_locked_documents_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_articles_id_idx\` ON \`payload_locked_documents_rels\` (\`articles_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_reels_id_idx\` ON \`payload_locked_documents_rels\` (\`reels_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_web_stories_id_idx\` ON \`payload_locked_documents_rels\` (\`web_stories_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_live_blogs_id_idx\` ON \`payload_locked_documents_rels\` (\`live_blogs_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_categories_id_idx\` ON \`payload_locked_documents_rels\` (\`categories_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_tags_id_idx\` ON \`payload_locked_documents_rels\` (\`tags_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_media_id_idx\` ON \`payload_locked_documents_rels\` (\`media_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_pages_id_idx\` ON \`payload_locked_documents_rels\` (\`pages_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_users_id_idx\` ON \`payload_locked_documents_rels\` (\`users_id\`);`)
  await db.run(sql`DROP INDEX \`_articles_v_snapshot_idx\`;`)
  await db.run(sql`DROP INDEX \`_articles_v_published_locale_idx\`;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` DROP COLUMN \`version_is_sponsored\`;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` DROP COLUMN \`version_sponsor_name\`;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` DROP COLUMN \`version_sensitive_case\`;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` DROP COLUMN \`version_identity_hidden\`;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` DROP COLUMN \`version_corrected_at\`;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` DROP COLUMN \`snapshot\`;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` DROP COLUMN \`published_locale\`;`)
  await db.run(sql`DROP INDEX \`_reels_v_snapshot_idx\`;`)
  await db.run(sql`DROP INDEX \`_reels_v_published_locale_idx\`;`)
  await db.run(sql`ALTER TABLE \`_reels_v\` DROP COLUMN \`snapshot\`;`)
  await db.run(sql`ALTER TABLE \`_reels_v\` DROP COLUMN \`published_locale\`;`)
  await db.run(sql`DROP INDEX \`_web_stories_v_snapshot_idx\`;`)
  await db.run(sql`DROP INDEX \`_web_stories_v_published_locale_idx\`;`)
  await db.run(sql`ALTER TABLE \`_web_stories_v\` DROP COLUMN \`snapshot\`;`)
  await db.run(sql`ALTER TABLE \`_web_stories_v\` DROP COLUMN \`published_locale\`;`)
  await db.run(sql`DROP INDEX \`_live_blogs_v_snapshot_idx\`;`)
  await db.run(sql`DROP INDEX \`_live_blogs_v_published_locale_idx\`;`)
  await db.run(sql`ALTER TABLE \`_live_blogs_v\` DROP COLUMN \`snapshot\`;`)
  await db.run(sql`ALTER TABLE \`_live_blogs_v\` DROP COLUMN \`published_locale\`;`)
  await db.run(sql`DROP INDEX \`site_settings_ticker_items_locale_idx\`;`)
  await db.run(sql`ALTER TABLE \`site_settings_ticker_items\` DROP COLUMN \`_locale\`;`)
  await db.run(sql`ALTER TABLE \`articles\` DROP COLUMN \`is_sponsored\`;`)
  await db.run(sql`ALTER TABLE \`articles\` DROP COLUMN \`sponsor_name\`;`)
  await db.run(sql`ALTER TABLE \`articles\` DROP COLUMN \`sensitive_case\`;`)
  await db.run(sql`ALTER TABLE \`articles\` DROP COLUMN \`identity_hidden\`;`)
  await db.run(sql`ALTER TABLE \`articles\` DROP COLUMN \`corrected_at\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`publisher_name\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`editor_name\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`registered_address\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`grievance_name\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`grievance_designation\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`grievance_email\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`grievance_phone\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`grievance_address\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`notify_email\`;`)
}
