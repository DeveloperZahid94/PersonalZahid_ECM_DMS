-- Fix old claims where earnings were paid but claim status wasn't updated
-- This happens when payments were processed through Earnings Settings page
-- before the fix was applied

-- First, check the current state of claims and their associated earnings
-- Run this to see what needs to be fixed:

-- Check claims with their earnings payment status
SELECT
    c.Id as ClaimId,
    c.ClaimNumber,
    c.Status as ClaimStatus,
    c.ClaimAmount,
    c.RequestedAt,
    COUNT(e.Id) as TotalEarnings,
    COUNT(CASE WHEN e.IsPaid = true THEN 1 END) as PaidEarnings,
    COUNT(CASE WHEN e.IsPaid = false THEN 1 END) as UnpaidEarnings
FROM EarningClaims c
LEFT JOIN DeliveryEarnings e ON e.ClaimId = c.Id
GROUP BY c.Id, c.ClaimNumber, c.Status, c.ClaimAmount, c.RequestedAt
ORDER BY c.RequestedAt DESC;

-- ============================================================
-- FIX: Update claims to 'Paid' where ALL associated earnings are paid
-- ============================================================

-- Update claims where all earnings are paid but claim status is still Pending/Approved/Processing
UPDATE EarningClaims
SET Status = 'Paid',
    ProcessedAt = COALESCE(ProcessedAt, CURRENT_TIMESTAMP),
    PaymentNotes = COALESCE(PaymentNotes, '') || ' (Status corrected - earnings already paid)',
    UpdatedAt = CURRENT_TIMESTAMP
WHERE Id IN (
    SELECT c.Id
    FROM EarningClaims c
    LEFT JOIN DeliveryEarnings e ON e.ClaimId = c.Id
    WHERE c.Status IN ('Pending', 'Approved', 'Processing')
    GROUP BY c.Id
    HAVING COUNT(e.Id) > 0 AND COUNT(CASE WHEN e.IsPaid = false THEN 1 END) = 0
);

-- Also update the ClaimStatus on DeliveryEarnings that are paid but still show 'Claimed'
UPDATE DeliveryEarnings
SET ClaimStatus = 'Paid'
WHERE IsPaid = true AND ClaimStatus != 'Paid';

-- Add status history for the corrected claims (optional - skip if no admin user found)
-- First check if we have an admin user to use as ChangedBy
DO $$
DECLARE
    admin_id UUID;
BEGIN
    -- Try to find an admin user
    SELECT Id INTO admin_id FROM Users WHERE Role IN ('SuperAdmin', 'Admin') LIMIT 1;

    -- Only insert history if we found an admin
    IF admin_id IS NOT NULL THEN
        INSERT INTO ClaimStatusHistory (Id, ClaimId, PreviousStatus, NewStatus, Notes, ChangedBy, ChangedAt)
        SELECT
            gen_random_uuid(),
            c.Id,
            'Pending',
            'Paid',
            'Status corrected - associated earnings were already paid',
            admin_id,
            CURRENT_TIMESTAMP
        FROM EarningClaims c
        WHERE c.PaymentNotes LIKE '%Status corrected%'
        AND NOT EXISTS (
            SELECT 1 FROM ClaimStatusHistory h
            WHERE h.ClaimId = c.Id AND h.Notes LIKE '%Status corrected%'
        );

        RAISE NOTICE 'Status history entries added';
    ELSE
        RAISE NOTICE 'No admin user found - skipping status history insert';
    END IF;
END $$;

-- Verify the fix
SELECT
    c.Id as ClaimId,
    c.ClaimNumber,
    c.Status as ClaimStatus,
    c.ClaimAmount,
    c.ProcessedAt
FROM EarningClaims c
ORDER BY c.RequestedAt DESC;
