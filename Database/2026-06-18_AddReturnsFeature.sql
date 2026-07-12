-- ====================================================================
-- Migration: Product Return Requests feature
-- Date: 2026-06-18
-- ====================================================================
-- Why: Customers need an in-app way to request returns for delivered
--      orders (per-item, with quantities), tracked and controlled by an
--      admin. Returns are only allowed when the order is Delivered and
--      within a configurable window (ReturnWindowDays, default 7) counted
--      from the delivery date. The whole feature is gated by EnableReturns.
--
--      Adds:
--        * BrandSettings.EnableReturns      - master on/off, surfaced via /api/brand/theme
--        * BrandSettings.ReturnWindowDays   - days after delivery a return is allowed
--        * ReturnRequests                   - one row per return request
--        * ReturnRequestItems               - the order items (+ qty) being returned
--
--      Refunds are status-tracked only (admin marks Refunded); no payment
--      gateway call is made here.
--
--      Idempotent - safe to re-run.
-- ====================================================================

-- 1. BrandSettings flags ------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'brandsettings' AND column_name = 'enablereturns') THEN
        ALTER TABLE BrandSettings ADD COLUMN EnableReturns BOOLEAN NOT NULL DEFAULT false;
        RAISE NOTICE '[OK] Added column: BrandSettings.EnableReturns';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'brandsettings' AND column_name = 'returnwindowdays') THEN
        ALTER TABLE BrandSettings ADD COLUMN ReturnWindowDays INT NOT NULL DEFAULT 7;
        RAISE NOTICE '[OK] Added column: BrandSettings.ReturnWindowDays';
    END IF;
END $$;

-- 2. ReturnRequests table ----------------------------------------------
CREATE TABLE IF NOT EXISTS ReturnRequests (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ReturnNumber VARCHAR(50) UNIQUE NOT NULL,
    OrderId UUID NOT NULL,
    CustomerId UUID NOT NULL,
    -- Requested, Approved, Rejected, Refunded, Cancelled
    Status VARCHAR(20) NOT NULL DEFAULT 'Requested',
    Reason TEXT,                                  -- customer-supplied overall reason
    AdminNotes TEXT,                              -- admin note on approve/reject/refund
    RefundAmount DECIMAL(10, 2) NOT NULL DEFAULT 0 CHECK (RefundAmount >= 0),
    ProcessedBy UUID,                             -- admin who actioned it
    ProcessedAt TIMESTAMP,
    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (OrderId) REFERENCES Orders(Id) ON DELETE CASCADE,
    FOREIGN KEY (CustomerId) REFERENCES Users(Id) ON DELETE RESTRICT,
    FOREIGN KEY (ProcessedBy) REFERENCES Users(Id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_return_requests_order ON ReturnRequests(OrderId);
CREATE INDEX IF NOT EXISTS idx_return_requests_customer ON ReturnRequests(CustomerId);
CREATE INDEX IF NOT EXISTS idx_return_requests_status ON ReturnRequests(Status);
CREATE INDEX IF NOT EXISTS idx_return_requests_created_at ON ReturnRequests(CreatedAt DESC);

-- 3. ReturnRequestItems table ------------------------------------------
CREATE TABLE IF NOT EXISTS ReturnRequestItems (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ReturnRequestId UUID NOT NULL,
    OrderItemId UUID NOT NULL,
    ProductId UUID NOT NULL,
    ProductName VARCHAR(300) NOT NULL,            -- snapshot
    Quantity INT NOT NULL CHECK (Quantity > 0),
    UnitPrice DECIMAL(10, 2) NOT NULL CHECK (UnitPrice >= 0),
    Reason TEXT,                                  -- optional per-item reason
    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ReturnRequestId) REFERENCES ReturnRequests(Id) ON DELETE CASCADE,
    FOREIGN KEY (OrderItemId) REFERENCES OrderItems(Id) ON DELETE CASCADE,
    FOREIGN KEY (ProductId) REFERENCES Products(Id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_return_request_items_request ON ReturnRequestItems(ReturnRequestId);
CREATE INDEX IF NOT EXISTS idx_return_request_items_order_item ON ReturnRequestItems(OrderItemId);

-- 4. Keep UpdatedAt fresh ----------------------------------------------
-- The shared trigger fn is normally created by 01_CreateTables.sql, but on a
-- DB where that base script never ran (e.g. prod was built incrementally) it
-- may be missing. Create it here so this migration is self-contained.
-- CREATE OR REPLACE is idempotent and harmless if it already exists.
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.UpdatedAt = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_return_requests_updated_at ON ReturnRequests;
CREATE TRIGGER update_return_requests_updated_at BEFORE UPDATE ON ReturnRequests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DO $$
BEGIN
    RAISE NOTICE '[DONE] Returns feature migration applied.';
END $$;
