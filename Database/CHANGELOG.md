# 📝 Database Changelog

## Overview

Complete database structure for the E-Commerce Clothing Brand application.

---

## ✅ Tables Created (12 Total)

### 1. Users
- User authentication and management
- Fields: Id, Email, PasswordHash, FirstName, LastName, PhoneNumber, Role, IsActive, CreatedAt, UpdatedAt
- Roles: Admin, Customer
- Indexes: email, role, active status

### 2. Categories
- Product categorization with hierarchy
- Fields: Id, Name, Slug, Description, ImageUrl, ParentCategoryId, DisplayOrder, IsActive, CreatedAt, UpdatedAt
- Support for parent-child relationships
- Indexes: slug, parent category, active status, display order

### 3. Products
- Product catalog
- Fields: Id, Name, Slug, Description, ShortDescription, SKU, Price, CompareAtPrice, CategoryId, IsActive, IsFeatured, Stock, LowStockThreshold, CreatedAt, UpdatedAt
- Stock management with low stock alerts
- Indexes: slug, SKU, category, active status, featured, price, stock, created date

### 4. ProductImages
- Multiple images per product
- Fields: Id, ProductId, ImageUrl, AltText, DisplayOrder, IsPrimary, CreatedAt
- Primary image designation
- Indexes: product, primary image, display order

### 5. ProductVariants
- Product variations (size, color)
- Fields: Id, ProductId, Size, Color, SKU, Price, Stock, IsActive, CreatedAt, UpdatedAt
- Separate stock tracking per variant
- Indexes: product, SKU, active status

### 6. Addresses
- Customer shipping and billing addresses
- Fields: Id, UserId, FullName, PhoneNumber, AddressLine1, AddressLine2, City, State, PostalCode, Country, IsDefault, AddressType, CreatedAt, UpdatedAt
- Default address support
- Indexes: user, default address

### 7. Orders
- Order management
- Fields: Id, OrderNumber, CustomerId, OrderDate, Status, SubTotal, Tax, ShippingCost, TotalAmount, PaymentStatus, PaymentMethod, PaymentTransactionId, ShippingAddressId, Notes, CreatedAt, UpdatedAt
- Status: Pending, Confirmed, Shipped, Delivered, Cancelled
- Payment Status: Pending, Paid, Failed, Refunded
- Indexes: order number, customer, status, payment status, dates

### 8. OrderItems
- Order line items with product snapshots
- Fields: Id, OrderId, ProductId, ProductVariantId, ProductName, SKU, Quantity, UnitPrice, TotalPrice, CreatedAt
- Preserves product details at time of order
- Indexes: order, product

### 9. ShoppingCarts
- User shopping carts
- Fields: Id, UserId, CreatedAt, UpdatedAt
- One cart per user
- Indexes: user

### 10. CartItems
- Cart line items
- Fields: Id, CartId, ProductId, ProductVariantId, Quantity, CreatedAt, UpdatedAt
- Variant support
- Indexes: cart, product

### 11. Reviews
- Product reviews and ratings
- Fields: Id, ProductId, UserId, Rating, ReviewText, IsApproved, AdminNotes, CreatedAt, UpdatedAt
- Rating: 1-5 scale
- Admin approval workflow
- Indexes: product, user, approved status, rating, created date

### 12. Notifications
- User notification system
- Fields: Id, UserId, Title, Message, Type, IsRead, RelatedEntityType, RelatedEntityId, CreatedAt
- Types: Info, Success, Warning, Error, OrderUpdate
- Related entity tracking (Order, Product, Review)
- Indexes: user, unread, type, created date

---

## ✅ Stored Procedures & Functions (12 Total)

### 1. sp_GetProductListing
- **Purpose**: Product listing with pagination and filters
- **Parameters**: category_id, min_price, max_price, search_term, is_featured, sort_by, sort_order, page_number, page_size
- **Returns**: Paginated product list with category and primary image

### 2. sp_CreateOrder
- **Purpose**: Create order with automatic stock updates
- **Parameters**: customer_id, shipping_address_id, payment_method, items (JSON), subtotal, tax, shipping_cost, total_amount
- **Returns**: order_id, order_number
- **Side Effects**: Decrements product stock automatically

### 3. sp_GetDashboardStats
- **Purpose**: Admin dashboard statistics
- **Parameters**: None
- **Returns**: Total orders, revenue, pending orders, customers, low stock products, today's orders/revenue

### 4. sp_GetDailySalesReport
- **Purpose**: Daily sales report
- **Parameters**: start_date, end_date
- **Returns**: Daily breakdown of orders, revenue, average order value, total items

### 5. sp_GetProductSalesReport
- **Purpose**: Product sales performance
- **Parameters**: start_date, end_date
- **Returns**: Product-wise sales, quantity sold, revenue, average price, current stock

### 6. sp_GetTopCustomers
- **Purpose**: Top customers by spending
- **Parameters**: limit (default: 10)
- **Returns**: Customer details, total orders, total spent, average order value, last order date

### 7. sp_GetStockLevels
- **Purpose**: Inventory stock report
- **Parameters**: None
- **Returns**: Product stock levels, status (Out of Stock, Low Stock, In Stock), stock value

### 8. fn_GetProductAverageRating
- **Purpose**: Calculate product average rating
- **Parameters**: product_id
- **Returns**: Average rating (0-5, rounded to 2 decimals)

### 9. fn_GetProductReviewCount
- **Purpose**: Count approved reviews for product
- **Parameters**: product_id
- **Returns**: Review count

### 10. sp_CreateNotification
- **Purpose**: Create user notification
- **Parameters**: user_id, title, message, type, related_entity_type, related_entity_id
- **Returns**: notification_id

### 11. sp_UpdateOrderStatus
- **Purpose**: Update order status with automatic notification
- **Parameters**: order_id, status, admin_notes
- **Returns**: Boolean success
- **Side Effects**: Creates notification for customer automatically

### 12. sp_GetOrCreateCart
- **Purpose**: Get existing cart or create new one
- **Parameters**: user_id
- **Returns**: cart_id

---

## ✅ Triggers

### update_updated_at_column()
Applied to tables with UpdatedAt column:
- Users
- Categories
- Products
- ProductVariants
- Addresses
- Orders
- ShoppingCarts
- CartItems
- Reviews

**Function**: Automatically updates UpdatedAt timestamp on record modification

---

## ✅ Indexes Created

Total indexes: 50+

**High-Priority Indexes:**
- All primary keys (UUID)
- Foreign key relationships
- Search fields (email, slug, SKU)
- Filter fields (IsActive, IsFeatured, Status)
- Date fields for reporting
- Composite indexes for common queries (UserId + IsRead for notifications)

**Performance Optimizations:**
- Covering indexes for product listing
- Partial indexes for active records
- Multi-column indexes for complex filters

---

## 📊 Seed Data (Optional)

When 02_SeedData.sql is executed:

### Users (4)
- 1 Admin user
- 3 Customer users

### Categories (7)
- 3 Main categories (Men, Women, Kids)
- 4 Subcategories (T-Shirts, Jeans, Dresses, Tops)

### Products (8)
- 4 Men's products
- 4 Women's products
- With images and variants

### Product Images (8+)
- Multiple images per featured product
- Primary image designation

### Product Variants (10+)
- Size and color combinations
- Separate stock per variant

### Addresses (4)
- Shipping and billing addresses for test users

### Orders (3)
- Orders with different statuses (Delivered, Shipped, Pending)
- Different payment methods

### Order Items (6)
- Line items for all test orders

### Shopping Carts (3)
- Active carts with items

### Cart Items (3+)
- Items in customer carts

### Reviews (5)
- Mix of approved and pending reviews
- Various ratings (4-5 stars)

### Notifications (4)
- Order updates
- Review submissions
- Mix of read/unread

---

## 🔧 Schema Features

### Data Integrity
- Foreign key constraints on all relationships
- Check constraints on prices, quantities, ratings
- Unique constraints on email, slug, SKU, order number
- NOT NULL constraints on critical fields

### Soft Deletes
- IsActive flag on Users, Categories, Products, ProductVariants
- Allows data retention while hiding from queries

### Cascading Deletes
- ProductImages → Product (CASCADE)
- ProductVariants → Product (CASCADE)
- CartItems → Cart (CASCADE)
- OrderItems → Order (CASCADE)
- Notifications → User (CASCADE)
- Reviews → Product/User (CASCADE)

### Restrict Deletes
- Orders → Customer (RESTRICT - can't delete customer with orders)
- Orders → Address (RESTRICT - can't delete address used in orders)
- Products → Category (RESTRICT - can't delete category with products)

### Automatic Timestamps
- CreatedAt: Set on insert (DEFAULT CURRENT_TIMESTAMP)
- UpdatedAt: Set on update (via trigger)

### UUID Primary Keys
- All tables use UUID for primary keys
- Generated automatically via gen_random_uuid()
- Better for distributed systems and security

---

## 📈 Database Statistics

After running all scripts:

- **Tables**: 12
- **Stored Procedures/Functions**: 12
- **Triggers**: 9 (UpdatedAt triggers)
- **Indexes**: 50+
- **Foreign Keys**: 15+
- **Check Constraints**: 10+

---

## 🔐 Security Considerations

1. **Password Hashing**: Use BCrypt for password storage (handled by API)
2. **SQL Injection**: All stored procedures use parameterized queries
3. **Access Control**: Role-based access enforced at API level
4. **Data Privacy**: Personal information in separate tables with proper constraints

---

## 🚀 Performance Optimizations

1. **Indexes on all foreign keys**
2. **Composite indexes for complex queries**
3. **EXPLAIN ANALYZE recommended** for query tuning
4. **Stored procedures** reduce network roundtrips
5. **Proper data types** (UUID, TIMESTAMP, NUMERIC)
6. **Normalized structure** reduces data duplication

---

## 📝 Migration Notes

### From Clean Architecture Schema

If migrating from the old Clean Architecture schema:

1. **Backup existing data**
2. **Export critical data** (Users, Products, Orders)
3. **Drop old schema**
4. **Run new scripts**
5. **Import data** with proper ID mapping

### Breaking Changes

- All IDs changed to UUID format
- Table names updated (e.g., Customer → Users with Role field)
- New tables: Reviews, Notifications
- New indexes for performance
- Stored procedures replace some repository logic

---

## ✅ Verification Checklist

After running scripts:

- [ ] All 12 tables created
- [ ] All indexes created (check with `\di` in psql)
- [ ] All stored procedures created (check with `\df` in psql)
- [ ] All triggers created
- [ ] Seed data loaded (optional)
- [ ] Connection string updated in appsettings.json
- [ ] API connects successfully to database

---

## 📞 Troubleshooting

### Common Issues

**Issue**: "relation already exists"
- **Solution**: Drop existing tables or use DROP TABLE IF EXISTS

**Issue**: "permission denied"
- **Solution**: Ensure PostgreSQL user has CREATE privilege

**Issue**: "function does not exist"
- **Solution**: Run sp_UDF.sql to create stored procedures

**Issue**: "foreign key constraint"
- **Solution**: Ensure scripts run in correct order (tables before seed data)

---

## 🎯 Next Steps

1. ✅ Database schema created
2. ✅ Stored procedures created
3. ✅ Seed data loaded
4. ⏭️ Update API connection string
5. ⏭️ Run API and test endpoints
6. ⏭️ Test with Swagger UI
7. ⏭️ Build frontend application

---

Last Updated: 2026-01-19
Version: 1.0
Schema Revision: 001
