-- Migration: Backfill chat message senderrole based on conversation ownership
-- Date: 2026-05-12
-- Description: Earlier versions of ChatController.SendMessage decided senderrole from
--              the X-User-Role header, so messages sent by an admin user from inside
--              the storefront customer widget were stored as 'admin' even though they
--              were customer messages in their own conversation. This script flips
--              any such mis-tagged rows back to 'customer' based on ownership.

-- Sanity preview — rows that will change.
SELECT
    m.id, m.senderrole AS current_role,
    'customer' AS new_role,
    m.content,
    c.userid AS conv_userid
FROM chatmessages m
JOIN chatconversations c ON c.id = m.conversationid
WHERE m.senderrole = 'admin'
  AND m.senderid IS NOT NULL
  AND m.senderid = c.userid;

-- Apply the fix.
UPDATE chatmessages m
SET senderrole = 'customer'
FROM chatconversations c
WHERE c.id = m.conversationid
  AND m.senderrole = 'admin'
  AND m.senderid IS NOT NULL
  AND m.senderid = c.userid;

-- Recompute conversation unread counters + last-message preview to stay consistent.
WITH agg AS (
    SELECT
        conversationid,
        COUNT(*) FILTER (WHERE senderrole = 'customer' AND isread = FALSE) AS unread_admin,
        COUNT(*) FILTER (WHERE senderrole = 'admin'    AND isread = FALSE) AS unread_customer,
        MAX(createdat) AS last_at
    FROM chatmessages
    GROUP BY conversationid
)
UPDATE chatconversations c
SET
    unreadbyadmin    = COALESCE(a.unread_admin, 0),
    unreadbycustomer = COALESCE(a.unread_customer, 0),
    lastmessageat    = a.last_at
FROM agg a
WHERE c.id = a.conversationid;
