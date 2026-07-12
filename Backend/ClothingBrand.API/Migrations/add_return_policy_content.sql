-- Migration: Add return policy content to BrandSettings
-- Date: 2026-05-12
-- Description: Long-form text shown on the customer Return Policy page. Editable
--              from Admin → Settings → Policies tab.

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'brandsettings' AND column_name = 'returnpolicycontent'
    ) THEN
        ALTER TABLE brandsettings ADD COLUMN returnpolicycontent TEXT;
        RAISE NOTICE 'Added returnpolicycontent column to brandsettings table';
    ELSE
        RAISE NOTICE 'Column returnpolicycontent already exists in brandsettings table';
    END IF;
END $$;

SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'brandsettings' AND column_name = 'returnpolicycontent';
