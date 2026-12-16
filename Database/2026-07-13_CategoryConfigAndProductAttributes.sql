-- ====================================================================
-- Migration: Category-driven product configuration (generic ecommerce)
-- Date: 2026-07-13
-- ====================================================================
-- Why: Replace the hardcoded simple/weight/apparel enum with data-driven
--      config on each category so an admin can sell anything (clothing,
--      produce, dairy, electronics) with no code changes.
--        pricing_mode : 'fixed' (typed price) | 'per_measure' (rate x measure)
--        unit_label   : kg/g/litre/ml/piece/dozen (per_measure only)
--        option_types : variant dimensions
--                       [{name, inputType:'measure'|'list'|'swatch', presets:[], affectsPrice}]
--        attributes   : typed metadata defs
--                       [{name, dataType, options:[], filterable, showOnStorefront}]
--      products.attribute_values holds a product's attribute values as JSON.
--      Backfills existing categories from the legacy VariantType. Idempotent.
-- ====================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='categories' AND column_name='pricing_mode') THEN
        ALTER TABLE Categories ADD COLUMN pricing_mode VARCHAR(20) NOT NULL DEFAULT 'fixed';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='categories' AND column_name='unit_label') THEN
        ALTER TABLE Categories ADD COLUMN unit_label VARCHAR(20) NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='categories' AND column_name='option_types') THEN
        ALTER TABLE Categories ADD COLUMN option_types JSONB NOT NULL DEFAULT '[]'::jsonb;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='categories' AND column_name='attributes') THEN
        ALTER TABLE Categories ADD COLUMN attributes JSONB NOT NULL DEFAULT '[]'::jsonb;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='products' AND column_name='attribute_values') THEN
        ALTER TABLE Products ADD COLUMN attribute_values JSONB NOT NULL DEFAULT '{}'::jsonb;
    END IF;
END $$;

-- One-time backfill from the legacy VariantType (only rows still on defaults).
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='categories' AND column_name='varianttype') THEN
        -- weight -> per-kg packs
        UPDATE Categories SET
            pricing_mode = 'per_measure',
            unit_label   = 'kg',
            option_types = '[{"name":"Weight","inputType":"measure","presets":["100g","250g","500g","1kg"],"affectsPrice":true}]'::jsonb
        WHERE VariantType = 'weight' AND option_types = '[]'::jsonb;

        -- apparel -> size (list) + color (swatch), fixed price
        UPDATE Categories SET
            pricing_mode = 'fixed',
            unit_label   = NULL,
            option_types = '[{"name":"Size","inputType":"list","presets":["S","M","L","XL","XXL"],"affectsPrice":false},{"name":"Color","inputType":"swatch","presets":[],"affectsPrice":false}]'::jsonb
        WHERE VariantType = 'apparel' AND option_types = '[]'::jsonb;

        -- simple -> no dimensions, fixed price (already the default)
    END IF;
END $$;
