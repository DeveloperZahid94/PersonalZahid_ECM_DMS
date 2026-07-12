-- Per-product promo codes added by Admin from the product edit page. Customers
-- enter a single code at checkout; the backend looks up the row, verifies
-- active/in-date, and applies the discount to the matching product's line.
--
-- One code per checkout, applies only to matching products. See
-- PromoCodeRepo.ApplyCodeAsync for the matching/computation logic.

CREATE TABLE IF NOT EXISTS ProductPromoCodes (
    Id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    -- Code customers type at checkout. Compared case-insensitively but stored
    -- as the operator entered it for display in the admin UI.
    Code            VARCHAR(64)  NOT NULL,
    ProductId       UUID         NOT NULL REFERENCES Products(Id) ON DELETE CASCADE,
    DiscountType    VARCHAR(16)  NOT NULL CHECK (DiscountType IN ('percent', 'amount')),
    DiscountValue   NUMERIC(10,2) NOT NULL CHECK (DiscountValue > 0),
    IsActive        BOOLEAN      NOT NULL DEFAULT true,
    -- Optional validity window; NULL on either side means "no bound".
    StartDate       TIMESTAMP    NULL,
    EndDate         TIMESTAMP    NULL,
    CreatedAt       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Codes are globally unique (case-insensitive). One customer enters one code
-- at checkout — collisions would break the lookup.
CREATE UNIQUE INDEX IF NOT EXISTS UX_ProductPromoCodes_Code
    ON ProductPromoCodes (LOWER(Code));

CREATE INDEX IF NOT EXISTS IX_ProductPromoCodes_Product
    ON ProductPromoCodes (ProductId);

-- High-level feature flag: when off, the promo-code input is hidden at
-- checkout and the apply endpoint refuses requests. Surfaced via /brand/theme.
ALTER TABLE BrandSettings
    ADD COLUMN IF NOT EXISTS EnablePromoCodes BOOLEAN NOT NULL DEFAULT false;

-- Persist the applied promo + discount on the order row so the customer/admin
-- can see what was applied after the fact. SubTotal continues to be the
-- post-discount value (so TotalAmount math stays consistent); DiscountAmount
-- is the savings figure shown separately on the order detail page.
ALTER TABLE Orders
    ADD COLUMN IF NOT EXISTS PromoCode      VARCHAR(64) NULL,
    ADD COLUMN IF NOT EXISTS DiscountAmount NUMERIC(10,2) NOT NULL DEFAULT 0;
