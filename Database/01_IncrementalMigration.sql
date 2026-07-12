-- ====================================================================
-- E-Commerce Clothing Brand - Incremental Migration Script
-- Database: PostgreSQL
-- Purpose: Smart migration - creates missing tables/columns only
-- ====================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ====================================================================
-- HELPER FUNCTIONS FOR SMART MIGRATION
-- ====================================================================

CREATE OR REPLACE FUNCTION table_exists(tbl_name TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT FROM pg_tables
        WHERE schemaname = 'public' AND tablename = tbl_name
    );
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION column_exists(tbl_name TEXT, col_name TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = tbl_name
          AND column_name = col_name
    );
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION index_exists(idx_name TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT FROM pg_indexes
        WHERE schemaname = 'public' AND indexname = idx_name
    );
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION constraint_exists(constraint_name_param TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT FROM information_schema.table_constraints
        WHERE constraint_schema = 'public'
          AND constraint_type = 'FOREIGN KEY'
          AND table_constraints.constraint_name = constraint_name_param
    );
END;
$$ LANGUAGE plpgsql;

-- ====================================================================
-- MIGRATION SCRIPT
-- ====================================================================

DO $MIGRATION$
DECLARE
    v_table_count INT := 0;
    v_column_count INT := 0;
    v_index_count INT := 0;
BEGIN
    RAISE NOTICE '====================================================================';
    RAISE NOTICE 'Starting Database Migration...';
    RAISE NOTICE '====================================================================';

    -- ================================================================
    -- 1. USERS TABLE
    -- ================================================================
    IF NOT table_exists('Users') THEN
        CREATE TABLE Users (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            Email VARCHAR(255) UNIQUE NOT NULL,
            PasswordHash VARCHAR(500) NOT NULL,
            FirstName VARCHAR(100) NOT NULL,
            LastName VARCHAR(100) NOT NULL,
            PhoneNumber VARCHAR(20),
            Role VARCHAR(20) NOT NULL DEFAULT 'Customer',
            IsActive BOOLEAN DEFAULT TRUE,
            CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: Users';
    END IF;

    -- Create indexes for Users
    IF NOT index_exists('idx_users_email') THEN
        CREATE INDEX idx_users_email ON Users(Email);
        v_index_count := v_index_count + 1;
    END IF;
    IF NOT index_exists('idx_users_role') THEN
        CREATE INDEX idx_users_role ON Users(Role);
        v_index_count := v_index_count + 1;
    END IF;
    IF NOT index_exists('idx_users_active') THEN
        CREATE INDEX idx_users_active ON Users(IsActive);
        v_index_count := v_index_count + 1;
    END IF;

    -- ================================================================
    -- 2. CATEGORIES TABLE
    -- ================================================================
    IF NOT table_exists('Categories') THEN
        CREATE TABLE Categories (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            Name VARCHAR(200) NOT NULL,
            Slug VARCHAR(250) UNIQUE NOT NULL,
            Description TEXT,
            ImageUrl VARCHAR(500),
            ParentCategoryId UUID,
            DisplayOrder INT DEFAULT 0,
            IsActive BOOLEAN DEFAULT TRUE,
            CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (ParentCategoryId) REFERENCES Categories(Id) ON DELETE SET NULL
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: Categories';
    END IF;

    -- Indexes for Categories
    IF NOT index_exists('idx_categories_slug') THEN
        CREATE INDEX idx_categories_slug ON Categories(Slug);
        v_index_count := v_index_count + 1;
    END IF;
    IF NOT index_exists('idx_categories_parent') THEN
        CREATE INDEX idx_categories_parent ON Categories(ParentCategoryId);
        v_index_count := v_index_count + 1;
    END IF;
    IF NOT index_exists('idx_categories_active') THEN
        CREATE INDEX idx_categories_active ON Categories(IsActive);
        v_index_count := v_index_count + 1;
    END IF;
    IF NOT index_exists('idx_categories_display_order') THEN
        CREATE INDEX idx_categories_display_order ON Categories(DisplayOrder);
        v_index_count := v_index_count + 1;
    END IF;

    -- ================================================================
    -- 3. PRODUCTS TABLE
    -- ================================================================
    IF NOT table_exists('Products') THEN
        CREATE TABLE Products (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            Name VARCHAR(300) NOT NULL,
            Slug VARCHAR(350) UNIQUE NOT NULL,
            Description TEXT,
            ShortDescription VARCHAR(500),
            SKU VARCHAR(100) UNIQUE NOT NULL,
            Price DECIMAL(10, 2) NOT NULL CHECK (Price >= 0),
            CompareAtPrice DECIMAL(10, 2) CHECK (CompareAtPrice >= 0),
            CategoryId UUID NOT NULL,
            IsActive BOOLEAN DEFAULT TRUE,
            IsFeatured BOOLEAN DEFAULT FALSE,
            Stock INT DEFAULT 0 CHECK (Stock >= 0),
            LowStockThreshold INT DEFAULT 5,
            CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (CategoryId) REFERENCES Categories(Id) ON DELETE RESTRICT
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: Products';
    END IF;

    -- Indexes for Products
    IF NOT index_exists('idx_products_slug') THEN CREATE INDEX idx_products_slug ON Products(Slug); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_products_sku') THEN CREATE INDEX idx_products_sku ON Products(SKU); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_products_category') THEN CREATE INDEX idx_products_category ON Products(CategoryId); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_products_active') THEN CREATE INDEX idx_products_active ON Products(IsActive); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_products_featured') THEN CREATE INDEX idx_products_featured ON Products(IsFeatured); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_products_price') THEN CREATE INDEX idx_products_price ON Products(Price); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_products_stock') THEN CREATE INDEX idx_products_stock ON Products(Stock); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_products_created_at') THEN CREATE INDEX idx_products_created_at ON Products(CreatedAt DESC); v_index_count := v_index_count + 1; END IF;

    -- ================================================================
    -- 4. PRODUCT IMAGES TABLE
    -- ================================================================
    IF NOT table_exists('ProductImages') THEN
        CREATE TABLE ProductImages (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            ProductId UUID NOT NULL,
            ImageUrl VARCHAR(500) NOT NULL,
            AltText VARCHAR(200),
            DisplayOrder INT DEFAULT 0,
            IsPrimary BOOLEAN DEFAULT FALSE,
            CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (ProductId) REFERENCES Products(Id) ON DELETE CASCADE
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: ProductImages';
    END IF;

    IF NOT index_exists('idx_product_images_product') THEN CREATE INDEX idx_product_images_product ON ProductImages(ProductId); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_product_images_primary') THEN CREATE INDEX idx_product_images_primary ON ProductImages(ProductId, IsPrimary); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_product_images_display_order') THEN CREATE INDEX idx_product_images_display_order ON ProductImages(ProductId, DisplayOrder); v_index_count := v_index_count + 1; END IF;

    -- ================================================================
    -- 5. PRODUCT VARIANTS TABLE
    -- ================================================================
    IF NOT table_exists('ProductVariants') THEN
        CREATE TABLE ProductVariants (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            ProductId UUID NOT NULL,
            Size VARCHAR(20),
            Color VARCHAR(50),
            SKU VARCHAR(100) UNIQUE NOT NULL,
            Price DECIMAL(10, 2) CHECK (Price >= 0),
            Stock INT DEFAULT 0 CHECK (Stock >= 0),
            IsActive BOOLEAN DEFAULT TRUE,
            CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (ProductId) REFERENCES Products(Id) ON DELETE CASCADE
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: ProductVariants';
    END IF;

    IF NOT index_exists('idx_product_variants_product') THEN CREATE INDEX idx_product_variants_product ON ProductVariants(ProductId); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_product_variants_sku') THEN CREATE INDEX idx_product_variants_sku ON ProductVariants(SKU); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_product_variants_active') THEN CREATE INDEX idx_product_variants_active ON ProductVariants(IsActive); v_index_count := v_index_count + 1; END IF;

    -- ================================================================
    -- 6. ADDRESSES TABLE
    -- ================================================================
    IF NOT table_exists('Addresses') THEN
        CREATE TABLE Addresses (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            UserId UUID NOT NULL,
            FullName VARCHAR(200) NOT NULL,
            PhoneNumber VARCHAR(20) NOT NULL,
            AddressLine1 VARCHAR(300) NOT NULL,
            AddressLine2 VARCHAR(300),
            City VARCHAR(100) NOT NULL,
            State VARCHAR(100) NOT NULL,
            PostalCode VARCHAR(20) NOT NULL,
            Country VARCHAR(100) DEFAULT 'India',
            IsDefault BOOLEAN DEFAULT FALSE,
            AddressType VARCHAR(20) DEFAULT 'Shipping',
            CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE CASCADE
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: Addresses';
    END IF;

    IF NOT index_exists('idx_addresses_user') THEN CREATE INDEX idx_addresses_user ON Addresses(UserId); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_addresses_default') THEN CREATE INDEX idx_addresses_default ON Addresses(UserId, IsDefault); v_index_count := v_index_count + 1; END IF;

    -- ================================================================
    -- 7. ORDERS TABLE
    -- ================================================================
    IF NOT table_exists('Orders') THEN
        CREATE TABLE Orders (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            OrderNumber VARCHAR(50) UNIQUE NOT NULL,
            CustomerId UUID NOT NULL,
            OrderDate TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            Status VARCHAR(20) NOT NULL DEFAULT 'Pending',
            SubTotal DECIMAL(10, 2) NOT NULL CHECK (SubTotal >= 0),
            Tax DECIMAL(10, 2) DEFAULT 0 CHECK (Tax >= 0),
            ShippingCost DECIMAL(10, 2) DEFAULT 0 CHECK (ShippingCost >= 0),
            TotalAmount DECIMAL(10, 2) NOT NULL CHECK (TotalAmount >= 0),
            PaymentStatus VARCHAR(20) NOT NULL DEFAULT 'Pending',
            PaymentMethod VARCHAR(50),
            PaymentTransactionId VARCHAR(200),
            ShippingAddressId UUID NOT NULL,
            Notes TEXT,
            CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (CustomerId) REFERENCES Users(Id) ON DELETE RESTRICT,
            FOREIGN KEY (ShippingAddressId) REFERENCES Addresses(Id) ON DELETE RESTRICT
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: Orders';
    END IF;

    IF NOT index_exists('idx_orders_number') THEN CREATE INDEX idx_orders_number ON Orders(OrderNumber); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_orders_customer') THEN CREATE INDEX idx_orders_customer ON Orders(CustomerId); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_orders_status') THEN CREATE INDEX idx_orders_status ON Orders(Status); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_orders_payment_status') THEN CREATE INDEX idx_orders_payment_status ON Orders(PaymentStatus); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_orders_date') THEN CREATE INDEX idx_orders_date ON Orders(OrderDate DESC); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_orders_created_at') THEN CREATE INDEX idx_orders_created_at ON Orders(CreatedAt DESC); v_index_count := v_index_count + 1; END IF;

    -- ================================================================
    -- 8. ORDER ITEMS TABLE
    -- ================================================================
    IF NOT table_exists('OrderItems') THEN
        CREATE TABLE OrderItems (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            OrderId UUID NOT NULL,
            ProductId UUID NOT NULL,
            ProductVariantId UUID,
            ProductName VARCHAR(300) NOT NULL,
            SKU VARCHAR(100) NOT NULL,
            Quantity INT NOT NULL CHECK (Quantity > 0),
            UnitPrice DECIMAL(10, 2) NOT NULL CHECK (UnitPrice >= 0),
            TotalPrice DECIMAL(10, 2) NOT NULL CHECK (TotalPrice >= 0),
            CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (OrderId) REFERENCES Orders(Id) ON DELETE CASCADE,
            FOREIGN KEY (ProductId) REFERENCES Products(Id) ON DELETE RESTRICT,
            FOREIGN KEY (ProductVariantId) REFERENCES ProductVariants(Id) ON DELETE SET NULL
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: OrderItems';
    END IF;

    IF NOT index_exists('idx_order_items_order') THEN CREATE INDEX idx_order_items_order ON OrderItems(OrderId); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_order_items_product') THEN CREATE INDEX idx_order_items_product ON OrderItems(ProductId); v_index_count := v_index_count + 1; END IF;

    -- Snapshot the chosen size/color on the order line (the cart stores them as
    -- free-text strings; ProductVariantId is not always populated at checkout).
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orderitems' AND column_name = 'size') THEN
        ALTER TABLE OrderItems ADD COLUMN Size VARCHAR(20);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orderitems' AND column_name = 'color') THEN
        ALTER TABLE OrderItems ADD COLUMN Color VARCHAR(50);
    END IF;

    -- ================================================================
    -- 9. SHOPPING CARTS TABLE
    -- ================================================================
    IF NOT table_exists('ShoppingCarts') THEN
        CREATE TABLE ShoppingCarts (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            UserId UUID UNIQUE NOT NULL,
            CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE CASCADE
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: ShoppingCarts';
    END IF;

    IF NOT index_exists('idx_shopping_carts_user') THEN CREATE INDEX idx_shopping_carts_user ON ShoppingCarts(UserId); v_index_count := v_index_count + 1; END IF;

    -- ================================================================
    -- 10. CART ITEMS TABLE
    -- ================================================================
    IF NOT table_exists('CartItems') THEN
        CREATE TABLE CartItems (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            CartId UUID NOT NULL,
            ProductId UUID NOT NULL,
            ProductVariantId UUID,
            Quantity INT NOT NULL DEFAULT 1 CHECK (Quantity > 0),
            CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (CartId) REFERENCES ShoppingCarts(Id) ON DELETE CASCADE,
            FOREIGN KEY (ProductId) REFERENCES Products(Id) ON DELETE CASCADE,
            FOREIGN KEY (ProductVariantId) REFERENCES ProductVariants(Id) ON DELETE SET NULL
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: CartItems';
    END IF;

    IF NOT index_exists('idx_cart_items_cart') THEN CREATE INDEX idx_cart_items_cart ON CartItems(CartId); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_cart_items_product') THEN CREATE INDEX idx_cart_items_product ON CartItems(ProductId); v_index_count := v_index_count + 1; END IF;

    -- ================================================================
    -- 11. REVIEWS TABLE
    -- ================================================================
    IF NOT table_exists('Reviews') THEN
        CREATE TABLE Reviews (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            ProductId UUID NOT NULL,
            UserId UUID NOT NULL,
            Rating INT NOT NULL CHECK (Rating >= 1 AND Rating <= 5),
            ReviewText TEXT,
            IsApproved BOOLEAN DEFAULT FALSE,
            AdminNotes TEXT,
            CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (ProductId) REFERENCES Products(Id) ON DELETE CASCADE,
            FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE CASCADE
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: Reviews';
    END IF;

    IF NOT index_exists('idx_reviews_product') THEN CREATE INDEX idx_reviews_product ON Reviews(ProductId); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_reviews_user') THEN CREATE INDEX idx_reviews_user ON Reviews(UserId); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_reviews_approved') THEN CREATE INDEX idx_reviews_approved ON Reviews(IsApproved); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_reviews_rating') THEN CREATE INDEX idx_reviews_rating ON Reviews(Rating); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_reviews_created_at') THEN CREATE INDEX idx_reviews_created_at ON Reviews(CreatedAt DESC); v_index_count := v_index_count + 1; END IF;

    -- ================================================================
    -- 12. NOTIFICATIONS TABLE
    -- ================================================================
    IF NOT table_exists('Notifications') THEN
        CREATE TABLE Notifications (
            Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            UserId UUID NOT NULL,
            Title VARCHAR(255) NOT NULL,
            Message TEXT NOT NULL,
            Type VARCHAR(50) DEFAULT 'Info',
            IsRead BOOLEAN DEFAULT FALSE,
            RelatedEntityType VARCHAR(50),
            RelatedEntityId UUID,
            CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE CASCADE
        );
        v_table_count := v_table_count + 1;
        RAISE NOTICE '[✓] Created table: Notifications';
    END IF;

    IF NOT index_exists('idx_notifications_user') THEN CREATE INDEX idx_notifications_user ON Notifications(UserId); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_notifications_unread') THEN CREATE INDEX idx_notifications_unread ON Notifications(UserId, IsRead); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_notifications_type') THEN CREATE INDEX idx_notifications_type ON Notifications(Type); v_index_count := v_index_count + 1; END IF;
    IF NOT index_exists('idx_notifications_created_at') THEN CREATE INDEX idx_notifications_created_at ON Notifications(CreatedAt DESC); v_index_count := v_index_count + 1; END IF;

    -- ================================================================
    -- TRIGGERS: Update UpdatedAt timestamp automatically
    -- ================================================================
    IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at_column') THEN
        CREATE OR REPLACE FUNCTION update_updated_at_column()
        RETURNS TRIGGER AS $$
        BEGIN
            NEW.UpdatedAt = CURRENT_TIMESTAMP;
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
        RAISE NOTICE '[✓] Created function: update_updated_at_column()';
    END IF;

    -- Apply triggers to tables with UpdatedAt
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_users_updated_at') THEN
        CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON Users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_categories_updated_at') THEN
        CREATE TRIGGER update_categories_updated_at BEFORE UPDATE ON Categories FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_products_updated_at') THEN
        CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON Products FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_product_variants_updated_at') THEN
        CREATE TRIGGER update_product_variants_updated_at BEFORE UPDATE ON ProductVariants FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_addresses_updated_at') THEN
        CREATE TRIGGER update_addresses_updated_at BEFORE UPDATE ON Addresses FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_orders_updated_at') THEN
        CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON Orders FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_shopping_carts_updated_at') THEN
        CREATE TRIGGER update_shopping_carts_updated_at BEFORE UPDATE ON ShoppingCarts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_cart_items_updated_at') THEN
        CREATE TRIGGER update_cart_items_updated_at BEFORE UPDATE ON CartItems FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_reviews_updated_at') THEN
        CREATE TRIGGER update_reviews_updated_at BEFORE UPDATE ON Reviews FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;

    -- ================================================================
    -- SUMMARY
    -- ================================================================
    RAISE NOTICE '====================================================================';
    RAISE NOTICE 'Migration Summary:';
    RAISE NOTICE '  - Tables created: %', v_table_count;
    RAISE NOTICE '  - Indexes created: %', v_index_count;
    RAISE NOTICE '====================================================================';
    RAISE NOTICE 'Migration completed successfully!';
    RAISE NOTICE 'Next step: Run sp_UDF.sql for stored procedures and functions';
    RAISE NOTICE '====================================================================';

END $MIGRATION$;

-- Clean up helper functions (optional)
-- DROP FUNCTION IF EXISTS table_exists(TEXT);
-- DROP FUNCTION IF EXISTS column_exists(TEXT, TEXT);
-- DROP FUNCTION IF EXISTS index_exists(TEXT);
-- DROP FUNCTION IF EXISTS constraint_exists(TEXT);
