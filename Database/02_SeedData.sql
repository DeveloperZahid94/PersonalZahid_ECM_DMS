-- ====================================================================
-- E-Commerce Clothing Brand - Seed Data
-- Database: PostgreSQL
-- Purpose: Sample data for testing and development
-- ====================================================================

-- ====================================================================
-- 1. INSERT USERS (Admin and Customers)
-- ====================================================================

-- Admin User
INSERT INTO Users (Id, Email, PasswordHash, FirstName, LastName, PhoneNumber, Role, IsActive)
VALUES
    ('550e8400-e29b-41d4-a716-446655440000', 'admin@clothingbrand.com', '$2a$11$abcdefghijklmnopqrstuvwxyz1234567890', 'Admin', 'User', '+1234567890', 'Admin', TRUE);

-- Customer Users
INSERT INTO Users (Id, Email, PasswordHash, FirstName, LastName, PhoneNumber, Role, IsActive)
VALUES
    ('660e8400-e29b-41d4-a716-446655440001', 'john.doe@example.com', '$2a$11$abcdefghijklmnopqrstuvwxyz1234567890', 'John', 'Doe', '+1234567891', 'Customer', TRUE),
    ('660e8400-e29b-41d4-a716-446655440002', 'jane.smith@example.com', '$2a$11$abcdefghijklmnopqrstuvwxyz1234567890', 'Jane', 'Smith', '+1234567892', 'Customer', TRUE),
    ('660e8400-e29b-41d4-a716-446655440003', 'mike.johnson@example.com', '$2a$11$abcdefghijklmnopqrstuvwxyz1234567890', 'Mike', 'Johnson', '+1234567893', 'Customer', TRUE);

-- ====================================================================
-- 2. INSERT CATEGORIES
-- ====================================================================

INSERT INTO Categories (Id, Name, Slug, Description, ImageUrl, ParentCategoryId, DisplayOrder, IsActive)
VALUES
    ('770e8400-e29b-41d4-a716-446655440001', 'Men', 'men', 'Men''s clothing collection', 'https://example.com/images/categories/men.jpg', NULL, 1, TRUE),
    ('770e8400-e29b-41d4-a716-446655440002', 'Women', 'women', 'Women''s clothing collection', 'https://example.com/images/categories/women.jpg', NULL, 2, TRUE),
    ('770e8400-e29b-41d4-a716-446655440003', 'Kids', 'kids', 'Kids clothing collection', 'https://example.com/images/categories/kids.jpg', NULL, 3, TRUE),
    ('770e8400-e29b-41d4-a716-446655440004', 'T-Shirts', 'men-tshirts', 'Men''s T-shirts', 'https://example.com/images/categories/men-tshirts.jpg', '770e8400-e29b-41d4-a716-446655440001', 1, TRUE),
    ('770e8400-e29b-41d4-a716-446655440005', 'Jeans', 'men-jeans', 'Men''s Jeans', 'https://example.com/images/categories/men-jeans.jpg', '770e8400-e29b-41d4-a716-446655440001', 2, TRUE),
    ('770e8400-e29b-41d4-a716-446655440006', 'Dresses', 'women-dresses', 'Women''s Dresses', 'https://example.com/images/categories/women-dresses.jpg', '770e8400-e29b-41d4-a716-446655440002', 1, TRUE),
    ('770e8400-e29b-41d4-a716-446655440007', 'Tops', 'women-tops', 'Women''s Tops', 'https://example.com/images/categories/women-tops.jpg', '770e8400-e29b-41d4-a716-446655440002', 2, TRUE);

-- ====================================================================
-- 3. INSERT PRODUCTS
-- ====================================================================

-- Men's Products
INSERT INTO Products (Id, Name, Slug, Description, ShortDescription, SKU, Price, CompareAtPrice, CategoryId, IsActive, IsFeatured, Stock, LowStockThreshold)
VALUES
    ('880e8400-e29b-41d4-a716-446655440001', 'Classic Cotton T-Shirt', 'classic-cotton-tshirt', 'Premium quality 100% cotton t-shirt. Perfect for everyday wear. Available in multiple colors and sizes.', 'Premium 100% cotton t-shirt', 'TSHIRT-001', 29.99, 39.99, '770e8400-e29b-41d4-a716-446655440004', TRUE, TRUE, 150, 10),
    ('880e8400-e29b-41d4-a716-446655440002', 'Slim Fit Jeans', 'slim-fit-jeans', 'Modern slim fit jeans made with premium denim. Comfortable stretch fabric for all-day wear.', 'Premium slim fit jeans', 'JEANS-001', 79.99, 99.99, '770e8400-e29b-41d4-a716-446655440005', TRUE, TRUE, 80, 10),
    ('880e8400-e29b-41d4-a716-446655440003', 'Graphic Print T-Shirt', 'graphic-print-tshirt', 'Trendy graphic print t-shirt. Made with soft cotton blend fabric. Eye-catching designs.', 'Trendy graphic print tee', 'TSHIRT-002', 34.99, 44.99, '770e8400-e29b-41d4-a716-446655440004', TRUE, FALSE, 120, 10),
    ('880e8400-e29b-41d4-a716-446655440004', 'Straight Leg Jeans', 'straight-leg-jeans', 'Classic straight leg jeans. Timeless style that never goes out of fashion.', 'Classic straight leg jeans', 'JEANS-002', 69.99, 89.99, '770e8400-e29b-41d4-a716-446655440005', TRUE, FALSE, 90, 10);

-- Women's Products
INSERT INTO Products (Id, Name, Slug, Description, ShortDescription, SKU, Price, CompareAtPrice, CategoryId, IsActive, IsFeatured, Stock, LowStockThreshold)
VALUES
    ('880e8400-e29b-41d4-a716-446655440005', 'Summer Floral Dress', 'summer-floral-dress', 'Beautiful floral print dress perfect for summer. Lightweight and breathable fabric.', 'Beautiful floral summer dress', 'DRESS-001', 89.99, 119.99, '770e8400-e29b-41d4-a716-446655440006', TRUE, TRUE, 60, 5),
    ('880e8400-e29b-41d4-a716-446655440006', 'Casual Cotton Top', 'casual-cotton-top', 'Comfortable cotton top for everyday wear. Available in multiple colors.', 'Comfortable casual top', 'TOP-001', 39.99, 49.99, '770e8400-e29b-41d4-a716-446655440007', TRUE, TRUE, 100, 10),
    ('880e8400-e29b-41d4-a716-446655440007', 'Evening Maxi Dress', 'evening-maxi-dress', 'Elegant maxi dress perfect for evening occasions. Flowing silhouette with premium fabric.', 'Elegant evening maxi dress', 'DRESS-002', 129.99, 159.99, '770e8400-e29b-41d4-a716-446655440006', TRUE, FALSE, 40, 5),
    ('880e8400-e29b-41d4-a716-446655440008', 'Striped Cotton Top', 'striped-cotton-top', 'Stylish striped cotton top. Modern design with comfortable fit.', 'Stylish striped top', 'TOP-002', 44.99, 54.99, '770e8400-e29b-41d4-a716-446655440007', TRUE, FALSE, 85, 10);

-- ====================================================================
-- 4. INSERT PRODUCT IMAGES
-- ====================================================================

-- Images for Classic Cotton T-Shirt
INSERT INTO ProductImages (ProductId, ImageUrl, AltText, DisplayOrder, IsPrimary)
VALUES
    ('880e8400-e29b-41d4-a716-446655440001', 'https://example.com/images/products/tshirt-001-1.jpg', 'Classic Cotton T-Shirt - Front View', 1, TRUE),
    ('880e8400-e29b-41d4-a716-446655440001', 'https://example.com/images/products/tshirt-001-2.jpg', 'Classic Cotton T-Shirt - Back View', 2, FALSE),
    ('880e8400-e29b-41d4-a716-446655440001', 'https://example.com/images/products/tshirt-001-3.jpg', 'Classic Cotton T-Shirt - Side View', 3, FALSE);

-- Images for Slim Fit Jeans
INSERT INTO ProductImages (ProductId, ImageUrl, AltText, DisplayOrder, IsPrimary)
VALUES
    ('880e8400-e29b-41d4-a716-446655440002', 'https://example.com/images/products/jeans-001-1.jpg', 'Slim Fit Jeans - Front View', 1, TRUE),
    ('880e8400-e29b-41d4-a716-446655440002', 'https://example.com/images/products/jeans-001-2.jpg', 'Slim Fit Jeans - Back View', 2, FALSE);

-- Images for Summer Floral Dress
INSERT INTO ProductImages (ProductId, ImageUrl, AltText, DisplayOrder, IsPrimary)
VALUES
    ('880e8400-e29b-41d4-a716-446655440005', 'https://example.com/images/products/dress-001-1.jpg', 'Summer Floral Dress - Front View', 1, TRUE),
    ('880e8400-e29b-41d4-a716-446655440005', 'https://example.com/images/products/dress-001-2.jpg', 'Summer Floral Dress - Back View', 2, FALSE),
    ('880e8400-e29b-41d4-a716-446655440005', 'https://example.com/images/products/dress-001-3.jpg', 'Summer Floral Dress - Detail View', 3, FALSE);

-- ====================================================================
-- 5. INSERT PRODUCT VARIANTS (Sizes and Colors)
-- ====================================================================

-- Variants for Classic Cotton T-Shirt
INSERT INTO ProductVariants (ProductId, Size, Color, SKU, Price, Stock, IsActive)
VALUES
    ('880e8400-e29b-41d4-a716-446655440001', 'S', 'Black', 'TSHIRT-001-S-BLK', 29.99, 30, TRUE),
    ('880e8400-e29b-41d4-a716-446655440001', 'M', 'Black', 'TSHIRT-001-M-BLK', 29.99, 40, TRUE),
    ('880e8400-e29b-41d4-a716-446655440001', 'L', 'Black', 'TSHIRT-001-L-BLK', 29.99, 35, TRUE),
    ('880e8400-e29b-41d4-a716-446655440001', 'S', 'White', 'TSHIRT-001-S-WHT', 29.99, 25, TRUE),
    ('880e8400-e29b-41d4-a716-446655440001', 'M', 'White', 'TSHIRT-001-M-WHT', 29.99, 45, TRUE),
    ('880e8400-e29b-41d4-a716-446655440001', 'L', 'White', 'TSHIRT-001-L-WHT', 29.99, 30, TRUE);

-- Variants for Slim Fit Jeans
INSERT INTO ProductVariants (ProductId, Size, Color, SKU, Price, Stock, IsActive)
VALUES
    ('880e8400-e29b-41d4-a716-446655440002', '30', 'Blue', 'JEANS-001-30-BLU', 79.99, 20, TRUE),
    ('880e8400-e29b-41d4-a716-446655440002', '32', 'Blue', 'JEANS-001-32-BLU', 79.99, 25, TRUE),
    ('880e8400-e29b-41d4-a716-446655440002', '34', 'Blue', 'JEANS-001-34-BLU', 79.99, 20, TRUE),
    ('880e8400-e29b-41d4-a716-446655440002', '36', 'Blue', 'JEANS-001-36-BLU', 79.99, 15, TRUE);

-- ====================================================================
-- 6. INSERT ADDRESSES
-- ====================================================================

INSERT INTO Addresses (Id, UserId, FullName, PhoneNumber, AddressLine1, AddressLine2, City, State, PostalCode, Country, IsDefault, AddressType)
VALUES
    ('990e8400-e29b-41d4-a716-446655440001', '660e8400-e29b-41d4-a716-446655440001', 'John Doe', '+1234567891', '123 Main Street', 'Apt 4B', 'New York', 'NY', '10001', 'USA', TRUE, 'Shipping'),
    ('990e8400-e29b-41d4-a716-446655440002', '660e8400-e29b-41d4-a716-446655440001', 'John Doe', '+1234567891', '123 Main Street', 'Apt 4B', 'New York', 'NY', '10001', 'USA', TRUE, 'Billing'),
    ('990e8400-e29b-41d4-a716-446655440003', '660e8400-e29b-41d4-a716-446655440002', 'Jane Smith', '+1234567892', '456 Oak Avenue', NULL, 'Los Angeles', 'CA', '90001', 'USA', TRUE, 'Shipping'),
    ('990e8400-e29b-41d4-a716-446655440004', '660e8400-e29b-41d4-a716-446655440003', 'Mike Johnson', '+1234567893', '789 Pine Road', 'Suite 100', 'Chicago', 'IL', '60601', 'USA', TRUE, 'Shipping');

-- ====================================================================
-- 7. INSERT SAMPLE ORDERS
-- ====================================================================

INSERT INTO Orders (Id, OrderNumber, CustomerId, OrderDate, Status, SubTotal, Tax, ShippingCost, TotalAmount, PaymentStatus, PaymentMethod, PaymentTransactionId, ShippingAddressId, Notes)
VALUES
    ('aa0e8400-e29b-41d4-a716-446655440001', 'ORD-20260118-A1B2', '660e8400-e29b-41d4-a716-446655440001', NOW() - INTERVAL '5 days', 'Delivered', 109.98, 9.90, 10.00, 129.88, 'Paid', 'Card', 'TXN-12345', '990e8400-e29b-41d4-a716-446655440001', 'Customer requested express delivery'),
    ('aa0e8400-e29b-41d4-a716-446655440002', 'ORD-20260118-C3D4', '660e8400-e29b-41d4-a716-446655440002', NOW() - INTERVAL '3 days', 'Shipped', 89.99, 8.10, 10.00, 108.09, 'Paid', 'UPI', 'TXN-12346', '990e8400-e29b-41d4-a716-446655440003', NULL),
    ('aa0e8400-e29b-41d4-a716-446655440003', 'ORD-20260118-E5F6', '660e8400-e29b-41d4-a716-446655440003', NOW() - INTERVAL '1 days', 'Pending', 174.97, 15.75, 10.00, 200.72, 'Pending', 'COD', NULL, '990e8400-e29b-41d4-a716-446655440004', 'Call before delivery');

-- ====================================================================
-- 8. INSERT ORDER ITEMS
-- ====================================================================

-- Order 1 Items
INSERT INTO OrderItems (OrderId, ProductId, ProductVariantId, ProductName, SKU, Quantity, UnitPrice, TotalPrice)
VALUES
    ('aa0e8400-e29b-41d4-a716-446655440001', '880e8400-e29b-41d4-a716-446655440001', NULL, 'Classic Cotton T-Shirt', 'TSHIRT-001', 2, 29.99, 59.98),
    ('aa0e8400-e29b-41d4-a716-446655440001', '880e8400-e29b-41d4-a716-446655440006', NULL, 'Casual Cotton Top', 'TOP-001', 1, 39.99, 39.99);

-- Order 2 Items
INSERT INTO OrderItems (OrderId, ProductId, ProductVariantId, ProductName, SKU, Quantity, UnitPrice, TotalPrice)
VALUES
    ('aa0e8400-e29b-41d4-a716-446655440002', '880e8400-e29b-41d4-a716-446655440005', NULL, 'Summer Floral Dress', 'DRESS-001', 1, 89.99, 89.99);

-- Order 3 Items
INSERT INTO OrderItems (OrderId, ProductId, ProductVariantId, ProductName, SKU, Quantity, UnitPrice, TotalPrice)
VALUES
    ('aa0e8400-e29b-41d4-a716-446655440003', '880e8400-e29b-41d4-a716-446655440001', NULL, 'Classic Cotton T-Shirt', 'TSHIRT-001', 1, 29.99, 29.99),
    ('aa0e8400-e29b-41d4-a716-446655440003', '880e8400-e29b-41d4-a716-446655440006', NULL, 'Casual Cotton Top', 'TOP-001', 1, 39.99, 39.99),
    ('aa0e8400-e29b-41d4-a716-446655440003', '880e8400-e29b-41d4-a716-446655440002', NULL, 'Slim Fit Jeans', 'JEANS-001', 1, 79.99, 79.99);

-- ====================================================================
-- 9. INSERT SHOPPING CARTS
-- ====================================================================

INSERT INTO ShoppingCarts (Id, UserId)
VALUES
    ('bb0e8400-e29b-41d4-a716-446655440001', '660e8400-e29b-41d4-a716-446655440001'),
    ('bb0e8400-e29b-41d4-a716-446655440002', '660e8400-e29b-41d4-a716-446655440002'),
    ('bb0e8400-e29b-41d4-a716-446655440003', '660e8400-e29b-41d4-a716-446655440003');

-- ====================================================================
-- 10. INSERT CART ITEMS
-- ====================================================================

-- Cart for John Doe
INSERT INTO CartItems (CartId, ProductId, ProductVariantId, Quantity)
VALUES
    ('bb0e8400-e29b-41d4-a716-446655440001', '880e8400-e29b-41d4-a716-446655440003', NULL, 2);

-- Cart for Jane Smith
INSERT INTO CartItems (CartId, ProductId, ProductVariantId, Quantity)
VALUES
    ('bb0e8400-e29b-41d4-a716-446655440002', '880e8400-e29b-41d4-a716-446655440007', NULL, 1),
    ('bb0e8400-e29b-41d4-a716-446655440002', '880e8400-e29b-41d4-a716-446655440008', NULL, 2);

-- ====================================================================
-- 11. INSERT REVIEWS
-- ====================================================================

INSERT INTO Reviews (ProductId, UserId, Rating, ReviewText, IsApproved)
VALUES
    ('880e8400-e29b-41d4-a716-446655440001', '660e8400-e29b-41d4-a716-446655440001', 5, 'Excellent quality t-shirt! Very comfortable and fits perfectly. Highly recommend!', TRUE),
    ('880e8400-e29b-41d4-a716-446655440001', '660e8400-e29b-41d4-a716-446655440002', 4, 'Good quality and nice fabric. The color is exactly as shown in the picture.', TRUE),
    ('880e8400-e29b-41d4-a716-446655440002', '660e8400-e29b-41d4-a716-446655440001', 5, 'Best jeans I''ve ever owned. Perfect fit and very comfortable.', TRUE),
    ('880e8400-e29b-41d4-a716-446655440005', '660e8400-e29b-41d4-a716-446655440002', 5, 'Beautiful dress! Perfect for summer. Got so many compliments.', TRUE),
    ('880e8400-e29b-41d4-a716-446655440006', '660e8400-e29b-41d4-a716-446655440003', 4, 'Nice top for everyday wear. Good quality cotton.', FALSE);

-- ====================================================================
-- 12. INSERT NOTIFICATIONS
-- ====================================================================

INSERT INTO Notifications (UserId, Title, Message, Type, IsRead, RelatedEntityType, RelatedEntityId, CreatedAt)
VALUES
    ('660e8400-e29b-41d4-a716-446655440001', 'Order Delivered', 'Your order #ORD-20260118-A1B2 has been delivered. Thank you for shopping with us!', 'OrderUpdate', TRUE, 'Order', 'aa0e8400-e29b-41d4-a716-446655440001', NOW() - INTERVAL '2 days'),
    ('660e8400-e29b-41d4-a716-446655440002', 'Order Shipped', 'Your order #ORD-20260118-C3D4 has been shipped. Your order is on its way!', 'OrderUpdate', FALSE, 'Order', 'aa0e8400-e29b-41d4-a716-446655440002', NOW() - INTERVAL '1 days'),
    ('660e8400-e29b-41d4-a716-446655440003', 'Order Confirmed', 'Your order #ORD-20260118-E5F6 has been confirmed and is being processed.', 'OrderUpdate', FALSE, 'Order', 'aa0e8400-e29b-41d4-a716-446655440003', NOW() - INTERVAL '12 hours'),
    ('660e8400-e29b-41d4-a716-446655440001', 'Review Submitted', 'Your review has been submitted and is pending approval.', 'Info', TRUE, 'Review', NULL, NOW() - INTERVAL '3 days');

-- ====================================================================
-- VERIFICATION QUERIES
-- ====================================================================

-- Count records in each table
SELECT 'Users' AS TableName, COUNT(*) AS RecordCount FROM Users
UNION ALL
SELECT 'Categories', COUNT(*) FROM Categories
UNION ALL
SELECT 'Products', COUNT(*) FROM Products
UNION ALL
SELECT 'ProductImages', COUNT(*) FROM ProductImages
UNION ALL
SELECT 'ProductVariants', COUNT(*) FROM ProductVariants
UNION ALL
SELECT 'Addresses', COUNT(*) FROM Addresses
UNION ALL
SELECT 'Orders', COUNT(*) FROM Orders
UNION ALL
SELECT 'OrderItems', COUNT(*) FROM OrderItems
UNION ALL
SELECT 'ShoppingCarts', COUNT(*) FROM ShoppingCarts
UNION ALL
SELECT 'CartItems', COUNT(*) FROM CartItems
UNION ALL
SELECT 'Reviews', COUNT(*) FROM Reviews
UNION ALL
SELECT 'Notifications', COUNT(*) FROM Notifications;

-- ====================================================================
-- SUCCESS MESSAGE
-- ====================================================================
DO $$
BEGIN
    RAISE NOTICE 'Seed data inserted successfully!';
    RAISE NOTICE 'Test Users: 1 Admin, 3 Customers';
    RAISE NOTICE 'Products: 8 products with images and variants';
    RAISE NOTICE 'Orders: 3 sample orders with different statuses';
    RAISE NOTICE 'Reviews: 5 product reviews';
    RAISE NOTICE 'Notifications: 4 sample notifications';
    RAISE NOTICE '';
    RAISE NOTICE 'TEST CREDENTIALS:';
    RAISE NOTICE 'Admin: admin@clothingbrand.com';
    RAISE NOTICE 'Customer 1: john.doe@example.com';
    RAISE NOTICE 'Customer 2: jane.smith@example.com';
    RAISE NOTICE 'Customer 3: mike.johnson@example.com';
    RAISE NOTICE '';
    RAISE NOTICE 'Note: All passwords are hashed. Use the API to login or test with header-based auth.';
END $$;
