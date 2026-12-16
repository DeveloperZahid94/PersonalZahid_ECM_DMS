-- ====================================================================
-- Migration: Shop Design (admin-editable storefront content)
-- Date: 2026-12-16
-- ====================================================================
-- Why: Lets an admin edit what the shop shows (3D opening, headings, film,
--      facts, About, Contact) from Admin > Shop Design.
--      One row, one JSON document. Empty until the first save: the shop then
--      uses its built-in text, so nothing changes by running this.
--      Only adds things. Idempotent: safe to re-run.
-- ====================================================================

CREATE TABLE IF NOT EXISTS StorefrontSettings (
    Id         SMALLINT  PRIMARY KEY DEFAULT 1 CHECK (Id = 1),
    Content    JSONB     NOT NULL,
    UpdatedAt  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Admins who can already manage banners also get the new page. The Super Admin
-- can change this per admin under Menu Access, like any other page.
INSERT INTO MenuAccess (UserId, MenuKey, HasAccess)
SELECT UserId, 'shop-design', TRUE
FROM MenuAccess
WHERE MenuKey = 'banners' AND HasAccess = TRUE
ON CONFLICT (UserId, MenuKey) DO NOTHING;
