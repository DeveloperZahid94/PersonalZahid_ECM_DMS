-- High-level checkout payment-mode toggles managed by SuperAdmin. Drives which
-- options the customer sees on the checkout page:
--   * AllowCod          → Cash on Delivery option is visible
--   * AllowOnlinePayment → "Card / UPI / Net Banking" option is visible
-- Both default to true so existing installs keep their current behaviour.
ALTER TABLE BrandSettings
    ADD COLUMN IF NOT EXISTS AllowCod            BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS AllowOnlinePayment  BOOLEAN NOT NULL DEFAULT true;
