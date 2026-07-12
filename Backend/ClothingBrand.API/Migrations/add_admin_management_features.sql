-- Adds support for password reset reveal-once flow, impersonation, and audit logging.

-- Force a user to change their password on next login (set when SuperAdmin resets
-- the password via the admin-management UI). Cleared by AuthController.ChangePassword.
ALTER TABLE Users
    ADD COLUMN IF NOT EXISTS MustChangePassword BOOLEAN NOT NULL DEFAULT false;

-- Generic audit table for security-sensitive SuperAdmin actions. Never stores
-- plaintext passwords or other secrets — only metadata about what happened.
CREATE TABLE IF NOT EXISTS AuditLog (
    Id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    Action          VARCHAR(64)  NOT NULL,
    PerformedBy     VARCHAR(64)  NOT NULL,
    PerformedByEmail VARCHAR(255),
    TargetUserId    UUID,
    TargetEmail     VARCHAR(255),
    TargetRole      VARCHAR(32),
    Details         TEXT,
    IpAddress       VARCHAR(64),
    UserAgent       VARCHAR(512),
    CreatedAt       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS IX_AuditLog_CreatedAt ON AuditLog (CreatedAt DESC);
CREATE INDEX IF NOT EXISTS IX_AuditLog_Action    ON AuditLog (Action);
CREATE INDEX IF NOT EXISTS IX_AuditLog_TargetUser ON AuditLog (TargetUserId);
