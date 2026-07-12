-- Migration: Create in-app chat tables
-- Date: 2026-05-11
-- Description: chatconversations + chatmessages. Supports both authenticated users
--              (userid set) and guests (guesttoken set). Used by the SignalR ChatHub
--              and the /api/chat REST endpoints.

CREATE TABLE IF NOT EXISTS chatconversations (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    userid              UUID NULL,                 -- set for authenticated customers
    guesttoken          VARCHAR(64) NULL,          -- set for guests (browser-generated)
    guestname           VARCHAR(120) NULL,         -- optional, from chat form
    guestemail          VARCHAR(200) NULL,         -- optional, from chat form
    lastmessageat       TIMESTAMPTZ NULL,
    lastmessagepreview  TEXT NULL,
    unreadbycustomer    INTEGER NOT NULL DEFAULT 0,
    unreadbyadmin       INTEGER NOT NULL DEFAULT 0,
    isactive            BOOLEAN NOT NULL DEFAULT TRUE,
    createdat           TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat           TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    -- Exactly one of userid / guesttoken must be set.
    CONSTRAINT chk_chatconv_owner CHECK (
        (userid IS NOT NULL AND guesttoken IS NULL)
        OR (userid IS NULL AND guesttoken IS NOT NULL)
    )
);

-- Each user has at most one active conversation; same for each guest token.
CREATE UNIQUE INDEX IF NOT EXISTS ux_chatconv_user_active
    ON chatconversations (userid) WHERE userid IS NOT NULL AND isactive = TRUE;

CREATE UNIQUE INDEX IF NOT EXISTS ux_chatconv_guest_active
    ON chatconversations (guesttoken) WHERE guesttoken IS NOT NULL AND isactive = TRUE;

-- Admin inbox is ordered by lastmessageat DESC; index supports that.
CREATE INDEX IF NOT EXISTS ix_chatconv_lastmessageat
    ON chatconversations (lastmessageat DESC NULLS LAST);

CREATE TABLE IF NOT EXISTS chatmessages (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversationid  UUID NOT NULL REFERENCES chatconversations(id) ON DELETE CASCADE,
    senderrole      VARCHAR(20) NOT NULL,          -- 'customer' | 'admin'
    senderid        UUID NULL,                     -- admin user id when senderrole='admin'
    sendername      VARCHAR(200) NULL,             -- display name for the message
    content         TEXT NOT NULL,
    isread          BOOLEAN NOT NULL DEFAULT FALSE,
    createdat       TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_chatmsg_role CHECK (senderrole IN ('customer', 'admin'))
);

CREATE INDEX IF NOT EXISTS ix_chatmsg_conversation_created
    ON chatmessages (conversationid, createdat);

-- Verify
SELECT 'chatconversations' AS table_name, COUNT(*) AS column_count
FROM information_schema.columns WHERE table_name = 'chatconversations'
UNION ALL
SELECT 'chatmessages', COUNT(*) FROM information_schema.columns WHERE table_name = 'chatmessages';
