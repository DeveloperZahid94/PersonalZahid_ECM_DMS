-- ====================================================================
-- Migration: SuperAdmin-managed product-type presets
-- Date: 2026-07-13
-- ====================================================================
-- Why: The category form's "What are you selling?" quick-setup cards were
--      hardcoded. This makes them data-driven so a SuperAdmin can add/edit/
--      remove them. Each preset stores display info (title/icon/description)
--      plus the category config it applies (pricing mode, unit, option types,
--      attributes). Idempotent — safe to re-run; seeds the 4 defaults once.
-- ====================================================================

CREATE TABLE IF NOT EXISTS ProductTypePresets (
    Id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    PresetKey     VARCHAR(50)  NOT NULL,
    Title         VARCHAR(100) NOT NULL,
    Icon          VARCHAR(50)  NOT NULL DEFAULT 'bi-box-seam',
    Description   VARCHAR(300),
    PricingMode   VARCHAR(20)  NOT NULL DEFAULT 'fixed',
    UnitLabel     VARCHAR(20),
    OptionTypes   JSONB        NOT NULL DEFAULT '[]'::jsonb,
    Attributes    JSONB        NOT NULL DEFAULT '[]'::jsonb,
    DisplayOrder  INT          NOT NULL DEFAULT 0,
    IsActive      BOOLEAN      NOT NULL DEFAULT TRUE,
    CreatedAt     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Seed the four built-in presets once (only if the table is empty).
INSERT INTO ProductTypePresets (PresetKey, Title, Icon, Description, PricingMode, UnitLabel, OptionTypes, Attributes, DisplayOrder)
SELECT * FROM (VALUES
    ('weight',  'By weight',       'bi-basket',    'Dry fruits, spices, grains — priced per kg', 'per_measure', 'kg',
        '[{"name":"Weight","inputType":"measure","presets":["250g","500g","1kg"],"affectsPrice":true}]'::jsonb, '[]'::jsonb, 0),
    ('volume',  'By volume',       'bi-cup-straw', 'Milk, oil, juice — priced per litre',        'per_measure', 'litre',
        '[{"name":"Volume","inputType":"measure","presets":["500ml","1litre"],"affectsPrice":true}]'::jsonb, '[]'::jsonb, 1),
    ('apparel', 'Sizes & colours', 'bi-bag-heart', 'Clothing, footwear — pick size & colour',    'fixed', NULL,
        '[{"name":"Size","inputType":"list","presets":["S","M","L","XL"],"affectsPrice":false},{"name":"Colour","inputType":"swatch","presets":[],"affectsPrice":false}]'::jsonb, '[]'::jsonb, 2),
    ('single',  'Single product',  'bi-box-seam',  'One price, no options — books, gadgets',     'fixed', NULL,
        '[]'::jsonb, '[]'::jsonb, 3)
) AS seed(PresetKey, Title, Icon, Description, PricingMode, UnitLabel, OptionTypes, Attributes, DisplayOrder)
WHERE NOT EXISTS (SELECT 1 FROM ProductTypePresets);
