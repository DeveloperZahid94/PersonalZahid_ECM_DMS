-- Migration: Catch-up — add every BrandSettings column referenced by current code.
-- Date: 2026-05-12
-- Description: Idempotent script that adds any column the admin-settings SELECT
--              now depends on but the running database might be missing. Safe to
--              run on a fresh DB or one that already has some columns.
--
-- Run this ONCE after pulling the latest backend code; it consolidates the
-- individual migrations:
--   add_business_registration_columns.sql
--   add_social_media_columns.sql
--   add_chat_retention_setting.sql
--   add_idle_timeout_setting.sql
--   add_return_policy_content.sql

DO $$
DECLARE
    col_spec RECORD;
BEGIN
    FOR col_spec IN
        SELECT * FROM (VALUES
            -- (column_name, ddl)
            ('businessregistrationnumber', 'VARCHAR(50)'),
            ('whatsappnumber',             'VARCHAR(20)'),
            ('facebookurl',                'VARCHAR(500)'),
            ('instagramurl',               'VARCHAR(500)'),
            ('youtubeurl',                 'VARCHAR(500)'),
            ('twitterurl',                 'VARCHAR(500)'),
            ('linkedinurl',                'VARCHAR(500)'),
            ('pinteresturl',               'VARCHAR(500)'),
            ('chatretentionhours',         'INTEGER NOT NULL DEFAULT 24'),
            ('idletimeoutminutes',         'INTEGER NOT NULL DEFAULT 5'),
            ('returnpolicycontent',        'TEXT')
        ) AS t(column_name, ddl)
    LOOP
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_name = 'brandsettings' AND column_name = col_spec.column_name
        ) THEN
            EXECUTE format(
                'ALTER TABLE brandsettings ADD COLUMN %I %s',
                col_spec.column_name, col_spec.ddl
            );
            RAISE NOTICE 'Added column: brandsettings.%', col_spec.column_name;
        ELSE
            RAISE NOTICE 'Column already exists, skipped: brandsettings.%', col_spec.column_name;
        END IF;
    END LOOP;
END $$;

-- Verify
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'brandsettings'
  AND column_name IN (
    'businessregistrationnumber', 'whatsappnumber',
    'facebookurl', 'instagramurl', 'youtubeurl', 'twitterurl', 'linkedinurl', 'pinteresturl',
    'chatretentionhours', 'idletimeoutminutes', 'returnpolicycontent'
  )
ORDER BY column_name;
