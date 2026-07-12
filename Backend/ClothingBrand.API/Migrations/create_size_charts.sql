-- Migration: Reusable size charts
-- Date: 2026-05-12
-- Description: Admin creates named size-chart templates (e.g. "Men's T-Shirt",
--              "Women's Jeans"); each template has a set of size rows with
--              measurements for the 5 standard columns (chest, waist, hip,
--              length, sleeve). Products link to one template via
--              products.sizechartid; customers see the chart in a "Size Guide"
--              modal on the product detail page.

CREATE TABLE IF NOT EXISTS sizecharts (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(120) NOT NULL,
    description TEXT NULL,
    unit        VARCHAR(4) NOT NULL DEFAULT 'cm',   -- 'cm' or 'in'
    isactive    BOOLEAN NOT NULL DEFAULT TRUE,
    createdat   TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat   TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_sizechart_unit CHECK (unit IN ('cm', 'in'))
);

CREATE TABLE IF NOT EXISTS sizechartrows (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sizechartid   UUID NOT NULL REFERENCES sizecharts(id) ON DELETE CASCADE,
    sizelabel     VARCHAR(40) NOT NULL,         -- e.g. "S", "M", "L", "32"
    chest         NUMERIC(8,2) NULL,
    waist         NUMERIC(8,2) NULL,
    hip           NUMERIC(8,2) NULL,
    length        NUMERIC(8,2) NULL,
    sleeve        NUMERIC(8,2) NULL,
    displayorder  INTEGER NOT NULL DEFAULT 0,
    createdat     TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ix_sizechartrows_chart
    ON sizechartrows (sizechartid, displayorder);

-- Each product can optionally link to one size chart.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'products' AND column_name = 'sizechartid'
    ) THEN
        ALTER TABLE products
            ADD COLUMN sizechartid UUID NULL
            REFERENCES sizecharts(id) ON DELETE SET NULL;
        CREATE INDEX ix_products_sizechartid ON products (sizechartid);
        RAISE NOTICE 'Added sizechartid column + index to products';
    ELSE
        RAISE NOTICE 'Column sizechartid already exists on products';
    END IF;
END $$;

-- Verify
SELECT 'sizecharts' AS table_name, COUNT(*) AS column_count
FROM information_schema.columns WHERE table_name = 'sizecharts'
UNION ALL
SELECT 'sizechartrows', COUNT(*) FROM information_schema.columns WHERE table_name = 'sizechartrows'
UNION ALL
SELECT 'products.sizechartid', COUNT(*) FROM information_schema.columns WHERE table_name = 'products' AND column_name = 'sizechartid';
