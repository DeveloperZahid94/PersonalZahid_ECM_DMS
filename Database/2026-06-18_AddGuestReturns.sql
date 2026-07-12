-- ====================================================================
-- Migration: Guest return requests (OTP-verified)
-- Date: 2026-06-18
-- ====================================================================
-- Why: Guests (who checked out without an account) need to request returns
--      too. They have no login, so ownership is proven per-order by the
--      order number + the email used at checkout, and the actual submission
--      is gated behind a 6-digit OTP emailed to that address.
--
--      Adds:
--        * ReturnRequests.GuestEmail  - the guest's email (null for logged-in customers)
--        * GuestReturnOtps            - short-lived OTP codes per (order, email)
--
--      Idempotent - safe to re-run.
-- ====================================================================

-- 1. Track the guest email on the return (so admin sees who it's from) -----
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'returnrequests' AND column_name = 'guestemail') THEN
        ALTER TABLE ReturnRequests ADD COLUMN GuestEmail VARCHAR(255);
        RAISE NOTICE '[OK] Added column: ReturnRequests.GuestEmail';
    END IF;
END $$;

-- 2. OTP codes for guest return verification ------------------------------
CREATE TABLE IF NOT EXISTS GuestReturnOtps (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    OrderId UUID NOT NULL,
    Email VARCHAR(255) NOT NULL,
    OtpCode VARCHAR(6) NOT NULL,
    OtpExpiry TIMESTAMP NOT NULL,
    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (OrderId) REFERENCES Orders(Id) ON DELETE CASCADE
);

-- One active code per (order, email): the repo deletes existing rows before
-- inserting a fresh code, but the index keeps lookups fast.
CREATE INDEX IF NOT EXISTS idx_guest_return_otps_order_email ON GuestReturnOtps(OrderId, Email);

DO $$
BEGIN
    RAISE NOTICE '[DONE] Guest returns migration applied.';
END $$;
