-- ====================================================================
-- Migration: Expense tracker
-- Date: 2026-12-19
-- ====================================================================
-- Why: Record what the business spends day to day: paid in full, part
--      paid, or bought on credit from a supplier and settled later.
--      Money paid to a supplier ahead of any bill is an advance, which is
--      used up against their later bills.
--
--   ExpenseCategories  names (Packaging, Courier, Rent…), made on first use
--   Suppliers          who the business buys from
--   Expenses           what was bought; still owed = Amount - live payments
--   ExpensePayments    money movements, never edited: a mistake is voided
--                      with a reason and recorded again
--       Kind 'payment'  against one expense (Method 'advance' = paid from
--                       the supplier's advance, no money moves)
--       Kind 'advance'  money given to a supplier ahead of any bill
--
-- Only adds things. Idempotent: safe to re-run.
-- ====================================================================

CREATE TABLE IF NOT EXISTS ExpenseCategories (
    Id        UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    Name      VARCHAR(60) NOT NULL CHECK (length(btrim(Name)) > 0),
    CreatedAt TIMESTAMP   NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_expensecategories_name ON ExpenseCategories (LOWER(Name));

CREATE TABLE IF NOT EXISTS Suppliers (
    Id         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    Name       VARCHAR(120) NOT NULL CHECK (length(btrim(Name)) > 0),
    Phone      VARCHAR(30),
    Email      VARCHAR(150),
    Gstin      VARCHAR(15),
    Address    VARCHAR(300),
    Note       VARCHAR(300),
    IsArchived BOOLEAN      NOT NULL DEFAULT FALSE,
    Version    INT          NOT NULL DEFAULT 1,
    CreatedAt  TIMESTAMP    NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
    UpdatedAt  TIMESTAMP    NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_suppliers_name ON Suppliers (LOWER(Name)) WHERE NOT IsArchived;

CREATE TABLE IF NOT EXISTS Expenses (
    Id             UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    ExpenseDate    DATE          NOT NULL,
    CategoryId     UUID          NOT NULL REFERENCES ExpenseCategories (Id),
    SupplierId     UUID          REFERENCES Suppliers (Id),
    Amount         NUMERIC(12,2) NOT NULL CHECK (Amount > 0),
    Description    VARCHAR(300),                      -- remarks
    Reference      VARCHAR(60),                       -- supplier's bill / invoice number
    DueDate        DATE,                              -- pay by, when something is owed
    IdempotencyKey UUID          NOT NULL UNIQUE,     -- a double click saves one expense
    Version        INT           NOT NULL DEFAULT 1,
    CreatedBy      UUID,
    CreatedAt      TIMESTAMP     NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
    UpdatedAt      TIMESTAMP     NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
    VoidedAt       TIMESTAMP,
    VoidedBy       UUID,
    VoidReason     VARCHAR(300),
    CHECK ((VoidedAt IS NULL) = (VoidReason IS NULL))
);
CREATE INDEX IF NOT EXISTS ix_expenses_date ON Expenses (ExpenseDate DESC, CreatedAt DESC);
CREATE INDEX IF NOT EXISTS ix_expenses_supplier ON Expenses (SupplierId) WHERE SupplierId IS NOT NULL;

CREATE TABLE IF NOT EXISTS ExpensePayments (
    Id             UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    Kind           VARCHAR(10)   NOT NULL CHECK (Kind IN ('payment', 'advance')),
    ExpenseId      UUID          REFERENCES Expenses (Id),
    SupplierId     UUID          REFERENCES Suppliers (Id),
    Method         VARCHAR(10)   NOT NULL CHECK (Method IN ('cash', 'upi', 'bank', 'card', 'cheque', 'advance')),
    Amount         NUMERIC(12,2) NOT NULL CHECK (Amount > 0),
    PaidOn         DATE          NOT NULL,
    TransactionRef VARCHAR(60),                       -- UPI / bank reference, cheque number
    Note           VARCHAR(200),
    IdempotencyKey UUID          NOT NULL UNIQUE,
    CreatedBy      UUID,
    CreatedAt      TIMESTAMP     NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC'),
    VoidedAt       TIMESTAMP,
    VoidedBy       UUID,
    VoidReason     VARCHAR(300),
    CHECK (Kind <> 'payment' OR ExpenseId IS NOT NULL),
    CHECK (Kind <> 'advance' OR (ExpenseId IS NULL AND SupplierId IS NOT NULL AND Method <> 'advance')),
    CHECK (Method <> 'advance' OR SupplierId IS NOT NULL),
    CHECK ((VoidedAt IS NULL) = (VoidReason IS NULL))
);
CREATE INDEX IF NOT EXISTS ix_expensepayments_expense ON ExpensePayments (ExpenseId) WHERE ExpenseId IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_expensepayments_supplier ON ExpensePayments (SupplierId) WHERE SupplierId IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_expensepayments_paidon ON ExpensePayments (PaidOn);

-- Payments are a ledger: once written, only voiding may change them, and only once.
CREATE OR REPLACE FUNCTION expense_payment_immutable() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF (NEW.Kind, NEW.ExpenseId, NEW.SupplierId, NEW.Method, NEW.Amount, NEW.PaidOn, NEW.TransactionRef, NEW.Note,
        NEW.IdempotencyKey, NEW.CreatedBy, NEW.CreatedAt)
       IS DISTINCT FROM (OLD.Kind, OLD.ExpenseId, OLD.SupplierId, OLD.Method, OLD.Amount, OLD.PaidOn, OLD.TransactionRef, OLD.Note,
        OLD.IdempotencyKey, OLD.CreatedBy, OLD.CreatedAt)
       OR OLD.VoidedAt IS NOT NULL THEN
        RAISE EXCEPTION 'Expense payments cannot be changed; void and record again';
    END IF;
    RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS expensepayments_immutable ON ExpensePayments;
CREATE TRIGGER expensepayments_immutable BEFORE UPDATE ON ExpensePayments
    FOR EACH ROW EXECUTE FUNCTION expense_payment_immutable();

-- Admins who can see Reports can see Expenses too. The Super Admin can change it under Menu Access.
INSERT INTO MenuAccess (UserId, MenuKey, HasAccess)
SELECT UserId, 'expenses', TRUE
FROM MenuAccess
WHERE MenuKey = 'reports' AND HasAccess = TRUE
ON CONFLICT (UserId, MenuKey) DO NOTHING;
