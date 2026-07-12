-- Personal-use convenience column: stores the SuperAdmin password in plaintext
-- alongside the BCrypt hash. The HASH is still the source of truth for login
-- verification (BCrypt.Verify) — plaintext is only for the operator to recover
-- their own password from `SELECT passwordplain FROM superadminconfig;`.
--
-- This is intentionally NOT a pattern to copy elsewhere in the app:
--   * Admins' passwords are still hash-only (see DomainModels/User.cs)
--   * Customers' passwords are still hash-only
--   * This column exists ONLY because the SuperAdmin is a single-operator
--     account on a personal/dev install — same threat model as a password
--     manager.
ALTER TABLE superadminconfig
    ADD COLUMN IF NOT EXISTS passwordplain TEXT;
