/**
 * AI News Desk: sources, items, story cards, AI usage log, desk settings; Article "AI assisted"
 * and Media "AI generated" flags. Hand-checked: the generated version rebuilt
 * payload_locked_documents_rels (DROP + re-create) just to add foreign keys — replaced by
 * ADD COLUMN ... REFERENCES. Only CREATE TABLE / ADD COLUMN / CREATE INDEX here.
 */
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`news_stories_image_prompts\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`kind\` text,
  	\`prompt\` text,
  	\`alt\` text,
  	\`caption\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`news_stories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`news_stories_image_prompts_order_idx\` ON \`news_stories_image_prompts\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`news_stories_image_prompts_parent_id_idx\` ON \`news_stories_image_prompts\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`news_stories\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`title\` text NOT NULL,
  	\`status\` text DEFAULT 'new',
  	\`region\` text,
  	\`category_id\` integer,
  	\`score\` numeric,
  	\`source_ids\` text,
  	\`source_count\` numeric DEFAULT 0,
  	\`official_count\` numeric DEFAULT 0,
  	\`signal_count\` numeric DEFAULT 0,
  	\`first_seen_at\` text,
  	\`last_seen_at\` text,
  	\`is_breaking\` integer,
  	\`breaking_alerted_at\` text,
  	\`needs_verification\` integer,
  	\`sensitive\` integer,
  	\`sensitive_reasons\` text,
  	\`duplicate_of_id\` integer,
  	\`factcheck_hit\` text,
  	\`trend_hits\` text,
  	\`vec\` text,
  	\`official_image_url\` text,
  	\`official_image_credit\` text,
  	\`headline\` text,
  	\`excerpt\` text,
  	\`body\` text,
  	\`highlights\` text,
  	\`location\` text,
  	\`tags\` text,
  	\`seo_title\` text,
  	\`meta_description\` text,
  	\`focus_keyword\` text,
  	\`keywords\` text,
  	\`slug_en\` text,
  	\`social_whatsapp\` text,
  	\`social_x\` text,
  	\`unmatched\` text,
  	\`brief\` text,
  	\`model\` text,
  	\`drafted_at\` text,
  	\`cost_usd\` numeric,
  	\`image_id\` integer,
  	\`article_id\` integer,
  	\`assigned_to_id\` integer,
  	\`reviewed_by_id\` integer,
  	\`reviewed_at\` text,
  	\`reject_reason\` text,
  	\`reject_note\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`category_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`duplicate_of_id\`) REFERENCES \`articles\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`image_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`article_id\`) REFERENCES \`articles\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`assigned_to_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`reviewed_by_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`news_stories_status_idx\` ON \`news_stories\` (\`status\`);`)
  await db.run(sql`CREATE INDEX \`news_stories_region_idx\` ON \`news_stories\` (\`region\`);`)
  await db.run(sql`CREATE INDEX \`news_stories_category_idx\` ON \`news_stories\` (\`category_id\`);`)
  await db.run(sql`CREATE INDEX \`news_stories_score_idx\` ON \`news_stories\` (\`score\`);`)
  await db.run(sql`CREATE INDEX \`news_stories_last_seen_at_idx\` ON \`news_stories\` (\`last_seen_at\`);`)
  await db.run(sql`CREATE INDEX \`news_stories_duplicate_of_idx\` ON \`news_stories\` (\`duplicate_of_id\`);`)
  await db.run(sql`CREATE INDEX \`news_stories_image_idx\` ON \`news_stories\` (\`image_id\`);`)
  await db.run(sql`CREATE INDEX \`news_stories_article_idx\` ON \`news_stories\` (\`article_id\`);`)
  await db.run(sql`CREATE INDEX \`news_stories_assigned_to_idx\` ON \`news_stories\` (\`assigned_to_id\`);`)
  await db.run(sql`CREATE INDEX \`news_stories_reviewed_by_idx\` ON \`news_stories\` (\`reviewed_by_id\`);`)
  await db.run(sql`CREATE INDEX \`news_stories_updated_at_idx\` ON \`news_stories\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`news_stories_created_at_idx\` ON \`news_stories\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`news_sources\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`kind\` text DEFAULT 'govt' NOT NULL,
  	\`region\` text DEFAULT 'national' NOT NULL,
  	\`rights\` text DEFAULT 'open' NOT NULL,
  	\`url\` text NOT NULL,
  	\`feed_type\` text DEFAULT 'rss',
  	\`link_pattern\` text,
  	\`lang\` text DEFAULT 'hi',
  	\`skip_pattern\` text,
  	\`default_category_id\` integer,
  	\`credit_line\` text,
  	\`active\` integer DEFAULT true,
  	\`interval_min\` numeric DEFAULT 15,
  	\`auth_secret\` text,
  	\`monthly_limit\` numeric,
  	\`contract_ends\` text,
  	\`last_fetched_at\` text,
  	\`last_ok_at\` text,
  	\`last_error\` text,
  	\`fail_count\` numeric DEFAULT 0,
  	\`items_total\` numeric DEFAULT 0,
  	\`approved_count\` numeric DEFAULT 0,
  	\`rejected_count\` numeric DEFAULT 0,
  	\`discovered_from\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`default_category_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`news_sources_default_category_idx\` ON \`news_sources\` (\`default_category_id\`);`)
  await db.run(sql`CREATE INDEX \`news_sources_updated_at_idx\` ON \`news_sources\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`news_sources_created_at_idx\` ON \`news_sources\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`news_items\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`key\` text NOT NULL,
  	\`source_id\` integer,
  	\`story_id\` integer,
  	\`title\` text NOT NULL,
  	\`link\` text NOT NULL,
  	\`rights\` text,
  	\`summary\` text,
  	\`body\` text,
  	\`image_url\` text,
  	\`published_at\` text,
  	\`lang\` text,
  	\`vec\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`source_id\`) REFERENCES \`news_sources\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`story_id\`) REFERENCES \`news_stories\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`news_items_key_idx\` ON \`news_items\` (\`key\`);`)
  await db.run(sql`CREATE INDEX \`news_items_source_idx\` ON \`news_items\` (\`source_id\`);`)
  await db.run(sql`CREATE INDEX \`news_items_story_idx\` ON \`news_items\` (\`story_id\`);`)
  await db.run(sql`CREATE INDEX \`news_items_published_at_idx\` ON \`news_items\` (\`published_at\`);`)
  await db.run(sql`CREATE INDEX \`news_items_updated_at_idx\` ON \`news_items\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`news_items_created_at_idx\` ON \`news_items\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`ai_usage\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`task\` text,
  	\`provider\` text,
  	\`model\` text,
  	\`in_tokens\` numeric,
  	\`out_tokens\` numeric,
  	\`cost_usd\` numeric,
  	\`ok\` integer DEFAULT true,
  	\`error\` text,
  	\`story_id\` integer,
  	\`user_id\` integer,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`story_id\`) REFERENCES \`news_stories\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`ai_usage_task_idx\` ON \`ai_usage\` (\`task\`);`)
  await db.run(sql`CREATE INDEX \`ai_usage_story_idx\` ON \`ai_usage\` (\`story_id\`);`)
  await db.run(sql`CREATE INDEX \`ai_usage_user_idx\` ON \`ai_usage\` (\`user_id\`);`)
  await db.run(sql`CREATE INDEX \`ai_usage_updated_at_idx\` ON \`ai_usage\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`ai_usage_created_at_idx\` ON \`ai_usage\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`ai_desk_prices\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`model\` text NOT NULL,
  	\`in_per_m\` numeric NOT NULL,
  	\`out_per_m\` numeric NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`ai_desk\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`ai_desk_prices_order_idx\` ON \`ai_desk_prices\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`ai_desk_prices_parent_id_idx\` ON \`ai_desk_prices\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`ai_desk\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`enabled\` integer DEFAULT true,
  	\`auto_fetch\` integer DEFAULT true,
  	\`provider\` text DEFAULT 'gemini',
  	\`gemini_model\` text DEFAULT 'gemini-3.1-flash-lite',
  	\`gemini_strong_model\` text DEFAULT 'gemini-3-flash-preview',
  	\`openai_model\` text,
  	\`workers_model\` text DEFAULT '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  	\`fallback_to_workers\` integer DEFAULT true,
  	\`gateway_account_id\` text,
  	\`gateway_id\` text,
  	\`usd_inr\` numeric DEFAULT 88,
  	\`daily_draft_limit\` numeric DEFAULT 60,
  	\`monthly_budget_usd\` numeric DEFAULT 15,
  	\`auto_draft_top\` numeric DEFAULT 0,
  	\`word_target\` numeric DEFAULT 300,
  	\`digest_enabled\` integer DEFAULT true,
  	\`digest_hour\` numeric DEFAULT 7,
  	\`digest_emails\` text,
  	\`last_digest_date\` text,
  	\`cluster_cosine\` numeric DEFAULT 0.8,
  	\`cluster_words\` numeric DEFAULT 0.45,
  	\`updated_at\` text,
  	\`created_at\` text
  );
  `)
  await db.run(sql`ALTER TABLE \`articles\` ADD \`ai_assisted\` integer DEFAULT false;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` ADD \`version_ai_assisted\` integer DEFAULT false;`)
  await db.run(sql`ALTER TABLE \`media\` ADD \`ai_generated\` integer DEFAULT false;`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`news_stories_id\` integer REFERENCES \`news_stories\`(\`id\`) ON UPDATE no action ON DELETE cascade;`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`news_sources_id\` integer REFERENCES \`news_sources\`(\`id\`) ON UPDATE no action ON DELETE cascade;`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`news_items_id\` integer REFERENCES \`news_items\`(\`id\`) ON UPDATE no action ON DELETE cascade;`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`ai_usage_id\` integer REFERENCES \`ai_usage\`(\`id\`) ON UPDATE no action ON DELETE cascade;`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_news_stories_id_idx\` ON \`payload_locked_documents_rels\` (\`news_stories_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_news_sources_id_idx\` ON \`payload_locked_documents_rels\` (\`news_sources_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_news_items_id_idx\` ON \`payload_locked_documents_rels\` (\`news_items_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_ai_usage_id_idx\` ON \`payload_locked_documents_rels\` (\`ai_usage_id\`);`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE IF EXISTS \`news_stories_image_prompts\`;`)
  await db.run(sql`DROP TABLE IF EXISTS \`ai_desk_prices\`;`)
  await db.run(sql`DROP TABLE IF EXISTS \`ai_desk\`;`)
}
