-- Migration: Create contact messages inbox
-- Date: 2026-05-12
-- Description: Stores submissions from the public /shop/contact "Send Us a Message"
--              form. Admin reads them from /admin/contact-messages, replies via
--              mailto: (no outbound email is sent by the server), or deletes them.

CREATE TABLE IF NOT EXISTS contactmessages (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(200) NOT NULL,
    email       VARCHAR(255) NOT NULL,
    phone       VARCHAR(50)  NULL,
    subject     VARCHAR(120) NOT NULL,
    message     TEXT         NOT NULL,
    isread      BOOLEAN      NOT NULL DEFAULT FALSE,
    ipaddress   VARCHAR(64)  NULL,
    useragent   VARCHAR(500) NULL,
    createdat   TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ix_contactmsg_createdat ON contactmessages (createdat DESC);
CREATE INDEX IF NOT EXISTS ix_contactmsg_isread    ON contactmessages (isread) WHERE isread = FALSE;

SELECT 'contactmessages' AS table_name, COUNT(*) AS column_count
FROM information_schema.columns WHERE table_name = 'contactmessages';
