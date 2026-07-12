-- ====================================================================
-- MAY 2026 DATABASE MIGRATION - COMPLETE
-- Clothing Brand E-Commerce - PostgreSQL
-- Purpose: Check if tables/columns exist, create if missing
-- ====================================================================

DO $$
DECLARE
    v_table_count INT := 0;
    v_column_count INT := 0;
    v_index_count INT := 0;
BEGIN
    RAISE NOTICE '====================================================================';
    RAISE NOTICE 'Starting May 2026 Database Migration...';
    RAISE NOTICE '====================================================================';

-- ====================================================================
-- 1. PAYMENT GATEWAYS TABLE
-- ====================================================================
    IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'paymentgateways') THEN
        CREATE TABLE PaymentGateways (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            Provider VARCHAR(32) NOT NULL,
            DisplayName VARCHAR(128) NOT NULL,
            IsEnabled BOOLEAN NOT NULL DEFAULT false,
            IsDefault BOOLEAN NOT NULL DEFAULT false,
            Mode VARCHAR(8) NOT NULL DEFAULT 'test',
            KeyId VARCHAR(255) NOT NULL,
            KeySecret TEXT NOT NULL,
            WebhookSecret TEXT,
            Config JSONB NOT NULL DEFAULT '{}'::jsonb,
            CreatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UpdatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: PaymentGateways';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'ux_paymentgateways_providermode') THEN
        CREATE UNIQUE INDEX UX_PaymentGateways_ProviderMode ON PaymentGateways (Provider, Mode);
        v_index_count := v_index_count + 1;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'ux_paymentgateways_onedefault') THEN
        CREATE UNIQUE INDEX UX_PaymentGateways_OneDefault ON PaymentGateways ((true)) WHERE IsDefault = true;
        v_index_count := v_index_count + 1;
    END IF;

-- ====================================================================
-- 2. PROMO CODES TABLE
-- ====================================================================
    IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'productpromocodes') THEN
        CREATE TABLE ProductPromoCodes (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            Code VARCHAR(64) NOT NULL,
            ProductId UUID NOT NULL REFERENCES Products(Id) ON DELETE CASCADE,
            DiscountType VARCHAR(16) NOT NULL CHECK (DiscountType IN ('percent', 'amount')),
            DiscountValue NUMERIC(10,2) NOT NULL CHECK (DiscountValue > 0),
            IsActive BOOLEAN NOT NULL DEFAULT true,
            StartDate TIMESTAMP NULL,
            EndDate TIMESTAMP NULL,
            CreatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UpdatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: ProductPromoCodes';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'ux_productpromocodes_code') THEN
        CREATE UNIQUE INDEX UX_ProductPromoCodes_Code ON ProductPromoCodes (LOWER(Code));
        v_index_count := v_index_count + 1;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'ix_productpromocodes_product') THEN
        CREATE INDEX IX_ProductPromoCodes_Product ON ProductPromoCodes (ProductId);
        v_index_count := v_index_count + 1;
    END IF;

    -- Add promo columns to BrandSettings
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'brandsettings' AND column_name = 'enablepromocodes') THEN
        ALTER TABLE BrandSettings ADD COLUMN EnablePromoCodes BOOLEAN NOT NULL DEFAULT false;
        v_column_count := v_column_count + 1;
        RAISE NOTICE '[✓] Added EnablePromoCodes to BrandSettings';
    END IF;

    -- Add promo columns to Orders
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orders' AND column_name = 'promocode') THEN
        ALTER TABLE Orders ADD COLUMN PromoCode VARCHAR(64) NULL;
        v_column_count := v_column_count + 1;
        RAISE NOTICE '[✓] Added PromoCode to Orders';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orders' AND column_name = 'discountamount') THEN
        ALTER TABLE Orders ADD COLUMN DiscountAmount NUMERIC(10,2) NOT NULL DEFAULT 0;
        v_column_count := v_column_count + 1;
        RAISE NOTICE '[✓] Added DiscountAmount to Orders';
    END IF;

-- ====================================================================
-- 3. TAX CLASSES & GST SUPPORT
-- ====================================================================
    IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'taxclasses') THEN
        CREATE TABLE TaxClasses (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            Name VARCHAR(100) NOT NULL UNIQUE,
            RatePercent DECIMAL(5, 2) NOT NULL CHECK (RatePercent >= 0 AND RatePercent <= 100),
            Description VARCHAR(500),
            IsActive BOOLEAN DEFAULT TRUE,
            CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: TaxClasses';

        -- Seed default tax classes
        INSERT INTO TaxClasses (Name, RatePercent, Description, IsActive)
        VALUES 
            ('GST 0%', 0, 'Exempt / nil-rated goods', TRUE),
            ('GST 5%', 5, 'Apparel under threshold, essentials', TRUE),
            ('GST 12%', 12, 'Apparel above threshold, footwear under threshold', TRUE),
            ('GST 18%', 18, 'Standard rate (most goods/services)', TRUE),
            ('GST 28%', 28, 'Luxury / sin goods', TRUE);
        RAISE NOTICE '[✓] Seeded default tax classes';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_taxclasses_active') THEN
        CREATE INDEX idx_taxclasses_active ON TaxClasses(IsActive);
        v_index_count := v_index_count + 1;
    END IF;

    -- Add tax columns to Products
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'products' AND column_name = 'taxclassid') THEN
        ALTER TABLE Products ADD COLUMN TaxClassId UUID NULL REFERENCES TaxClasses(Id) ON DELETE SET NULL;
        v_column_count := v_column_count + 1;
        RAISE NOTICE '[✓] Added TaxClassId to Products';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_products_taxclass') THEN
        CREATE INDEX idx_products_taxclass ON Products(TaxClassId);
        v_index_count := v_index_count + 1;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'products' AND column_name = 'hsncode') THEN
        ALTER TABLE Products ADD COLUMN HsnCode VARCHAR(20) NULL;
        v_column_count := v_column_count + 1;
        RAISE NOTICE '[✓] Added HsnCode to Products';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'products' AND column_name = 'istaxable') THEN
        ALTER TABLE Products ADD COLUMN IsTaxable BOOLEAN NOT NULL DEFAULT TRUE;
        v_column_count := v_column_count + 1;
        RAISE NOTICE '[✓] Added IsTaxable to Products';
    END IF;

    -- Add GST columns to OrderItems
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orderitems' AND column_name = 'taxableamount') THEN
        ALTER TABLE OrderItems ADD COLUMN TaxableAmount DECIMAL(10, 2) NOT NULL DEFAULT 0;
        v_column_count := v_column_count + 1;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orderitems' AND column_name = 'taxrate') THEN
        ALTER TABLE OrderItems ADD COLUMN TaxRate DECIMAL(5, 2) NOT NULL DEFAULT 0;
        v_column_count := v_column_count + 1;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orderitems' AND column_name = 'cgstamount') THEN
        ALTER TABLE OrderItems ADD COLUMN CgstAmount DECIMAL(10, 2) NOT NULL DEFAULT 0;
        v_column_count := v_column_count + 1;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orderitems' AND column_name = 'sgstamount') THEN
        ALTER TABLE OrderItems ADD COLUMN SgstAmount DECIMAL(10, 2) NOT NULL DEFAULT 0;
        v_column_count := v_column_count + 1;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orderitems' AND column_name = 'igstamount') THEN
        ALTER TABLE OrderItems ADD COLUMN IgstAmount DECIMAL(10, 2) NOT NULL DEFAULT 0;
        v_column_count := v_column_count + 1;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orderitems' AND column_name = 'taxamount') THEN
        ALTER TABLE OrderItems ADD COLUMN TaxAmount DECIMAL(10, 2) NOT NULL DEFAULT 0;
        v_column_count := v_column_count + 1;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orderitems' AND column_name = 'hsncode') THEN
        ALTER TABLE OrderItems ADD COLUMN HsnCode VARCHAR(20) NULL;
        v_column_count := v_column_count + 1;
    END IF;

    RAISE NOTICE '[✓] Added all GST columns to OrderItems';

    -- Add merchant info to BrandSettings
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'brandsettings' AND column_name = 'merchantstate') THEN
        ALTER TABLE BrandSettings ADD COLUMN MerchantState VARCHAR(100) NULL;
        v_column_count := v_column_count + 1;
        RAISE NOTICE '[✓] Added MerchantState to BrandSettings';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'brandsettings' AND column_name = 'gstin') THEN
        ALTER TABLE BrandSettings ADD COLUMN Gstin VARCHAR(20) NULL;
        v_column_count := v_column_count + 1;
        RAISE NOTICE '[✓] Added Gstin to BrandSettings';
    END IF;

-- ====================================================================
-- 4. DELIVERY MANAGEMENT SYSTEM
-- ====================================================================
    -- Add delivery columns to Orders
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orders' AND column_name = 'deliverystatus') THEN
        ALTER TABLE Orders ADD COLUMN DeliveryStatus VARCHAR(30);
        v_column_count := v_column_count + 1;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orders' AND column_name = 'deliveryagentid') THEN
        ALTER TABLE Orders ADD COLUMN DeliveryAgentId UUID REFERENCES Users(Id) ON DELETE SET NULL;
        v_column_count := v_column_count + 1;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orders' AND column_name = 'assignedat') THEN
        ALTER TABLE Orders ADD COLUMN AssignedAt TIMESTAMP;
        v_column_count := v_column_count + 1;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orders' AND column_name = 'actualdeliveredat') THEN
        ALTER TABLE Orders ADD COLUMN ActualDeliveredAt TIMESTAMP;
        v_column_count := v_column_count + 1;
        RAISE NOTICE '[✓] Added delivery columns to Orders';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_orders_delivery_agent') THEN
        CREATE INDEX idx_orders_delivery_agent ON Orders(DeliveryAgentId);
        v_index_count := v_index_count + 1;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_orders_delivery_status') THEN
        CREATE INDEX idx_orders_delivery_status ON Orders(DeliveryStatus);
        v_index_count := v_index_count + 1;
    END IF;

    -- DeliveryAssignments table
    IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'deliveryassignments') THEN
        CREATE TABLE DeliveryAssignments (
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
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: DeliveryAssignments';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_delivery_assignments_agent') THEN
        CREATE INDEX idx_delivery_assignments_agent ON DeliveryAssignments(DeliveryAgentId);
        v_index_count := v_index_count + 1;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_delivery_assignments_status') THEN
        CREATE INDEX idx_delivery_assignments_status ON DeliveryAssignments(Status);
        v_index_count := v_index_count + 1;
    END IF;

    -- DeliveryStatusHistory table
    IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'deliverystatushistory') THEN
        CREATE TABLE DeliveryStatusHistory (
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
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: DeliveryStatusHistory';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_delivery_history_assignment') THEN
        CREATE INDEX idx_delivery_history_assignment ON DeliveryStatusHistory(DeliveryAssignmentId);
        v_index_count := v_index_count + 1;
    END IF;

-- ====================================================================
-- 5. DELIVERY EARNINGS SYSTEM
-- ====================================================================
    IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'deliveryearningsettings') THEN
        CREATE TABLE DeliveryEarningSettings (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            EarningPerDelivery DECIMAL(10, 2) NOT NULL DEFAULT 50.00,
            BonusForCOD DECIMAL(10, 2) NOT NULL DEFAULT 10.00,
            MinimumEarning DECIMAL(10, 2) NOT NULL DEFAULT 20.00,
            MaximumEarning DECIMAL(10, 2) NOT NULL DEFAULT 500.00,
            IsActive BOOLEAN NOT NULL DEFAULT TRUE,
            CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: DeliveryEarningSettings';

        -- Insert default settings
        INSERT INTO DeliveryEarningSettings (EarningPerDelivery, BonusForCOD, MinimumEarning, MaximumEarning, IsActive)
        VALUES (50.00, 10.00, 20.00, 500.00, TRUE);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'deliveryearnings') THEN
        CREATE TABLE DeliveryEarnings (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            DeliveryAgentId UUID NOT NULL REFERENCES Users(Id),
            DeliveryAssignmentId UUID NOT NULL REFERENCES DeliveryAssignments(Id),
            Amount DECIMAL(10, 2) NOT NULL,
            EarningType VARCHAR(50) NOT NULL DEFAULT 'Delivery',
            Notes TEXT,
            CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT unique_earning_assignment UNIQUE(DeliveryAssignmentId)
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: DeliveryEarnings';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_delivery_earnings_agent') THEN
        CREATE INDEX idx_delivery_earnings_agent ON DeliveryEarnings(DeliveryAgentId);
        v_index_count := v_index_count + 1;
    END IF;

-- ====================================================================
-- 6. EARNING CLAIMS SYSTEM
-- ====================================================================
    -- Add payment columns to Users
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'paymentmethod') THEN
        ALTER TABLE Users ADD COLUMN PaymentMethod VARCHAR(50);
        ALTER TABLE Users ADD COLUMN UPIId VARCHAR(100);
        ALTER TABLE Users ADD COLUMN BankAccountNumber VARCHAR(50);
        ALTER TABLE Users ADD COLUMN BankIFSC VARCHAR(20);
        ALTER TABLE Users ADD COLUMN BankName VARCHAR(100);
        ALTER TABLE Users ADD COLUMN BankAccountHolderName VARCHAR(200);
        ALTER TABLE Users ADD COLUMN WalletProvider VARCHAR(50);
        ALTER TABLE Users ADD COLUMN WalletNumber VARCHAR(20);
        v_column_count := v_column_count + 8;
        RAISE NOTICE '[✓] Added payment details columns to Users';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'earningclaims') THEN
        CREATE TABLE EarningClaims (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            ClaimNumber VARCHAR(20) NOT NULL UNIQUE,
            DeliveryAgentId UUID NOT NULL REFERENCES Users(Id),
            ClaimAmount DECIMAL(12, 2) NOT NULL,
            Status VARCHAR(30) NOT NULL DEFAULT 'Pending',
            RequestedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            AgentNotes TEXT,
            ApprovedAt TIMESTAMP,
            ApprovedBy UUID REFERENCES Users(Id),
            ApprovalNotes TEXT,
            RejectionReason TEXT,
            ProcessedAt TIMESTAMP,
            ProcessedBy UUID REFERENCES Users(Id),
            PaymentMethod VARCHAR(50),
            TransactionId VARCHAR(100),
            PaymentNotes TEXT,
            CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: EarningClaims';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_earning_claims_agent') THEN
        CREATE INDEX idx_earning_claims_agent ON EarningClaims(DeliveryAgentId);
        v_index_count := v_index_count + 1;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_earning_claims_status') THEN
        CREATE INDEX idx_earning_claims_status ON EarningClaims(Status);
        v_index_count := v_index_count + 1;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'claimstatushistory') THEN
        CREATE TABLE ClaimStatusHistory (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            ClaimId UUID NOT NULL REFERENCES EarningClaims(Id),
            PreviousStatus VARCHAR(30),
            NewStatus VARCHAR(30) NOT NULL,
            Notes TEXT,
            ChangedBy UUID NOT NULL REFERENCES Users(Id),
            ChangedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: ClaimStatusHistory';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'claimearnings') THEN
        CREATE TABLE ClaimEarnings (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            ClaimId UUID NOT NULL REFERENCES EarningClaims(Id),
            EarningId UUID NOT NULL REFERENCES DeliveryEarnings(Id),
            Amount DECIMAL(10, 2) NOT NULL,
            UNIQUE(ClaimId, EarningId)
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: ClaimEarnings';
    END IF;

    -- Add claim columns to DeliveryEarnings
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'deliveryearnings' AND column_name = 'claimid') THEN
        ALTER TABLE DeliveryEarnings ADD COLUMN ClaimId UUID REFERENCES EarningClaims(Id);
        ALTER TABLE DeliveryEarnings ADD COLUMN ClaimStatus VARCHAR(30) DEFAULT 'Unclaimed';
        v_column_count := v_column_count + 2;
        RAISE NOTICE '[✓] Added claim columns to DeliveryEarnings';
    END IF;

-- ====================================================================
-- 7. ORDER STATUS TIMESTAMPS
-- ====================================================================
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orders' AND column_name = 'confirmedat') THEN
        ALTER TABLE Orders ADD COLUMN ConfirmedAt TIMESTAMP;
        ALTER TABLE Orders ADD COLUMN ProcessingAt TIMESTAMP;
        ALTER TABLE Orders ADD COLUMN ShippedAt TIMESTAMP;
        ALTER TABLE Orders ADD COLUMN DeliveredAt TIMESTAMP;
        ALTER TABLE Orders ADD COLUMN CancelledAt TIMESTAMP;
        v_column_count := v_column_count + 5;
        RAISE NOTICE '[✓] Added order status timestamp columns';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_orders_delivered_at') THEN
        CREATE INDEX idx_orders_delivered_at ON Orders(DeliveredAt);
        CREATE INDEX idx_orders_shipped_at ON Orders(ShippedAt);
        v_index_count := v_index_count + 2;
    END IF;

-- ====================================================================
-- 8. BANNERS TABLE
-- ====================================================================
    IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'banners') THEN
        CREATE TABLE Banners (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            Title VARCHAR(255) NOT NULL,
            Subtitle VARCHAR(255),
            Description TEXT,
            ImageUrl VARCHAR(500) NOT NULL,
            ButtonText VARCHAR(100),
            ButtonLink VARCHAR(255),
            DisplayOrder INT DEFAULT 0,
            IsActive BOOLEAN DEFAULT TRUE,
            CreatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UpdatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: Banners';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'bannersettings') THEN
        CREATE TABLE BannerSettings (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            UseCarousel BOOLEAN DEFAULT FALSE,
            AutoPlayInterval INT DEFAULT 5000,
            ShowIndicators BOOLEAN DEFAULT TRUE,
            ShowArrows BOOLEAN DEFAULT TRUE,
            UpdatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: BannerSettings';

        -- Insert default banner settings
        INSERT INTO BannerSettings (Id, UseCarousel, AutoPlayInterval, ShowIndicators, ShowArrows, UpdatedAt)
        SELECT gen_random_uuid(), FALSE, 5000, TRUE, TRUE, CURRENT_TIMESTAMP
        WHERE NOT EXISTS (SELECT 1 FROM BannerSettings);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_banners_active') THEN
        CREATE INDEX idx_banners_active ON Banners(IsActive);
        CREATE INDEX idx_banners_order ON Banners(DisplayOrder);
        v_index_count := v_index_count + 2;
    END IF;

-- ====================================================================
-- 9. ERROR LOGS TABLE
-- ====================================================================
    IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE tablename = 'errorlogs') THEN
        CREATE TABLE errorlogs (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            errortype VARCHAR(200) NOT NULL,
            errormessage TEXT NOT NULL,
            stacktrace TEXT,
            endpoint VARCHAR(500),
            httpmethod VARCHAR(10),
            requestpath VARCHAR(1000),
            requestbody TEXT,
            querystring TEXT,
            userid UUID,
            username VARCHAR(200),
            ipaddress VARCHAR(50),
            useragent VARCHAR(500),
            source VARCHAR(200),
            additionaldata JSONB,
            severity VARCHAR(20) DEFAULT 'Error',
            isresolved BOOLEAN DEFAULT FALSE,
            resolvednote TEXT,
            resolvedby VARCHAR(200),
            resolvedat TIMESTAMP,
            createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: errorlogs';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_errorlogs_createdat') THEN
        CREATE INDEX idx_errorlogs_createdat ON errorlogs(createdat DESC);
        CREATE INDEX idx_errorlogs_severity ON errorlogs(severity);
        CREATE INDEX idx_errorlogs_endpoint ON errorlogs(endpoint);
        CREATE INDEX idx_errorlogs_isresolved ON errorlogs(isresolved);
        v_index_count := v_index_count + 4;
    END IF;

-- ====================================================================
-- 10. CART ITEMS - SIZE & COLOR SUPPORT
-- ====================================================================
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'cartitems' AND column_name = 'size') THEN
        ALTER TABLE CartItems ADD COLUMN Size VARCHAR(20);
        ALTER TABLE CartItems ADD COLUMN Color VARCHAR(50);
        v_column_count := v_column_count + 2;
        RAISE NOTICE '[✓] Added Size and Color columns to CartItems';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_cart_items_size_color') THEN
        CREATE INDEX idx_cart_items_size_color ON CartItems(Size, Color);
        v_index_count := v_index_count + 1;
    END IF;

-- ====================================================================
-- SUMMARY & COMPLETION
-- ====================================================================
    RAISE NOTICE '====================================================================';
    RAISE NOTICE 'Migration Complete!';
    RAISE NOTICE 'Tables Created: %', v_table_count;
    RAISE NOTICE 'Columns Added: %', v_column_count;
    RAISE NOTICE 'Indexes Created: %', v_index_count;
    RAISE NOTICE '====================================================================';

END $$;

-- ====================================================================
-- VERIFICATION QUERIES
-- ====================================================================

SELECT 'Migration Summary' as Check;
SELECT COUNT(*) as TotalTables FROM pg_tables WHERE schemaname = 'public';

-- Check PaymentGateways
SELECT 'PaymentGateways' as Table, EXISTS(SELECT 1 FROM pg_tables WHERE tablename = 'paymentgateways') as Exists;

-- Check Tax Tables
SELECT 'TaxClasses' as Table, EXISTS(SELECT 1 FROM pg_tables WHERE tablename = 'taxclasses') as Exists;
SELECT 'OrderItems Tax Columns' as Check, COUNT(*) as ColumnCount 
FROM information_schema.columns 
WHERE table_name = 'orderitems' AND column_name IN ('taxableamount','taxrate','cgstamount','sgstamount','igstamount','taxamount','hsncode');

-- Check Delivery Tables
SELECT 'DeliveryAssignments' as Table, EXISTS(SELECT 1 FROM pg_tables WHERE tablename = 'deliveryassignments') as Exists;
SELECT 'DeliveryEarnings' as Table, EXISTS(SELECT 1 FROM pg_tables WHERE tablename = 'deliveryearnings') as Exists;

-- Check Promo Codes
SELECT 'ProductPromoCodes' as Table, EXISTS(SELECT 1 FROM pg_tables WHERE tablename = 'productpromocodes') as Exists;

-- Check Earning Claims
SELECT 'EarningClaims' as Table, EXISTS(SELECT 1 FROM pg_tables WHERE tablename = 'earningclaims') as Exists;

-- Check Banners
SELECT 'Banners' as Table, EXISTS(SELECT 1 FROM pg_tables WHERE tablename = 'banners') as Exists;

-- Check Error Logs
SELECT 'ErrorLogs' as Table, EXISTS(SELECT 1 FROM pg_tables WHERE tablename = 'errorlogs') as Exists;

COMMIT;
