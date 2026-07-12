-- ====================================================================
-- Migration: Add Size/Color snapshot columns to OrderItems
-- Date: 2026-06-17
-- ====================================================================
-- Why: The chosen size/color was captured in the cart (CartItems.Size/Color)
--      but dropped when the order line was created, because OrderItems had no
--      Size/Color columns (only an unused ProductVariantId). This snapshots the
--      selected size/color directly on the order line so the admin order detail
--      can display them. Idempotent — safe to re-run.
-- ====================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orderitems' AND column_name = 'size') THEN
        ALTER TABLE OrderItems ADD COLUMN Size VARCHAR(20);
        RAISE NOTICE '[OK] Added column: OrderItems.Size';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orderitems' AND column_name = 'color') THEN
        ALTER TABLE OrderItems ADD COLUMN Color VARCHAR(50);
        RAISE NOTICE '[OK] Added column: OrderItems.Color';
    END IF;
END $$;
