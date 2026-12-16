-- ====================================================================
-- Migration: Add per-pack Price to ProductSizes
-- Date: 2026-07-13
-- ====================================================================
-- Why: Dry-fruit products are sold in weight packs (250g, 500g, 1kg) that
--      must each carry their own price. Previously a product had a single
--      Products.Price shared by every pack. The admin now enters a price
--      per kg and each pack's price is derived (perKg x pack weight) and
--      stored here. Cart/checkout read this per-pack price by Size.
--      Idempotent — safe to re-run.
-- ====================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'productsizes' AND column_name = 'price') THEN
        ALTER TABLE ProductSizes ADD COLUMN Price NUMERIC(10,2) NOT NULL DEFAULT 0;
        RAISE NOTICE '[OK] Added column: ProductSizes.Price';
    END IF;
END $$;
