-- Delivery Management System Migration Script
-- Run this script on your PostgreSQL database

-- =====================================================
-- STEP 1: Add delivery-related columns to Orders table
-- =====================================================

ALTER TABLE Orders ADD COLUMN IF NOT EXISTS DeliveryStatus VARCHAR(30);
ALTER TABLE Orders ADD COLUMN IF NOT EXISTS DeliveryAgentId UUID REFERENCES Users(Id) ON DELETE SET NULL;
ALTER TABLE Orders ADD COLUMN IF NOT EXISTS AssignedAt TIMESTAMP;
ALTER TABLE Orders ADD COLUMN IF NOT EXISTS ActualDeliveredAt TIMESTAMP;

-- Create index for delivery agent queries on Orders
CREATE INDEX IF NOT EXISTS idx_orders_delivery_agent ON Orders(DeliveryAgentId);
CREATE INDEX IF NOT EXISTS idx_orders_delivery_status ON Orders(DeliveryStatus);

-- =====================================================
-- STEP 2: Create DeliveryAssignments table
-- =====================================================

CREATE TABLE IF NOT EXISTS DeliveryAssignments (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    OrderId UUID NOT NULL REFERENCES Orders(Id) ON DELETE CASCADE,
    DeliveryAgentId UUID NOT NULL REFERENCES Users(Id) ON DELETE RESTRICT,
    AssignedBy UUID NOT NULL REFERENCES Users(Id) ON DELETE RESTRICT,
    Status VARCHAR(30) NOT NULL DEFAULT 'Assigned',
    Priority VARCHAR(20) DEFAULT 'Normal',
    EstimatedDeliveryDate DATE,
    ActualDeliveryDate DATE,
    Notes TEXT,
    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_order_assignment UNIQUE(OrderId)
);

-- Indexes for DeliveryAssignments
CREATE INDEX IF NOT EXISTS idx_delivery_assignments_agent ON DeliveryAssignments(DeliveryAgentId);
CREATE INDEX IF NOT EXISTS idx_delivery_assignments_status ON DeliveryAssignments(Status);
CREATE INDEX IF NOT EXISTS idx_delivery_assignments_order ON DeliveryAssignments(OrderId);
CREATE INDEX IF NOT EXISTS idx_delivery_assignments_created ON DeliveryAssignments(CreatedAt DESC);

-- =====================================================
-- STEP 3: Create DeliveryStatusHistory table
-- =====================================================

CREATE TABLE IF NOT EXISTS DeliveryStatusHistory (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    DeliveryAssignmentId UUID NOT NULL REFERENCES DeliveryAssignments(Id) ON DELETE CASCADE,
    OrderId UUID NOT NULL REFERENCES Orders(Id) ON DELETE CASCADE,
    DeliveryAgentId UUID NOT NULL REFERENCES Users(Id) ON DELETE RESTRICT,
    PreviousStatus VARCHAR(30),
    NewStatus VARCHAR(30) NOT NULL,
    Notes TEXT,
    PhotoUrl VARCHAR(500),
    Latitude DECIMAL(10, 8),
    Longitude DECIMAL(11, 8),
    RecipientName VARCHAR(200),
    RecipientSignature VARCHAR(500),
    FailureReason VARCHAR(200),
    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CreatedBy UUID NOT NULL REFERENCES Users(Id) ON DELETE RESTRICT
);

-- Indexes for DeliveryStatusHistory
CREATE INDEX IF NOT EXISTS idx_delivery_history_assignment ON DeliveryStatusHistory(DeliveryAssignmentId);
CREATE INDEX IF NOT EXISTS idx_delivery_history_order ON DeliveryStatusHistory(OrderId);
CREATE INDEX IF NOT EXISTS idx_delivery_history_agent ON DeliveryStatusHistory(DeliveryAgentId);
CREATE INDEX IF NOT EXISTS idx_delivery_history_created ON DeliveryStatusHistory(CreatedAt DESC);

-- =====================================================
-- STEP 4: Create trigger for UpdatedAt on DeliveryAssignments
-- =====================================================

CREATE OR REPLACE FUNCTION update_delivery_assignment_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.UpdatedAt = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_delivery_assignment_updated_at ON DeliveryAssignments;
CREATE TRIGGER trigger_update_delivery_assignment_updated_at
    BEFORE UPDATE ON DeliveryAssignments
    FOR EACH ROW
    EXECUTE FUNCTION update_delivery_assignment_updated_at();

-- =====================================================
-- Delivery Status Reference:
-- - Assigned: Order assigned to delivery agent
-- - Accepted: Agent accepted the delivery
-- - PickedUp: Agent picked up the package
-- - InTransit: Package is in transit
-- - OutForDelivery: Package is out for delivery
-- - Delivered: Successfully delivered
-- - FailedAttempt: Delivery attempt failed
-- - Returned: Package returned to warehouse
-- =====================================================
