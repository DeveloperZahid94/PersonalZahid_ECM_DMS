-- Migration: Add business registration columns to BrandSettings table
-- Date: 2026-05-11
-- Description: Adds BusinessRegistrationNumber (CIN) and WhatsappNumber columns
--              to support business identity / compliance display across the app.

-- Add BusinessRegistrationNumber column (CIN / company registration number)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'brandsettings' AND column_name = 'businessregistrationnumber'
    ) THEN
        ALTER TABLE brandsettings ADD COLUMN businessregistrationnumber VARCHAR(50);
        RAISE NOTICE 'Added businessregistrationnumber column to brandsettings table';
    ELSE
        RAISE NOTICE 'Column businessregistrationnumber already exists in brandsettings table';
    END IF;
END $$;

-- Add WhatsappNumber column (separate from SupportPhone — used for chat / messaging)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'brandsettings' AND column_name = 'whatsappnumber'
    ) THEN
        ALTER TABLE brandsettings ADD COLUMN whatsappnumber VARCHAR(20);
        RAISE NOTICE 'Added whatsappnumber column to brandsettings table';
    ELSE
        RAISE NOTICE 'Column whatsappnumber already exists in brandsettings table';
    END IF;
END $$;

-- Verify the columns were added
SELECT column_name, data_type, character_maximum_length
FROM information_schema.columns
WHERE table_name = 'brandsettings'
AND column_name IN ('businessregistrationnumber', 'whatsappnumber');
