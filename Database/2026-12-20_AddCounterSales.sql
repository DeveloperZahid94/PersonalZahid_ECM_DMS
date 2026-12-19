-- ====================================================================
-- Migration: Counter sales (billing for customers who visit the store)
-- Date: 2026-12-20
-- ====================================================================
-- Why: An admin can bill a walk-in customer from the admin panel. The sale
--      is saved as an order like any other (same prices, GST and stock), and
--      Orders.Source tells it apart from orders placed on the website.
--      Counter Sale is a menu: the Super Admin chooses which admins may use it
--      under Menu Access, as with any other menu.
--      Only adds things. Idempotent: safe to re-run.
-- ====================================================================

-- Where the order came from: 'Online' (the website) or 'Store' (billed at the counter).
ALTER TABLE Orders ADD COLUMN IF NOT EXISTS Source VARCHAR(10) NOT NULL DEFAULT 'Online';
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_source_check') THEN
        ALTER TABLE Orders ADD CONSTRAINT orders_source_check CHECK (Source IN ('Online', 'Store'));
    END IF;
END $$;
-- The admin who billed it, the cash handed over (for the change on the bill), and a key that
-- makes a double click on "Complete sale" save one bill.
ALTER TABLE Orders ADD COLUMN IF NOT EXISTS SoldBy UUID;
ALTER TABLE Orders ADD COLUMN IF NOT EXISTS AmountReceived NUMERIC(10,2);
ALTER TABLE Orders ADD COLUMN IF NOT EXISTS SaleKey UUID;
CREATE UNIQUE INDEX IF NOT EXISTS ux_orders_salekey ON Orders (SaleKey) WHERE SaleKey IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_orders_source ON Orders (Source);


-- Admins who can see Orders get Counter Sale too. The Super Admin can change it under Menu Access.
INSERT INTO MenuAccess (UserId, MenuKey, HasAccess)
SELECT UserId, 'counter-sale', TRUE
FROM MenuAccess
WHERE MenuKey = 'orders' AND HasAccess = TRUE
ON CONFLICT (UserId, MenuKey) DO NOTHING;
