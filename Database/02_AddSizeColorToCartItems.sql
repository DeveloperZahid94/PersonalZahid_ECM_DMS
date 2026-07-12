-- ====================================================================
-- Migration: Add Size and Color columns to CartItems table
-- Date: 2026-01-26
-- Description: Add Size and Color columns to support direct variant selection in cart
-- ====================================================================

-- Add Size column
ALTER TABLE CartItems
ADD COLUMN Size VARCHAR(20);

-- Add Color column
ALTER TABLE CartItems
ADD COLUMN Color VARCHAR(50);

-- Add index for better query performance
CREATE INDEX idx_cart_items_size_color ON CartItems(Size, Color);

-- Verification
DO $$
BEGIN
    RAISE NOTICE 'Migration completed: Size and Color columns added to CartItems table';
END $$;
