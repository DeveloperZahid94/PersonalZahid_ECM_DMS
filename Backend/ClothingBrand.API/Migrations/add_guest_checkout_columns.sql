-- Migration: Add guest checkout support columns to Orders table
-- NOTE: This migration is OPTIONAL. The guest checkout feature works without these columns.
-- The system stores guest info in the Notes field as [GUEST:email|phone] pattern.
-- Running this migration provides cleaner data storage but is not required.

-- OPTIONAL: Add GuestEmail column to Orders table for cleaner storage
-- ALTER TABLE Orders ADD COLUMN IF NOT EXISTS GuestEmail VARCHAR(255) NULL;

-- OPTIONAL: Add GuestPhone column to Orders table for cleaner storage
-- ALTER TABLE Orders ADD COLUMN IF NOT EXISTS GuestPhone VARCHAR(50) NULL;

-- OPTIONAL: Create index on GuestEmail for faster guest order lookups
-- CREATE INDEX IF NOT EXISTS idx_orders_guest_email ON Orders(GuestEmail) WHERE GuestEmail IS NOT NULL;

-- NOTE: The Addresses.UserId constraint is handled by using a system guest user
-- with ID '00000000-0000-0000-0000-000000000001'. This user is created automatically
-- by the application when processing the first guest checkout.
