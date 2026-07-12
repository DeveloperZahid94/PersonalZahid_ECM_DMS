# Database Changes - May 2026 Summary

## Overview
Complete list of database schema changes made in May 2026 for the E-Commerce Clothing Brand application.
All changes include "if exists fine, if not create" logic.

---

## 1. PAYMENT GATEWAY MANAGEMENT

### Table: `PaymentGateways`
**Status**: Create if not exists

| Column | Type | Notes |
|--------|------|-------|
| Id | UUID | Primary Key |
| Provider | VARCHAR(32) | 'razorpay', 'stripe', 'payu', etc. |
| DisplayName | VARCHAR(128) | Human-readable name |
| IsEnabled | BOOLEAN | Enable/disable gateway |
| IsDefault | BOOLEAN | Mark as default payment method |
| Mode | VARCHAR(8) | 'test' or 'live' |
| KeyId | VARCHAR(255) | Public key ID |
| KeySecret | TEXT | Encrypted secret key |
| WebhookSecret | TEXT | Optional webhook signing secret |
| Config | JSONB | Provider-specific configuration |
| CreatedAt | TIMESTAMP | Creation timestamp |
| UpdatedAt | TIMESTAMP | Last update timestamp |

**Indexes**:
- `UX_PaymentGateways_ProviderMode` - Unique (Provider, Mode)
- `UX_PaymentGateways_OneDefault` - Only one default allowed

---

## 2. PROMOTIONAL CODES

### Table: `ProductPromoCodes`
**Status**: Create if not exists

| Column | Type | Notes |
|--------|------|-------|
| Id | UUID | Primary Key |
| Code | VARCHAR(64) | Promo code (case-insensitive) |
| ProductId | UUID | FK to Products |
| DiscountType | VARCHAR(16) | 'percent' or 'amount' |
| DiscountValue | NUMERIC(10,2) | Discount value |
| IsActive | BOOLEAN | Active/inactive flag |
| StartDate | TIMESTAMP | Validity start date (optional) |
| EndDate | TIMESTAMP | Validity end date (optional) |
| CreatedAt | TIMESTAMP | Creation timestamp |
| UpdatedAt | TIMESTAMP | Last update timestamp |

**Indexes**:
- `UX_ProductPromoCodes_Code` - Unique lowercase code
- `IX_ProductPromoCodes_Product` - Product lookup

### Columns Added to Existing Tables

**BrandSettings**:
- `EnablePromoCodes` BOOLEAN - Feature flag for promo codes

**Orders**:
- `PromoCode` VARCHAR(64) - Applied promo code
- `DiscountAmount` NUMERIC(10,2) - Discount amount applied

---

## 3. TAX & GST SUPPORT

### Table: `TaxClasses`
**Status**: Create if not exists

| Column | Type | Notes |
|--------|------|-------|
| Id | UUID | Primary Key |
| Name | VARCHAR(100) | Tax class name (UNIQUE) |
| RatePercent | DECIMAL(5,2) | Tax rate percentage (0-100) |
| Description | VARCHAR(500) | Description |
| IsActive | BOOLEAN | Active flag |
| CreatedAt | TIMESTAMP | Creation timestamp |
| UpdatedAt | TIMESTAMP | Last update timestamp |

**Pre-seeded Classes**:
- GST 0% - Exempt goods
- GST 5% - Apparel under threshold
- GST 12% - Apparel above threshold
- GST 18% - Standard rate
- GST 28% - Luxury/sin goods

### Columns Added to Products Table

- `TaxClassId` UUID - FK to TaxClasses (nullable)
- `HsnCode` VARCHAR(20) - HSN/SAC code
- `IsTaxable` BOOLEAN - Enable/disable tax for product

**Index**: `idx_products_taxclass`

### Columns Added to OrderItems Table (Tax Snapshot)

| Column | Type | Purpose |
|--------|------|---------|
| TaxableAmount | DECIMAL(10,2) | Base amount subject to tax |
| TaxRate | DECIMAL(5,2) | Applied tax rate % |
| CgstAmount | DECIMAL(10,2) | Central GST amount |
| SgstAmount | DECIMAL(10,2) | State GST amount (intra-state) |
| IgstAmount | DECIMAL(10,2) | Integrated GST amount (inter-state) |
| TaxAmount | DECIMAL(10,2) | Total tax (CGST+SGST or IGST) |
| HsnCode | VARCHAR(20) | HSN code snapshot |

### Columns Added to BrandSettings Table

- `MerchantState` VARCHAR(100) - Merchant's home state
- `Gstin` VARCHAR(20) - GSTIN for GST registration

---

## 4. DELIVERY MANAGEMENT SYSTEM

### Columns Added to Orders Table

| Column | Type | Purpose |
|--------|------|---------|
| DeliveryStatus | VARCHAR(30) | Assigned, Accepted, PickedUp, InTransit, OutForDelivery, Delivered, etc. |
| DeliveryAgentId | UUID | FK to Users (delivery agent) |
| AssignedAt | TIMESTAMP | When delivery was assigned |
| ActualDeliveredAt | TIMESTAMP | When delivery was completed |

**Indexes**:
- `idx_orders_delivery_agent` - Agent lookup
- `idx_orders_delivery_status` - Status lookup

### Table: `DeliveryAssignments`
**Status**: Create if not exists

| Column | Type | Notes |
|--------|------|-------|
| Id | UUID | Primary Key |
| OrderId | UUID | FK to Orders (UNIQUE) |
| DeliveryAgentId | UUID | FK to Users |
| AssignedBy | UUID | FK to Users (admin) |
| Status | VARCHAR(30) | Assigned, Accepted, PickedUp, etc. |
| Priority | VARCHAR(20) | Normal, Urgent, Scheduled |
| EstimatedDeliveryDate | DATE | ETA |
| ActualDeliveryDate | DATE | Actual delivery date |
| Notes | TEXT | Additional notes |
| CreatedAt | TIMESTAMP | Creation timestamp |
| UpdatedAt | TIMESTAMP | Last update timestamp |

**Indexes**:
- `idx_delivery_assignments_agent`
- `idx_delivery_assignments_status`
- `idx_delivery_assignments_order`

### Table: `DeliveryStatusHistory`
**Status**: Create if not exists

**Purpose**: Audit trail for delivery status changes

| Column | Type | Notes |
|--------|------|-------|
| Id | UUID | Primary Key |
| DeliveryAssignmentId | UUID | FK to DeliveryAssignments |
| OrderId | UUID | FK to Orders |
| DeliveryAgentId | UUID | FK to Users |
| PreviousStatus | VARCHAR(30) | Previous status |
| NewStatus | VARCHAR(30) | New status |
| Notes | TEXT | Notes on status change |
| PhotoUrl | VARCHAR(500) | Delivery proof photo |
| Latitude | DECIMAL(10,8) | GPS latitude |
| Longitude | DECIMAL(11,8) | GPS longitude |
| RecipientName | VARCHAR(200) | Recipient name |
| RecipientSignature | VARCHAR(500) | Signature data |
| FailureReason | VARCHAR(200) | Reason if failed |
| CreatedAt | TIMESTAMP | Record timestamp |
| CreatedBy | UUID | FK to Users (who created record) |

**Indexes**:
- `idx_delivery_history_assignment`
- `idx_delivery_history_order`
- `idx_delivery_history_agent`

---

## 5. DELIVERY EARNINGS SYSTEM

### Table: `DeliveryEarningSettings`
**Status**: Create if not exists

**Purpose**: Configure delivery agent earning rates

| Column | Type | Default |
|--------|------|---------|
| Id | UUID | Primary Key |
| EarningPerDelivery | DECIMAL(10,2) | 50.00 |
| BonusForCOD | DECIMAL(10,2) | 10.00 |
| MinimumEarning | DECIMAL(10,2) | 20.00 |
| MaximumEarning | DECIMAL(10,2) | 500.00 |
| IsActive | BOOLEAN | TRUE |
| CreatedAt | TIMESTAMP | Current |
| UpdatedAt | TIMESTAMP | Current |

### Table: `DeliveryEarnings`
**Status**: Create if not exists

**Purpose**: Track individual delivery earnings

| Column | Type | Notes |
|--------|------|-------|
| Id | UUID | Primary Key |
| DeliveryAgentId | UUID | FK to Users |
| DeliveryAssignmentId | UUID | FK to DeliveryAssignments (UNIQUE) |
| Amount | DECIMAL(10,2) | Earning amount |
| EarningType | VARCHAR(50) | Delivery, Bonus, Penalty |
| Notes | TEXT | Notes |
| CreatedAt | TIMESTAMP | Creation timestamp |

**Additional Columns** (added later):
- `ClaimId` UUID - FK to EarningClaims
- `ClaimStatus` VARCHAR(30) - Unclaimed, Claimed, Paid

**Indexes**:
- `idx_delivery_earnings_agent`
- `idx_delivery_earnings_claim`

---

## 6. EARNING CLAIMS & PAYMENTS

### Columns Added to Users Table

| Column | Type | Purpose |
|--------|------|---------|
| PaymentMethod | VARCHAR(50) | UPI, Bank, Wallet |
| UPIId | VARCHAR(100) | UPI ID |
| BankAccountNumber | VARCHAR(50) | Bank account number |
| BankIFSC | VARCHAR(20) | IFSC code |
| BankName | VARCHAR(100) | Bank name |
| BankAccountHolderName | VARCHAR(200) | Account holder name |
| WalletProvider | VARCHAR(50) | Paytm, PhonePe, etc. |
| WalletNumber | VARCHAR(20) | Wallet phone number |

### Table: `EarningClaims`
**Status**: Create if not exists

**Purpose**: Track delivery agent earning claims and approvals

| Column | Type | Notes |
|--------|------|-------|
| Id | UUID | Primary Key |
| ClaimNumber | VARCHAR(20) | UNIQUE claim reference |
| DeliveryAgentId | UUID | FK to Users |
| ClaimAmount | DECIMAL(12,2) | Total claim amount |
| Status | VARCHAR(30) | Pending, Approved, Rejected, Processing, Paid, Cancelled |
| RequestedAt | TIMESTAMP | When agent submitted claim |
| AgentNotes | TEXT | Notes from agent |
| ApprovedAt | TIMESTAMP | When admin approved |
| ApprovedBy | UUID | FK to Users (approver) |
| ApprovalNotes | TEXT | Approval notes |
| RejectionReason | TEXT | If rejected, why |
| ProcessedAt | TIMESTAMP | When accounts processed |
| ProcessedBy | UUID | FK to Users (accounts) |
| PaymentMethod | VARCHAR(50) | How payment was made |
| TransactionId | VARCHAR(100) | Payment transaction ID |
| PaymentNotes | TEXT | Payment notes |
| CreatedAt | TIMESTAMP | Creation timestamp |
| UpdatedAt | TIMESTAMP | Last update timestamp |

**Indexes**:
- `idx_earning_claims_agent`
- `idx_earning_claims_status`
- `idx_earning_claims_number`

### Table: `ClaimStatusHistory`
**Status**: Create if not exists

**Purpose**: Audit trail for claim status changes

| Column | Type | Notes |
|--------|------|-------|
| Id | UUID | Primary Key |
| ClaimId | UUID | FK to EarningClaims |
| PreviousStatus | VARCHAR(30) | Previous status |
| NewStatus | VARCHAR(30) | New status |
| Notes | TEXT | Change notes |
| ChangedBy | UUID | FK to Users |
| ChangedAt | TIMESTAMP | Change timestamp |

### Table: `ClaimEarnings`
**Status**: Create if not exists

**Purpose**: Link individual earnings to claims

| Column | Type | Notes |
|--------|------|-------|
| Id | UUID | Primary Key |
| ClaimId | UUID | FK to EarningClaims |
| EarningId | UUID | FK to DeliveryEarnings (UNIQUE per claim) |
| Amount | DECIMAL(10,2) | Amount included in claim |

---

## 7. ORDER STATUS TIMESTAMPS

### Columns Added to Orders Table

| Column | Type | Purpose |
|--------|------|---------|
| ConfirmedAt | TIMESTAMP | When order was confirmed |
| ProcessingAt | TIMESTAMP | When order started processing |
| ShippedAt | TIMESTAMP | When order was shipped |
| DeliveredAt | TIMESTAMP | When order was delivered |
| CancelledAt | TIMESTAMP | When order was cancelled |

**Indexes**:
- `idx_orders_delivered_at` - Delivery date queries
- `idx_orders_shipped_at` - Shipping date queries

---

## 8. BANNERS & HOMEPAGE CONTENT

### Table: `Banners`
**Status**: Create if not exists

| Column | Type | Notes |
|--------|------|-------|
| Id | UUID | Primary Key |
| Title | VARCHAR(255) | Banner title |
| Subtitle | VARCHAR(255) | Banner subtitle |
| Description | TEXT | Banner description |
| ImageUrl | VARCHAR(500) | Banner image URL |
| ButtonText | VARCHAR(100) | CTA button text |
| ButtonLink | VARCHAR(255) | CTA button link |
| DisplayOrder | INT | Display sequence |
| IsActive | BOOLEAN | Active flag |
| CreatedAt | TIMESTAMP | Creation timestamp |
| UpdatedAt | TIMESTAMP | Last update timestamp |

**Indexes**:
- `idx_banners_active` - Active banners
- `idx_banners_order` - Display order

### Table: `BannerSettings`
**Status**: Create if not exists

| Column | Type | Default |
|--------|------|---------|
| Id | UUID | Primary Key |
| UseCarousel | BOOLEAN | FALSE |
| AutoPlayInterval | INT | 5000 (ms) |
| ShowIndicators | BOOLEAN | TRUE |
| ShowArrows | BOOLEAN | TRUE |
| UpdatedAt | TIMESTAMP | Current |

---

## 9. ERROR LOGGING & TRACKING

### Table: `errorlogs`
**Status**: Create if not exists

**Purpose**: Track application errors for debugging

| Column | Type | Notes |
|--------|------|-------|
| id | UUID | Primary Key |
| errortype | VARCHAR(200) | Exception type |
| errormessage | TEXT | Error message |
| stacktrace | TEXT | Full stack trace |
| endpoint | VARCHAR(500) | API endpoint |
| httpmethod | VARCHAR(10) | GET, POST, etc. |
| requestpath | VARCHAR(1000) | Full request path |
| requestbody | TEXT | Request body (sanitized) |
| querystring | TEXT | Query parameters |
| userid | UUID | User ID if authenticated |
| username | VARCHAR(200) | Username |
| ipaddress | VARCHAR(50) | Client IP |
| useragent | VARCHAR(500) | Browser/client info |
| source | VARCHAR(200) | Controller/Service |
| additionaldata | JSONB | Extra context |
| severity | VARCHAR(20) | Debug, Info, Warning, Error, Critical |
| isresolved | BOOLEAN | Resolved flag |
| resolvednote | TEXT | Resolution notes |
| resolvedby | VARCHAR(200) | Who resolved it |
| resolvedat | TIMESTAMP | When resolved |
| createdat | TIMESTAMP | Error timestamp |

**Indexes**:
- `idx_errorlogs_createdat` - Recent errors
- `idx_errorlogs_severity` - Filter by severity
- `idx_errorlogs_endpoint` - By endpoint
- `idx_errorlogs_isresolved` - Unresolved errors

---

## 10. SHOPPING CART ENHANCEMENTS

### Columns Added to CartItems Table

| Column | Type | Purpose |
|--------|------|---------|
| Size | VARCHAR(20) | Selected size |
| Color | VARCHAR(50) | Selected color |

**Index**: `idx_cart_items_size_color` - Variant lookup

---

## Migration Script Usage

### File: `05_May_2026_Migration_Complete.sql`

**How to Run**:
```sql
-- Connect to your database
psql -U username -d clothing_brand < 05_May_2026_Migration_Complete.sql

-- Or in pgAdmin:
-- 1. Open Query Tool
-- 2. Copy entire file content
-- 3. Execute (F5)
```

**Features**:
- ✅ Checks if table exists before creating
- ✅ Checks if column exists before adding
- ✅ Checks if index exists before creating
- ✅ Logs creation/skip status
- ✅ Seeds required data (tax classes, banner settings)
- ✅ Provides verification queries at end
- ✅ All in one atomic transaction

---

## Summary Statistics

| Category | Count |
|----------|-------|
| New Tables | 13 |
| Tables Modified | 8 |
| Columns Added | 50+ |
| Indexes Created | 30+ |
| New Features | Payment, Tax, Delivery, Earnings, Claims, Banners |

---

## Rollback Considerations

If needed, you can roll back by:

1. **Keep old schema** - The migration only adds, never deletes
2. **Disable features** - Set `IsActive = false` on new tables
3. **Archive data** - Keep in separate schema before rolling back
4. **Test first** - Always run on staging first

---

## Notes

- All UUIDs use PostgreSQL's `gen_random_uuid()`
- Timestamps use PostgreSQL's `CURRENT_TIMESTAMP`
- Sensitive data (KeySecret, passwords) encrypted at application level
- Foreign keys use `ON DELETE CASCADE/RESTRICT/SET NULL` appropriately
- All changes are idempotent - safe to run multiple times

