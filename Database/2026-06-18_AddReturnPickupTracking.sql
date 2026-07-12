-- ====================================================================
-- Migration: Return pickup tracking
-- Date: 2026-06-18
-- ====================================================================
-- Why: Returns now move through a real fulfilment lifecycle that the admin
--      drives step by step:
--        Requested -> Approved -> PickupScheduled -> PickedUp -> Received -> Refunded
--      (Rejected is available up to PickupScheduled.)
--      PickupScheduledDate records the date the pickup is booked for.
--
--      Idempotent - safe to re-run.
-- ====================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'returnrequests' AND column_name = 'pickupscheduleddate') THEN
        ALTER TABLE ReturnRequests ADD COLUMN PickupScheduledDate TIMESTAMP;
        RAISE NOTICE '[OK] Added column: ReturnRequests.PickupScheduledDate';
    END IF;

    RAISE NOTICE '[DONE] Return pickup tracking migration applied.';
END $$;
