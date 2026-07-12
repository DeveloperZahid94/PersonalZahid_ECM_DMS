# Database Migration Checklist - May 2026

## Quick Verification Commands

Run these queries in PostgreSQL to verify all changes:

### 1. PAYMENT GATEWAYS
```sql
-- Should return 1 if table exists, 0 if missing
SELECT EXISTS(SELECT 1 FROM pg_tables WHERE tablename = 'paymentgateways') as PaymentGateways_Exists;

-- Show structure
SELECT column_name, data_type FROM information_schema.columns 
WHERE table_name = 'paymentgateways' ORDER BY ordinal_position;
```

### 2. PROMO CODES
```sql
-- Should return 1 if table exists
SELECT EXISTS(SELECT 1 FROM pg_tables WHERE tablename = 'productpromocodes') as PromoCode_Exists;

-- Check Orders table has promo columns
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'orders' AND column_name IN ('promocode', 'discountamount');

-- Should show 2 columns
SELECT column_name, data_type FROM information_schema.columns 
WHERE table_name = 'orders' AND column_name IN ('promocode', 'discountamount');
```

### 3. TAX & GST
```sql
-- Tax classes exist
SELECT EXISTS(SELECT 1 FROM pg_tables WHERE tablename = 'taxclasses') as TaxClasses_Exists;

-- Check seeded tax classes
SELECT COUNT(*) as TaxClassCount FROM TaxClasses;
-- Should return 5

-- Check Products table
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'products' AND column_name IN ('taxclassid', 'hsncode', 'istaxable');
-- Should show 3 columns

-- Check OrderItems tax columns
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'orderitems' AND column_name IN 
('taxableamount','taxrate','cgstamount','sgstamount','igstamount','taxamount','hsncode');
-- Should show 7 columns

-- Check BrandSettings
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'brandsettings' AND column_name IN ('merchantstate', 'gstin');
-- Should show 2 columns
```

### 4. DELIVERY SYSTEM
```sql
-- Delivery tables exist
SELECT EXISTS(SELECT 1 FROM pg_tables WHERE tablename = 'deliveryassignments') as DeliveryAssignments_Exists;
SELECT EXISTS(SELECT 1 FROM pg_tables WHERE tablename = 'deliverystatushistory') as DeliveryStatusHistory_Exists;

-- Check Orders delivery columns
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'orders' AND column_name IN 
('deliverystatus', 'deliveryagentid', 'assignedat', 'actualdeliveredat');
-- Should show 4 columns
```

### 5. DELIVERY EARNINGS
```sql
-- Earnings tables exist
SELECT EXISTS(SELECT 1 FROM pg_tables WHERE tablename = 'deliveryearningsettings') as Settings_Exists;
SELECT EXISTS(SELECT 1 FROM pg_tables WHERE tablename = 'deliveryearnings') as Earnings_Exists;

-- Check default settings
SELECT * FROM DeliveryEarningSettings;
-- Should show 1 row with defaults

-- Check DeliveryEarnings columns
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'deliveryearnings' AND column_name IN ('claimid', 'claimstatus');
-- Should show 2 columns
```

### 6. EARNING CLAIMS
```sql
-- Claims tables exist
SELECT EXISTS(SELECT 1 FROM pg_tables WHERE tablename = 'earningclaims') as Claims_Exists;
SELECT EXISTS(SELECT 1 FROM pg_tables WHERE tablename = 'claimstatushistory') as ClaimHistory_Exists;
SELECT EXISTS(SELECT 1 FROM pg_tables WHERE tablename = 'claimearnings') as ClaimEarnings_Exists;

-- Check Users payment columns
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'users' AND column_name IN 
('paymentmethod', 'upiid', 'bankaccountnumber', 'bankifsc', 'bankname', 
 'bankaccountholdername', 'walletprovider', 'walletnumber');
-- Should show 8 columns
```

### 7. ORDER STATUS TIMESTAMPS
```sql
-- Check timestamp columns
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'orders' AND column_name IN 
('confirmedat', 'processingat', 'shippedat', 'deliveredat', 'cancelledat');
-- Should show 5 columns
```

### 8. BANNERS
```sql
-- Banners tables exist
SELECT EXISTS(SELECT 1 FROM pg_tables WHERE tablename = 'banners') as Banners_Exists;
SELECT EXISTS(SELECT 1 FROM pg_tables WHERE tablename = 'bannersettings') as BannerSettings_Exists;

-- Check default settings
SELECT COUNT(*) as BannerSettings FROM BannerSettings;
-- Should be >= 1
```

### 9. ERROR LOGS
```sql
-- Error logs table exists
SELECT EXISTS(SELECT 1 FROM pg_tables WHERE tablename = 'errorlogs') as ErrorLogs_Exists;
```

### 10. CART ITEMS ENHANCEMENTS
```sql
-- Check Size & Color columns
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'cartitems' AND column_name IN ('size', 'color');
-- Should show 2 columns
```

---

## Master Checklist

### Tables ✅
- [ ] PaymentGateways
- [ ] ProductPromoCodes
- [ ] TaxClasses
- [ ] DeliveryAssignments
- [ ] DeliveryStatusHistory
- [ ] DeliveryEarningSettings
- [ ] DeliveryEarnings
- [ ] EarningClaims
- [ ] ClaimStatusHistory
- [ ] ClaimEarnings
- [ ] Banners
- [ ] BannerSettings
- [ ] ErrorLogs

### Columns Added ✅

**Orders Table**:
- [ ] PromoCode
- [ ] DiscountAmount
- [ ] DeliveryStatus
- [ ] DeliveryAgentId
- [ ] AssignedAt
- [ ] ActualDeliveredAt
- [ ] ConfirmedAt
- [ ] ProcessingAt
- [ ] ShippedAt
- [ ] DeliveredAt
- [ ] CancelledAt

**Products Table**:
- [ ] TaxClassId
- [ ] HsnCode
- [ ] IsTaxable

**OrderItems Table**:
- [ ] TaxableAmount
- [ ] TaxRate
- [ ] CgstAmount
- [ ] SgstAmount
- [ ] IgstAmount
- [ ] TaxAmount
- [ ] HsnCode

**Users Table**:
- [ ] PaymentMethod
- [ ] UPIId
- [ ] BankAccountNumber
- [ ] BankIFSC
- [ ] BankName
- [ ] BankAccountHolderName
- [ ] WalletProvider
- [ ] WalletNumber

**BrandSettings Table**:
- [ ] EnablePromoCodes
- [ ] MerchantState
- [ ] Gstin

**CartItems Table**:
- [ ] Size
- [ ] Color

**DeliveryEarnings Table**:
- [ ] ClaimId
- [ ] ClaimStatus

### Indexes ✅
- [ ] PaymentGateways - ProviderMode, OneDefault
- [ ] ProductPromoCodes - Code, Product
- [ ] TaxClasses - Active
- [ ] Products - TaxClass
- [ ] DeliveryAssignments - Agent, Status, Order
- [ ] DeliveryStatusHistory - Assignment, Order, Agent
- [ ] DeliveryEarnings - Agent, Claim
- [ ] EarningClaims - Agent, Status, ClaimNumber
- [ ] Orders - DeliveryAgent, DeliveryStatus, DeliveredAt, ShippedAt
- [ ] Banners - Active, DisplayOrder
- [ ] ErrorLogs - CreatedAt, Severity, Endpoint, IsResolved
- [ ] CartItems - Size, Color

### Data Seeding ✅
- [ ] TaxClasses - 5 standard GST rates seeded
- [ ] BannerSettings - 1 default record created
- [ ] DeliveryEarningSettings - 1 default record with rates

---

## Quick Fixes If Any Items Are Missing

### Option 1: Run Full Migration Script
```bash
psql -U postgres -d clothing_brand < 05_May_2026_Migration_Complete.sql
```

### Option 2: Run Specific Migration Files
If you want to run migrations separately:
```bash
# Order matters - run in this sequence:
1. create_payment_gateways.sql
2. create_promo_codes.sql
3. create_tax_classes.sql
4. create_delivery_tables.sql
5. add_delivery_earnings.sql
6. add_earning_claims.sql
7. add_order_status_timestamps.sql
8. create_banners_table.sql
9. 04_ErrorLogs.sql
10. 02_AddSizeColorToCartItems.sql
```

### Option 3: Manual Verification & Creation
For each missing table/column:
1. Check if exists
2. If missing, copy the relevant SQL from `MAY_2026_DB_CHANGES_SUMMARY.md`
3. Execute in your database client

---

## Performance Optimization Recommendations

```sql
-- Add these if you have large tables and want better performance:

-- For frequent payment queries
CREATE INDEX idx_paymentgateways_enabled ON PaymentGateways(IsEnabled);

-- For frequent delivery queries
CREATE INDEX idx_delivery_assignments_dates ON DeliveryAssignments(EstimatedDeliveryDate, ActualDeliveryDate);

-- For earnings reports
CREATE INDEX idx_delivery_earnings_dates ON DeliveryEarnings(CreatedAt DESC);

-- For claim queries
CREATE INDEX idx_earning_claims_dates ON EarningClaims(RequestedAt DESC);

-- For error analysis
CREATE INDEX idx_errorlogs_type_date ON errorlogs(errortype, createdat DESC);
```

---

## Verification Summary Report

```sql
-- Run this to get a complete summary:

SELECT 
    'Tables' as Type,
    COUNT(*) as Total
FROM pg_tables 
WHERE schemaname = 'public'

UNION ALL

SELECT 
    'Indexes',
    COUNT(*)
FROM pg_indexes 
WHERE schemaname = 'public'

UNION ALL

SELECT 
    'Columns (Orders)',
    COUNT(*)
FROM information_schema.columns 
WHERE table_name = 'orders'

UNION ALL

SELECT 
    'Columns (OrderItems)',
    COUNT(*)
FROM information_schema.columns 
WHERE table_name = 'orderitems'

UNION ALL

SELECT 
    'Columns (Products)',
    COUNT(*)
FROM information_schema.columns 
WHERE table_name = 'products'

UNION ALL

SELECT 
    'Columns (Users)',
    COUNT(*)
FROM information_schema.columns 
WHERE table_name = 'users';
```

---

## Support

If any migration fails:

1. **Check error message** - Note the exact error
2. **Verify prerequisites** - Ensure referenced tables exist
3. **Check permissions** - Ensure you have ALTER TABLE permissions
4. **Review dependencies** - Some tables depend on others being created first
5. **Backup before retry** - Always backup before re-running migrations

---

## Notes

- All migrations are **idempotent** (safe to run multiple times)
- Never run migrations against production without backup
- Test on staging database first
- Keep migration files for audit trail
- Document any custom changes you make
