-- ====================================================================
-- E-Commerce Clothing Brand - Database Schema
-- Database: PostgreSQL
-- Approach: Database-First with Stored Procedures
-- ====================================================================

-- Drop existing tables if exists (for clean setup)
DROP TABLE IF EXISTS Notifications CASCADE;
DROP TABLE IF EXISTS Reviews CASCADE;
DROP TABLE IF EXISTS CartItems CASCADE;
DROP TABLE IF EXISTS ShoppingCarts CASCADE;
DROP TABLE IF EXISTS OrderItems CASCADE;
DROP TABLE IF EXISTS Orders CASCADE;
DROP TABLE IF EXISTS Addresses CASCADE;
DROP TABLE IF EXISTS ProductVariants CASCADE;
DROP TABLE IF EXISTS ProductImages CASCADE;
DROP TABLE IF EXISTS Products CASCADE;
DROP TABLE IF EXISTS Categories CASCADE;
DROP TABLE IF EXISTS Users CASCADE;

-- ====================================================================
-- 1. USERS TABLE
-- ====================================================================
CREATE TABLE Users (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    Email VARCHAR(255) UNIQUE NOT NULL,
    PasswordHash VARCHAR(500) NOT NULL,
    FirstName VARCHAR(100) NOT NULL,
    LastName VARCHAR(100) NOT NULL,
    PhoneNumber VARCHAR(20),
    Role VARCHAR(20) NOT NULL DEFAULT 'Customer', -- Admin, Customer
    IsActive BOOLEAN DEFAULT TRUE,
    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for Users
CREATE INDEX idx_users_email ON Users(Email);
CREATE INDEX idx_users_role ON Users(Role);
CREATE INDEX idx_users_active ON Users(IsActive);

-- ====================================================================
-- 2. CATEGORIES TABLE
-- ====================================================================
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

-- Indexes for Categories
CREATE INDEX idx_categories_slug ON Categories(Slug);
CREATE INDEX idx_categories_parent ON Categories(ParentCategoryId);
CREATE INDEX idx_categories_active ON Categories(IsActive);
CREATE INDEX idx_categories_display_order ON Categories(DisplayOrder);

-- ====================================================================
-- 3. PRODUCTS TABLE
-- ====================================================================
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

-- Indexes for Products
CREATE INDEX idx_products_slug ON Products(Slug);
CREATE INDEX idx_products_sku ON Products(SKU);
CREATE INDEX idx_products_category ON Products(CategoryId);
CREATE INDEX idx_products_active ON Products(IsActive);
CREATE INDEX idx_products_featured ON Products(IsFeatured);
CREATE INDEX idx_products_price ON Products(Price);
CREATE INDEX idx_products_stock ON Products(Stock);
CREATE INDEX idx_products_created_at ON Products(CreatedAt DESC);

-- ====================================================================
-- 4. PRODUCT IMAGES TABLE
-- ====================================================================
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

-- Indexes for ProductImages
CREATE INDEX idx_product_images_product ON ProductImages(ProductId);
CREATE INDEX idx_product_images_primary ON ProductImages(ProductId, IsPrimary);
CREATE INDEX idx_product_images_display_order ON ProductImages(ProductId, DisplayOrder);

-- ====================================================================
-- 5. PRODUCT VARIANTS TABLE (Sizes, Colors)
-- ====================================================================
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

-- Indexes for ProductVariants
CREATE INDEX idx_product_variants_product ON ProductVariants(ProductId);
CREATE INDEX idx_product_variants_sku ON ProductVariants(SKU);
CREATE INDEX idx_product_variants_active ON ProductVariants(IsActive);

-- ====================================================================
-- 6. ADDRESSES TABLE
-- ====================================================================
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
    AddressType VARCHAR(20) DEFAULT 'Shipping', -- Shipping, Billing
    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE CASCADE
);

-- Indexes for Addresses
CREATE INDEX idx_addresses_user ON Addresses(UserId);
CREATE INDEX idx_addresses_default ON Addresses(UserId, IsDefault);

-- ====================================================================
-- 7. ORDERS TABLE
-- ====================================================================
CREATE TABLE Orders (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    OrderNumber VARCHAR(50) UNIQUE NOT NULL,
    CustomerId UUID NOT NULL,
    OrderDate TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    Status VARCHAR(20) NOT NULL DEFAULT 'Pending', -- Pending, Confirmed, Shipped, Delivered, Cancelled
    SubTotal DECIMAL(10, 2) NOT NULL CHECK (SubTotal >= 0),
    Tax DECIMAL(10, 2) DEFAULT 0 CHECK (Tax >= 0),
    ShippingCost DECIMAL(10, 2) DEFAULT 0 CHECK (ShippingCost >= 0),
    TotalAmount DECIMAL(10, 2) NOT NULL CHECK (TotalAmount >= 0),
    PaymentStatus VARCHAR(20) NOT NULL DEFAULT 'Pending', -- Pending, Paid, Failed, Refunded
    PaymentMethod VARCHAR(50), -- COD, Card, UPI, Wallet
    PaymentTransactionId VARCHAR(200),
    ShippingAddressId UUID NOT NULL,
    Notes TEXT,
    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (CustomerId) REFERENCES Users(Id) ON DELETE RESTRICT,
    FOREIGN KEY (ShippingAddressId) REFERENCES Addresses(Id) ON DELETE RESTRICT
);

-- Indexes for Orders
CREATE INDEX idx_orders_number ON Orders(OrderNumber);
CREATE INDEX idx_orders_customer ON Orders(CustomerId);
CREATE INDEX idx_orders_status ON Orders(Status);
CREATE INDEX idx_orders_payment_status ON Orders(PaymentStatus);
CREATE INDEX idx_orders_date ON Orders(OrderDate DESC);
CREATE INDEX idx_orders_created_at ON Orders(CreatedAt DESC);

-- ====================================================================
-- 8. ORDER ITEMS TABLE
-- ====================================================================
CREATE TABLE OrderItems (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    OrderId UUID NOT NULL,
    ProductId UUID NOT NULL,
    ProductVariantId UUID,
    ProductName VARCHAR(300) NOT NULL, -- Snapshot
    SKU VARCHAR(100) NOT NULL, -- Snapshot
    Quantity INT NOT NULL CHECK (Quantity > 0),
    UnitPrice DECIMAL(10, 2) NOT NULL CHECK (UnitPrice >= 0),
    TotalPrice DECIMAL(10, 2) NOT NULL CHECK (TotalPrice >= 0),
    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (OrderId) REFERENCES Orders(Id) ON DELETE CASCADE,
    FOREIGN KEY (ProductId) REFERENCES Products(Id) ON DELETE RESTRICT,
    FOREIGN KEY (ProductVariantId) REFERENCES ProductVariants(Id) ON DELETE SET NULL
);

-- Indexes for OrderItems
CREATE INDEX idx_order_items_order ON OrderItems(OrderId);
CREATE INDEX idx_order_items_product ON OrderItems(ProductId);

-- ====================================================================
-- 9. SHOPPING CARTS TABLE
-- ====================================================================
CREATE TABLE ShoppingCarts (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    UserId UUID UNIQUE NOT NULL,
    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE CASCADE
);

-- Indexes for ShoppingCarts
CREATE INDEX idx_shopping_carts_user ON ShoppingCarts(UserId);

-- ====================================================================
-- 10. CART ITEMS TABLE
-- ====================================================================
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

ALTER TABLE CartItems ADD COLUMN Size VARCHAR(20);
ALTER TABLE CartItems ADD COLUMN Color VARCHAR(50);
CREATE INDEX idx_cart_items_size_color ON CartItems(Size, Color);
-- Indexes for CartItems
CREATE INDEX idx_cart_items_cart ON CartItems(CartId);
CREATE INDEX idx_cart_items_product ON CartItems(ProductId);

-- ====================================================================
-- 11. REVIEWS TABLE
-- ====================================================================
CREATE TABLE Reviews (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ProductId UUID NOT NULL,
    UserId UUID NOT NULL,
    Rating INT NOT NULL CHECK (Rating >= 1 AND Rating <= 5),
    ReviewText TEXT,
    IsApproved BOOLEAN DEFAULT FALSE,
    IsVerifiedPurchase BOOLEAN DEFAULT FALSE,
    AdminNotes TEXT,
    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ProductId) REFERENCES Products(Id) ON DELETE CASCADE,
    FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE CASCADE
);

-- Indexes for Reviews
CREATE INDEX idx_reviews_product ON Reviews(ProductId);
CREATE INDEX idx_reviews_user ON Reviews(UserId);
CREATE INDEX idx_reviews_approved ON Reviews(IsApproved);
CREATE INDEX idx_reviews_rating ON Reviews(Rating);
CREATE INDEX idx_reviews_created_at ON Reviews(CreatedAt DESC);

-- ====================================================================
-- 12. NOTIFICATIONS TABLE
-- ====================================================================
CREATE TABLE Notifications (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    UserId UUID NOT NULL,
    Title VARCHAR(255) NOT NULL,
    Message TEXT NOT NULL,
    Type VARCHAR(50) DEFAULT 'Info', -- Info, Success, Warning, Error, OrderUpdate
    IsRead BOOLEAN DEFAULT FALSE,
    RelatedEntityType VARCHAR(50), -- Order, Product, Review
    RelatedEntityId UUID,
    CreatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (UserId) REFERENCES Users(Id) ON DELETE CASCADE
);

-- Indexes for Notifications
CREATE INDEX idx_notifications_user ON Notifications(UserId);
CREATE INDEX idx_notifications_unread ON Notifications(UserId, IsRead);
CREATE INDEX idx_notifications_type ON Notifications(Type);
CREATE INDEX idx_notifications_created_at ON Notifications(CreatedAt DESC);

-- ====================================================================
-- TRIGGER: Update UpdatedAt timestamp automatically
-- ====================================================================

-- Function to update UpdatedAt timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.UpdatedAt = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger to relevant tables
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON Users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_categories_updated_at BEFORE UPDATE ON Categories
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON Products
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_product_variants_updated_at BEFORE UPDATE ON ProductVariants
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_addresses_updated_at BEFORE UPDATE ON Addresses
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON Orders
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_shopping_carts_updated_at BEFORE UPDATE ON ShoppingCarts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_cart_items_updated_at BEFORE UPDATE ON CartItems
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_reviews_updated_at BEFORE UPDATE ON Reviews
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ====================================================================
-- VERIFICATION QUERIES
-- ====================================================================

-- List all tables
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public' ORDER BY table_name;

-- List all indexes
SELECT tablename, indexname FROM pg_indexes
WHERE schemaname = 'public' ORDER BY tablename, indexname;

-- ====================================================================
-- SUCCESS MESSAGE
-- ====================================================================
DO $$
BEGIN
    RAISE NOTICE 'Database schema created successfully!';
    RAISE NOTICE 'Tables created: 12 (Users, Categories, Products, ProductImages, ProductVariants, Addresses, Orders, OrderItems, ShoppingCarts, CartItems, Reviews, Notifications)';
    RAISE NOTICE 'Next step: Run sp_UDF.sql for stored procedures and functions';
END $$;
