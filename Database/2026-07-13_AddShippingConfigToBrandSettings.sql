-- ====================================================================
-- Migration: Add global shipping configuration to BrandSettings
-- Date: 2026-07-13
-- ====================================================================
-- Why: Shipping was hardcoded in two disagreeing places — the storefront
--      checkout charged a flat rate with a free-shipping threshold, while
--      the backend order-creation path always billed a fixed 10.00. This
--      makes shipping a global, admin-editable setting on the brandsettings
--      row consumed by BOTH the checkout preview and order creation.
--
--      ShippingCharge          = flat shipping fee applied per order.
--      FreeShippingThreshold   = order subtotal at/above which shipping is
--                                FREE. 0 disables free shipping (always bill
--                                ShippingCharge).
--      Idempotent — safe to re-run.
-- ====================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'brandsettings' AND column_name = 'shippingcharge') THEN
        ALTER TABLE BrandSettings ADD COLUMN ShippingCharge NUMERIC(10,2) NOT NULL DEFAULT 50;
        RAISE NOTICE '[OK] Added column: BrandSettings.ShippingCharge';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'brandsettings' AND column_name = 'freeshippingthreshold') THEN
        ALTER TABLE BrandSettings ADD COLUMN FreeShippingThreshold NUMERIC(10,2) NOT NULL DEFAULT 500;
        RAISE NOTICE '[OK] Added column: BrandSettings.FreeShippingThreshold';
    END IF;
END $$;
