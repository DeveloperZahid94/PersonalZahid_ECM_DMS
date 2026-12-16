-- ====================================================================
-- Migration: SuperAdmin -> Admin alert banners
-- Date: 2026-07-13
-- ====================================================================
-- Why: Let a SuperAdmin push a message (e.g. a payment reminder) that shows
--      as an alert banner to admins, with an optional action button.
--      Idempotent — safe to re-run.
-- ====================================================================

CREATE TABLE IF NOT EXISTS AdminAlerts (
    Id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    Message      TEXT         NOT NULL,
    Level        VARCHAR(20)  NOT NULL DEFAULT 'info',   -- info | warning | payment
    ActionLabel  VARCHAR(100),
    ActionUrl    VARCHAR(500),
    IsActive     BOOLEAN      NOT NULL DEFAULT TRUE,
    CreatedAt    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
