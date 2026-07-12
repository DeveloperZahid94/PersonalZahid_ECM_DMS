-- Delivery Earnings Configuration
-- Stores the earning rate per delivery that admin can configure

CREATE TABLE IF NOT EXISTS DeliveryEarningSettings (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    EarningPerDelivery DECIMAL(10, 2) NOT NULL DEFAULT 50.00,
    EarningPerKm DECIMAL(10, 2) DEFAULT 0.00,
    BonusForCOD DECIMAL(10, 2) DEFAULT 10.00,
    MinimumEarning DECIMAL(10, 2) DEFAULT 30.00,
    MaximumEarning DECIMAL(10, 2) DEFAULT 200.00,
    IsActive BOOLEAN NOT NULL DEFAULT TRUE,
    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UpdatedBy UUID REFERENCES Users(Id)
);

-- Insert default earning settings
INSERT INTO DeliveryEarningSettings (EarningPerDelivery, BonusForCOD, MinimumEarning, MaximumEarning, IsActive)
VALUES (50.00, 10.00, 30.00, 200.00, TRUE)
ON CONFLICT DO NOTHING;

-- Delivery Earnings - tracks individual earnings for each completed delivery
CREATE TABLE IF NOT EXISTS DeliveryEarnings (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    DeliveryAgentId UUID NOT NULL REFERENCES Users(Id),
    DeliveryAssignmentId UUID NOT NULL REFERENCES DeliveryAssignments(Id),
    OrderId UUID NOT NULL REFERENCES Orders(Id),
    BaseEarning DECIMAL(10, 2) NOT NULL,
    BonusEarning DECIMAL(10, 2) DEFAULT 0.00,
    TotalEarning DECIMAL(10, 2) NOT NULL,
    EarningType VARCHAR(50) NOT NULL DEFAULT 'Delivery', -- Delivery, Bonus, Penalty
    Notes TEXT,
    IsPaid BOOLEAN NOT NULL DEFAULT FALSE,
    PaidAt TIMESTAMP,
    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(DeliveryAssignmentId)
);

-- Add columns to Users table for tracking agent earnings
ALTER TABLE Users ADD COLUMN IF NOT EXISTS TotalEarnings DECIMAL(12, 2) DEFAULT 0.00;
ALTER TABLE Users ADD COLUMN IF NOT EXISTS PendingEarnings DECIMAL(12, 2) DEFAULT 0.00;
ALTER TABLE Users ADD COLUMN IF NOT EXISTS PaidEarnings DECIMAL(12, 2) DEFAULT 0.00;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_delivery_earnings_agent ON DeliveryEarnings(DeliveryAgentId);
CREATE INDEX IF NOT EXISTS idx_delivery_earnings_created ON DeliveryEarnings(CreatedAt);
CREATE INDEX IF NOT EXISTS idx_delivery_earnings_paid ON DeliveryEarnings(IsPaid);
