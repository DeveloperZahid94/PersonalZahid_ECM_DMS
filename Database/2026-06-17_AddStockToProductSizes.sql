-- ====================================================================
-- Migration: Add per-size Stock to ProductSizes
-- Date: 2026-06-17
-- ====================================================================
-- Why: Stock was tracked only as a single flat quantity on Products. This
--      adds a per-size quantity (e.g. 2 Small, 4 Large) so admins can set
--      stock per size and customers can see which sizes are in/out of stock.
--      Stock is decremented per size at checkout. Idempotent — safe to re-run.
-- ====================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'productsizes' AND column_name = 'stock') THEN
        ALTER TABLE ProductSizes ADD COLUMN Stock INT NOT NULL DEFAULT 0;
        RAISE NOTICE '[OK] Added column: ProductSizes.Stock';
    END IF;
END $$;
