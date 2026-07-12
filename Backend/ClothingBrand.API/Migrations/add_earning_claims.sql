-- Earning Claims System
-- Allows delivery agents to claim their earnings, admin approves, accounts processes payment

-- Add payment details columns to Users table for delivery agents
ALTER TABLE Users ADD COLUMN IF NOT EXISTS PaymentMethod VARCHAR(50); -- UPI, Bank, Wallet
ALTER TABLE Users ADD COLUMN IF NOT EXISTS UPIId VARCHAR(100); -- UPI ID for GPay/PhonePe/Paytm
ALTER TABLE Users ADD COLUMN IF NOT EXISTS BankAccountNumber VARCHAR(50);
ALTER TABLE Users ADD COLUMN IF NOT EXISTS BankIFSC VARCHAR(20);
ALTER TABLE Users ADD COLUMN IF NOT EXISTS BankName VARCHAR(100);
ALTER TABLE Users ADD COLUMN IF NOT EXISTS BankAccountHolderName VARCHAR(200);
ALTER TABLE Users ADD COLUMN IF NOT EXISTS WalletProvider VARCHAR(50); -- Paytm, PhonePe, etc
ALTER TABLE Users ADD COLUMN IF NOT EXISTS WalletNumber VARCHAR(20);

-- Earning Claims table - tracks claim requests from agents
CREATE TABLE IF NOT EXISTS EarningClaims (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ClaimNumber VARCHAR(20) NOT NULL UNIQUE,
    DeliveryAgentId UUID NOT NULL REFERENCES Users(Id),
    ClaimAmount DECIMAL(12, 2) NOT NULL,
    Status VARCHAR(30) NOT NULL DEFAULT 'Pending', -- Pending, Approved, Rejected, Processing, Paid, Cancelled

    -- Request details
    RequestedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    AgentNotes TEXT,

    -- Admin approval
    ApprovedAt TIMESTAMP,
    ApprovedBy UUID REFERENCES Users(Id),
    ApprovalNotes TEXT,
    RejectionReason TEXT,

    -- Payment processing (Accounts)
    ProcessedAt TIMESTAMP,
    ProcessedBy UUID REFERENCES Users(Id),
    PaymentMethod VARCHAR(50), -- How payment was made
    TransactionId VARCHAR(100), -- Payment reference/transaction ID
    PaymentNotes TEXT,

    -- Timestamps
    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Claim Status History - audit trail for claim status changes
CREATE TABLE IF NOT EXISTS ClaimStatusHistory (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ClaimId UUID NOT NULL REFERENCES EarningClaims(Id),
    PreviousStatus VARCHAR(30),
    NewStatus VARCHAR(30) NOT NULL,
    Notes TEXT,
    ChangedBy UUID NOT NULL REFERENCES Users(Id),
    ChangedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Link earnings to claims (which earnings are included in a claim)
CREATE TABLE IF NOT EXISTS ClaimEarnings (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ClaimId UUID NOT NULL REFERENCES EarningClaims(Id),
    EarningId UUID NOT NULL REFERENCES DeliveryEarnings(Id),
    Amount DECIMAL(10, 2) NOT NULL,
    UNIQUE(ClaimId, EarningId)
);

-- Add ClaimId to DeliveryEarnings to track which claim an earning belongs to
ALTER TABLE DeliveryEarnings ADD COLUMN IF NOT EXISTS ClaimId UUID REFERENCES EarningClaims(Id);
ALTER TABLE DeliveryEarnings ADD COLUMN IF NOT EXISTS ClaimStatus VARCHAR(30) DEFAULT 'Unclaimed'; -- Unclaimed, Claimed, Paid

-- Indexes
CREATE INDEX IF NOT EXISTS idx_earning_claims_agent ON EarningClaims(DeliveryAgentId);
CREATE INDEX IF NOT EXISTS idx_earning_claims_status ON EarningClaims(Status);
CREATE INDEX IF NOT EXISTS idx_earning_claims_number ON EarningClaims(ClaimNumber);
CREATE INDEX IF NOT EXISTS idx_claim_history_claim ON ClaimStatusHistory(ClaimId);
CREATE INDEX IF NOT EXISTS idx_claim_earnings_claim ON ClaimEarnings(ClaimId);
CREATE INDEX IF NOT EXISTS idx_delivery_earnings_claim ON DeliveryEarnings(ClaimId);

-- Sequence for claim numbers
CREATE SEQUENCE IF NOT EXISTS claim_number_seq START 1000;
