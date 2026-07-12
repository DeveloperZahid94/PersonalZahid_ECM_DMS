-- Migration: Create stock_notifications table
-- Date: 2026-05-12
-- Description: Stores "Notify Me When Available" requests submitted from the
--              product detail page when a product is out of stock. Admin sees
--              the grouped list at /stock-notifications and manually triggers
--              the email broadcast when stock is replenished.

CREATE TABLE IF NOT EXISTS stocknotifications (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    productid   UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    email       VARCHAR(255) NOT NULL,
    userid      UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    createdat   TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    notifiedat  TIMESTAMPTZ NULL
);

-- Prevent the same email from registering twice for the same product while a
-- request is still pending. Once notified, a new pending row may be created
-- if the product goes out of stock again.
CREATE UNIQUE INDEX IF NOT EXISTS ux_stocknotif_pending_product_email
    ON stocknotifications (productid, lower(email))
    WHERE notifiedat IS NULL;

CREATE INDEX IF NOT EXISTS ix_stocknotif_productid   ON stocknotifications (productid);
CREATE INDEX IF NOT EXISTS ix_stocknotif_pending     ON stocknotifications (productid) WHERE notifiedat IS NULL;
CREATE INDEX IF NOT EXISTS ix_stocknotif_createdat   ON stocknotifications (createdat DESC);

SELECT 'stocknotifications' AS table_name, COUNT(*) AS column_count
FROM information_schema.columns WHERE table_name = 'stocknotifications';
