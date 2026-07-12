-- Migration: Add reply tracking to contactmessages
-- Date: 2026-05-12
-- Description: Stores the most recent admin reply sent through the in-app
--              composer. We only track ONE reply per message; further
--              back-and-forth happens in the customer's mail thread.

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'contactmessages' AND column_name = 'replytext'
    ) THEN
        ALTER TABLE contactmessages ADD COLUMN replytext TEXT NULL;
        RAISE NOTICE 'Added replytext column';
    ELSE
        RAISE NOTICE 'Column replytext already exists';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'contactmessages' AND column_name = 'repliedat'
    ) THEN
        ALTER TABLE contactmessages ADD COLUMN repliedat TIMESTAMPTZ NULL;
        RAISE NOTICE 'Added repliedat column';
    ELSE
        RAISE NOTICE 'Column repliedat already exists';
    END IF;
END $$;

SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'contactmessages' AND column_name IN ('replytext', 'repliedat');
