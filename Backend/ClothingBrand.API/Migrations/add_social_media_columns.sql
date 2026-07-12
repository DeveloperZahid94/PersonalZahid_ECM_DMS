-- Migration: Add social media URL columns to BrandSettings table
-- Date: 2026-05-11
-- Description: Adds Facebook, Instagram, YouTube, Twitter/X, LinkedIn, Pinterest URL
--              columns so social links shown on the storefront can be admin-controlled.

DO $$
DECLARE
    col TEXT;
    cols TEXT[] := ARRAY[
        'facebookurl',
        'instagramurl',
        'youtubeurl',
        'twitterurl',
        'linkedinurl',
        'pinteresturl'
    ];
BEGIN
    FOREACH col IN ARRAY cols LOOP
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_name = 'brandsettings' AND column_name = col
        ) THEN
            EXECUTE format('ALTER TABLE brandsettings ADD COLUMN %I VARCHAR(500)', col);
            RAISE NOTICE 'Added % column to brandsettings table', col;
        ELSE
            RAISE NOTICE 'Column % already exists in brandsettings table', col;
        END IF;
    END LOOP;
END $$;

-- Verify the columns were added
SELECT column_name, data_type, character_maximum_length
FROM information_schema.columns
WHERE table_name = 'brandsettings'
AND column_name IN ('facebookurl', 'instagramurl', 'youtubeurl', 'twitterurl', 'linkedinurl', 'pinteresturl')
ORDER BY column_name;
