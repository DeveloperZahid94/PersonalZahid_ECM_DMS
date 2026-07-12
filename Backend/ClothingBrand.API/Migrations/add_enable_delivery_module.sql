-- Add EnableDeliveryModule column to BrandSettings table
-- This setting controls whether the delivery management module is available
-- Default is FALSE for small businesses who handle delivery themselves

ALTER TABLE BrandSettings
ADD COLUMN IF NOT EXISTS EnableDeliveryModule BOOLEAN NOT NULL DEFAULT false;

-- Update existing record to keep delivery disabled by default
-- Change to 'true' if you want to enable the delivery module
UPDATE BrandSettings SET EnableDeliveryModule = false WHERE EnableDeliveryModule IS NULL;
