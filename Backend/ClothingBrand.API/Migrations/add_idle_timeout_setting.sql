-- Migration: Add idle session timeout to BrandSettings
-- Date: 2026-05-12
-- Description: Number of MINUTES of inactivity before an authenticated user is shown
--              a "still there?" prompt. After the prompt, the user has 60 seconds to
--              respond before being auto-logged-out. 0 disables the idle timeout.

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'brandsettings' AND column_name = 'idletimeoutminutes'
    ) THEN
        ALTER TABLE brandsettings ADD COLUMN idletimeoutminutes INTEGER NOT NULL DEFAULT 5;
        RAISE NOTICE 'Added idletimeoutminutes column to brandsettings table';
    ELSE
        RAISE NOTICE 'Column idletimeoutminutes already exists in brandsettings table';
    END IF;
END $$;

SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'brandsettings' AND column_name = 'idletimeoutminutes';
