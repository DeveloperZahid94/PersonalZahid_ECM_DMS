-- Migration: GST tax support
-- Date: 2026-05-04
-- Description:
--   1. Create TaxClasses table (named GST rate buckets: 0%, 5%, 12%, 18%, 28%)
--   2. Add TaxClassId + HsnCode to Products
--   3. Add per-line GST snapshot columns to OrderItems (taxable amount, rate,
--      CGST/SGST/IGST split, total tax) so historical orders stay correct
--      even if a tax class rate is later edited
--   4. Add MerchantState + Gstin to BrandSettings (needed to decide
--      intra-state CGST+SGST split vs inter-state IGST at checkout)
--   5. Seed standard GST slabs

-- ====================================================================
-- 1. TaxClasses table
-- ====================================================================
CREATE TABLE IF NOT EXISTS TaxClasses (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    Name VARCHAR(100) NOT NULL UNIQUE,
    RatePercent DECIMAL(5, 2) NOT NULL CHECK (RatePercent >= 0 AND RatePercent <= 100),
    Description VARCHAR(500),
    IsActive BOOLEAN DEFAULT TRUE,
    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_taxclasses_active ON TaxClasses(IsActive);

-- ====================================================================
-- 2. Products: add TaxClassId + HsnCode
-- ====================================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'products' AND column_name = 'taxclassid'
    ) THEN
        ALTER TABLE Products ADD COLUMN TaxClassId UUID NULL REFERENCES TaxClasses(Id) ON DELETE SET NULL;
        CREATE INDEX idx_products_taxclass ON Products(TaxClassId);
        RAISE NOTICE 'Added TaxClassId to products';
    ELSE
        RAISE NOTICE 'TaxClassId already exists on products';
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'products' AND column_name = 'hsncode'
    ) THEN
        ALTER TABLE Products ADD COLUMN HsnCode VARCHAR(20) NULL;
        RAISE NOTICE 'Added HsnCode to products';
    ELSE
        RAISE NOTICE 'HsnCode already exists on products';
    END IF;
END $$;

-- Per-product toggle: if FALSE, skip tax calc entirely even if a class is assigned
-- (lets admin pause tax on a SKU without losing the class assignment)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'products' AND column_name = 'istaxable'
    ) THEN
        ALTER TABLE Products ADD COLUMN IsTaxable BOOLEAN NOT NULL DEFAULT TRUE;
        RAISE NOTICE 'Added IsTaxable to products';
    ELSE
        RAISE NOTICE 'IsTaxable already exists on products';
    END IF;
END $$;

-- ====================================================================
-- 3. OrderItems: GST breakdown snapshot
-- ====================================================================
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orderitems' AND column_name = 'taxableamount') THEN
        ALTER TABLE OrderItems ADD COLUMN TaxableAmount DECIMAL(10, 2) NOT NULL DEFAULT 0;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orderitems' AND column_name = 'taxrate') THEN
        ALTER TABLE OrderItems ADD COLUMN TaxRate DECIMAL(5, 2) NOT NULL DEFAULT 0;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orderitems' AND column_name = 'cgstamount') THEN
        ALTER TABLE OrderItems ADD COLUMN CgstAmount DECIMAL(10, 2) NOT NULL DEFAULT 0;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orderitems' AND column_name = 'sgstamount') THEN
        ALTER TABLE OrderItems ADD COLUMN SgstAmount DECIMAL(10, 2) NOT NULL DEFAULT 0;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orderitems' AND column_name = 'igstamount') THEN
        ALTER TABLE OrderItems ADD COLUMN IgstAmount DECIMAL(10, 2) NOT NULL DEFAULT 0;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orderitems' AND column_name = 'taxamount') THEN
        ALTER TABLE OrderItems ADD COLUMN TaxAmount DECIMAL(10, 2) NOT NULL DEFAULT 0;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orderitems' AND column_name = 'hsncode') THEN
        ALTER TABLE OrderItems ADD COLUMN HsnCode VARCHAR(20) NULL;
    END IF;
END $$;

-- ====================================================================
-- 4. BrandSettings: merchant state + GSTIN (drives intra/inter-state split)
-- ====================================================================
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'brandsettings' AND column_name = 'merchantstate') THEN
        ALTER TABLE BrandSettings ADD COLUMN MerchantState VARCHAR(100) NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'brandsettings' AND column_name = 'gstin') THEN
        ALTER TABLE BrandSettings ADD COLUMN Gstin VARCHAR(20) NULL;
    END IF;
END $$;

-- ====================================================================
-- 5. Seed standard GST slabs (idempotent — only inserts missing rows)
-- ====================================================================
INSERT INTO TaxClasses (Name, RatePercent, Description, IsActive)
SELECT 'GST 0%',  0,  'Exempt / nil-rated goods', TRUE
WHERE NOT EXISTS (SELECT 1 FROM TaxClasses WHERE Name = 'GST 0%');

INSERT INTO TaxClasses (Name, RatePercent, Description, IsActive)
SELECT 'GST 5%',  5,  'Apparel under threshold, essentials', TRUE
WHERE NOT EXISTS (SELECT 1 FROM TaxClasses WHERE Name = 'GST 5%');

INSERT INTO TaxClasses (Name, RatePercent, Description, IsActive)
SELECT 'GST 12%', 12, 'Apparel above threshold, footwear under threshold', TRUE
WHERE NOT EXISTS (SELECT 1 FROM TaxClasses WHERE Name = 'GST 12%');

INSERT INTO TaxClasses (Name, RatePercent, Description, IsActive)
SELECT 'GST 18%', 18, 'Standard rate (most goods/services)', TRUE
WHERE NOT EXISTS (SELECT 1 FROM TaxClasses WHERE Name = 'GST 18%');

INSERT INTO TaxClasses (Name, RatePercent, Description, IsActive)
SELECT 'GST 28%', 28, 'Luxury / sin goods', TRUE
WHERE NOT EXISTS (SELECT 1 FROM TaxClasses WHERE Name = 'GST 28%');

-- ====================================================================
-- Verification
-- ====================================================================
SELECT 'TaxClasses seeded:' AS info, COUNT(*) AS total FROM TaxClasses;

SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'products' AND column_name IN ('taxclassid', 'hsncode', 'istaxable');

SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'orderitems'
  AND column_name IN ('taxableamount','taxrate','cgstamount','sgstamount','igstamount','taxamount','hsncode');

SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'brandsettings' AND column_name IN ('merchantstate', 'gstin');
