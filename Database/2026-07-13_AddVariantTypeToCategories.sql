-- ====================================================================
-- Migration: Add VariantType to Categories
-- Date: 2026-07-13
-- ====================================================================
-- Why: Make the store generic. A category declares what kind of products
--      it holds, and the admin product form renders the matching fields:
--        'simple'  -> plain base price + stock, no variants
--        'weight'  -> price per kg -> auto pack prices (250g/500g/1kg)
--        'apparel' -> colors + sizes (S/M/L) + size chart
--      New column defaults to 'simple'; existing categories are set to
--      'weight' on first apply because this deployment is a dry-fruit store.
--      Idempotent — the one-time backfill only runs when the column is added.
-- ====================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'categories' AND column_name = 'varianttype') THEN
        ALTER TABLE Categories ADD COLUMN VariantType VARCHAR(20) NOT NULL DEFAULT 'simple';
        -- Dry-fruit store: existing categories sell by weight.
        UPDATE Categories SET VariantType = 'weight';
        RAISE NOTICE '[OK] Added column Categories.VariantType and backfilled existing rows to weight';
    END IF;
END $$;
