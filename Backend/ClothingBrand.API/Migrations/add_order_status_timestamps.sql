-- Migration: Add status timestamps to Orders table
-- This migration adds columns to track when each status change occurred

-- Add status timestamp columns
ALTER TABLE Orders ADD COLUMN IF NOT EXISTS ConfirmedAt TIMESTAMP;
ALTER TABLE Orders ADD COLUMN IF NOT EXISTS ProcessingAt TIMESTAMP;
ALTER TABLE Orders ADD COLUMN IF NOT EXISTS ShippedAt TIMESTAMP;
ALTER TABLE Orders ADD COLUMN IF NOT EXISTS DeliveredAt TIMESTAMP;
ALTER TABLE Orders ADD COLUMN IF NOT EXISTS CancelledAt TIMESTAMP;

-- Create index for common queries on delivery date
CREATE INDEX IF NOT EXISTS idx_orders_delivered_at ON Orders(DeliveredAt);
CREATE INDEX IF NOT EXISTS idx_orders_shipped_at ON Orders(ShippedAt);

-- Update existing orders to set timestamps based on current status
-- For confirmed orders, set ConfirmedAt to CreatedAt if not set
UPDATE Orders
SET ConfirmedAt = CreatedAt
WHERE Status IN ('Confirmed', 'Processing', 'Shipped', 'Delivered')
  AND ConfirmedAt IS NULL;

-- For processing orders
UPDATE Orders
SET ProcessingAt = CreatedAt
WHERE Status IN ('Processing', 'Shipped', 'Delivered')
  AND ProcessingAt IS NULL;

-- For shipped orders
UPDATE Orders
SET ShippedAt = UpdatedAt
WHERE Status IN ('Shipped', 'Delivered')
  AND ShippedAt IS NULL;

-- For delivered orders - use ActualDeliveredAt if available, otherwise UpdatedAt
UPDATE Orders
SET DeliveredAt = COALESCE(ActualDeliveredAt, UpdatedAt)
WHERE Status = 'Delivered'
  AND DeliveredAt IS NULL;

-- For cancelled orders
UPDATE Orders
SET CancelledAt = UpdatedAt
WHERE Status = 'Cancelled'
  AND CancelledAt IS NULL;
