-- ====================================================================
-- Migration: Add EnableLiveChat flag to BrandSettings
-- Date: 2026-06-18
-- ====================================================================
-- Why: The live support chat widget should only appear on the customer
--      storefront when the SuperAdmin turns it on. This adds the store-wide
--      toggle (off by default). Surfaced publicly via /api/brand/theme.
--      Idempotent — safe to re-run.
-- ====================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'brandsettings' AND column_name = 'enablelivechat') THEN
        ALTER TABLE BrandSettings ADD COLUMN EnableLiveChat BOOLEAN NOT NULL DEFAULT false;
        RAISE NOTICE '[OK] Added column: BrandSettings.EnableLiveChat';
    END IF;
END $$;
