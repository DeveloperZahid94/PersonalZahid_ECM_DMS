-- Migration: Add chat retention configuration to BrandSettings
-- Date: 2026-05-12
-- Description: ChatRetentionHours controls automatic purging of inactive chat
--              conversations. 0 disables auto-purge; default 24 hours.

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'brandsettings' AND column_name = 'chatretentionhours'
    ) THEN
        ALTER TABLE brandsettings ADD COLUMN chatretentionhours INTEGER NOT NULL DEFAULT 24;
        RAISE NOTICE 'Added chatretentionhours column to brandsettings table';
    ELSE
        RAISE NOTICE 'Column chatretentionhours already exists in brandsettings table';
    END IF;
END $$;

-- Verify
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'brandsettings' AND column_name = 'chatretentionhours';
