-- ====================================================================
-- Migration: Cost prices and profit
-- Date: 2026-12-20
-- ====================================================================
-- Why: The shop knew what it sold things for, but not what they cost it,
--      so profit could not be worked out.
--
--   ProductCosts         what one unit costs the shop: per pack (250g, 1kg…)
--                        or, for a product without packs, Pack = ''.
--                        Kept apart from Products and ProductSizes, which the
--                        public shop reads, so buying prices never reach it.
--   OrderItems.UnitCost  the cost when it was sold, copied in as each order
--                        line is saved. Changing a cost later does not
--                        rewrite the profit of earlier sales. NULL = unknown.
--   ExpenseCategories.IsStockPurchase
--                        expenses in these categories are stock bought for
--                        sale. With cost prices, profit takes the cost of
--                        what was sold instead, so they are not counted twice.
--
-- Only adds things. Idempotent: safe to re-run.
-- ====================================================================

CREATE TABLE IF NOT EXISTS ProductCosts (
    ProductId UUID          NOT NULL REFERENCES Products (Id) ON DELETE CASCADE,
    Pack      VARCHAR(50)   NOT NULL DEFAULT '',
    UnitCost  NUMERIC(10,2) NOT NULL CHECK (UnitCost >= 0),
    UpdatedBy UUID,
    UpdatedAt TIMESTAMP     NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
    PRIMARY KEY (ProductId, Pack)
);

ALTER TABLE OrderItems ADD COLUMN IF NOT EXISTS UnitCost NUMERIC(10,2);

-- Every order line takes the cost of its product or pack at the moment it is sold,
-- whichever part of the app saves it (checkout, counter sale…).
CREATE OR REPLACE FUNCTION orderitem_cost() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.UnitCost IS NULL THEN
        SELECT c.UnitCost INTO NEW.UnitCost FROM ProductCosts c
         WHERE c.ProductId = NEW.ProductId AND c.Pack = COALESCE(btrim(NEW.Size), '');
    END IF;
    RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS orderitems_cost ON OrderItems;
CREATE TRIGGER orderitems_cost BEFORE INSERT ON OrderItems
    FOR EACH ROW EXECUTE FUNCTION orderitem_cost();

-- Stock bought for sale. Categories named like it start as such; the admin can change it.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'expensecategories' AND column_name = 'isstockpurchase') THEN
        ALTER TABLE ExpenseCategories ADD COLUMN IsStockPurchase BOOLEAN NOT NULL DEFAULT FALSE;
        UPDATE ExpenseCategories SET IsStockPurchase = TRUE
         WHERE Name ~* '(stock|purchase|inventory|raw material|goods for sale)';
    END IF;
END $$;

CREATE OR REPLACE FUNCTION expensecategory_stock() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.Name ~* '(stock|purchase|inventory|raw material|goods for sale)' THEN
        NEW.IsStockPurchase := TRUE;
    END IF;
    RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS expensecategories_stock ON ExpenseCategories;
CREATE TRIGGER expensecategories_stock BEFORE INSERT ON ExpenseCategories
    FOR EACH ROW EXECUTE FUNCTION expensecategory_stock();
