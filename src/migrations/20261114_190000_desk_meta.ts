/**
 * AI Desk: news_stories got too wide for Cloudflare D1 (max 100 values per query; Payload writes
 * each column twice in an update). 19 small draft fields now live in one JSON column "meta".
 * Old columns stay in the table (unused) — nothing is dropped. Existing values are copied over.
 */
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  try {
    await db.run(sql`ALTER TABLE \`news_stories\` ADD \`meta\` text;`)
  } catch (err: any) {
    if (!/duplicate column/i.test(`${err?.message || ''} ${err?.cause?.message || ''}`)) throw err
  }
  await db.run(sql`UPDATE news_stories SET meta = json_object(
    'highlights', highlights, 'location', location, 'tags', tags, 'seoTitle', seo_title,
    'metaDescription', meta_description, 'focusKeyword', focus_keyword, 'keywords', keywords,
    'slugEn', slug_en, 'socialWhatsapp', social_whatsapp, 'socialX', social_x, 'unmatched', unmatched,
    'brief', brief, 'model', model, 'draftedAt', drafted_at, 'costUsd', cost_usd,
    'breakingAlertedAt', breaking_alerted_at, 'factcheckHit', factcheck_hit,
    'officialImageCredit', official_image_credit, 'rejectNote', reject_note
  ) WHERE meta IS NULL`)
}

export async function down(_: MigrateDownArgs): Promise<void> {}
