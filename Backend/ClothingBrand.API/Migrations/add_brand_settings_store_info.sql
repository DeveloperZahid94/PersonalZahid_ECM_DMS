-- Migration: Add store information columns to BrandSettings table
-- Date: 2026-02-05
-- Description: Adds StoreAddress, AboutContent, and ContactContent columns for admin settings

-- Add StoreAddress column
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'brandsettings' AND column_name = 'storeaddress'
    ) THEN
        ALTER TABLE brandsettings ADD COLUMN storeaddress TEXT;
        RAISE NOTICE 'Added storeaddress column to brandsettings table';
    ELSE
        RAISE NOTICE 'Column storeaddress already exists in brandsettings table';
    END IF;
END $$;

-- Add AboutContent column
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'brandsettings' AND column_name = 'aboutcontent'
    ) THEN
        ALTER TABLE brandsettings ADD COLUMN aboutcontent TEXT;
        RAISE NOTICE 'Added aboutcontent column to brandsettings table';
    ELSE
        RAISE NOTICE 'Column aboutcontent already exists in brandsettings table';
    END IF;
END $$;

-- Add ContactContent column
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'brandsettings' AND column_name = 'contactcontent'
    ) THEN
        ALTER TABLE brandsettings ADD COLUMN contactcontent TEXT;
        RAISE NOTICE 'Added contactcontent column to brandsettings table';
    ELSE
        RAISE NOTICE 'Column contactcontent already exists in brandsettings table';
    END IF;
END $$;

-- Verify the columns were added
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'brandsettings'
AND column_name IN ('storeaddress', 'aboutcontent', 'contactcontent');
