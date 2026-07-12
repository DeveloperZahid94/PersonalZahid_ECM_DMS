# 🗄️ Database Setup Guide

Complete PostgreSQL database setup for the E-Commerce Clothing Brand application.

---

## 📋 Prerequisites

- PostgreSQL 12 or higher installed
- pgAdmin or psql command-line tool
- Database connection details (host, port, username, password)

---

## 🚀 Setup Instructions

### Step 1: Create Database

```sql
CREATE DATABASE ECM;
```

### Step 2: Connect to Database

**Using psql:**
```bash
psql -U your_username -d ECM
```

**Using pgAdmin:**
- Open pgAdmin
- Connect to your PostgreSQL server
- Right-click on Databases → Create → Database
- Name: `ECM`

### Step 3: Run Scripts in Order

Execute the SQL scripts in the following order:

#### 1️⃣ Create Tables (Required)
```bash
psql -U your_username -d ECM -f 01_CreateTables.sql
```

**What it creates:**
- 12 tables: Users, Categories, Products, ProductImages, ProductVariants, Addresses, Orders, OrderItems, ShoppingCarts, CartItems, Reviews, Notifications
- All necessary indexes for performance
- UpdatedAt triggers for automatic timestamp updates

#### 2️⃣ Create Stored Procedures & Functions (Required)
```bash
psql -U your_username -d ECM -f sp_UDF.sql
```

**What it creates:**
- Product listing with pagination and filters
- Order creation with automatic stock updates
- Dashboard statistics
- Sales reports (daily, product-wise, category-wise)
- Customer reports (top customers, customer details)
- Inventory reports (stock levels)
- Review management functions (average rating, review count)
- Notification management
- Order status updates with automatic notifications
- Cart management

#### 3️⃣ Insert Seed Data (Optional - for testing)
```bash
psql -U your_username -d ECM -f 02_SeedData.sql
```

**What it inserts:**
- 1 Admin user
- 3 Customer users
- 7 Categories (Men, Women, Kids, and subcategories)
- 8 Products with variants
- Product images
- Sample addresses
- 3 Sample orders with different statuses
- Cart items
- 5 Product reviews
- 4 Notifications

---

## 📊 Database Schema

### Core Tables

#### Users
- Authentication and user management
- Roles: Admin, Customer
- Password hashing support

#### Categories
- Hierarchical category structure
- Parent-child relationships
- Display ordering

#### Products
- Product catalog with pricing
- Stock management
- Featured products flag
- Low stock threshold

#### ProductImages
- Multiple images per product
- Primary image designation
- Display ordering

#### ProductVariants
- Size and color variants
- Separate SKUs and stock per variant
- Individual pricing

#### Addresses
- Shipping and billing addresses
- Default address support
- User-linked addresses

#### Orders
- Complete order management
- Order status tracking (Pending, Confirmed, Shipped, Delivered, Cancelled)
- Payment status (Pending, Paid, Failed, Refunded)
- Multiple payment methods

#### OrderItems
- Order line items
- Product snapshots (name, SKU, price)
- Quantity tracking

#### ShoppingCarts
- One cart per user
- Persistent cart storage

#### CartItems
- Cart line items
- Variant support
- Quantity management

#### Reviews
- Product reviews and ratings (1-5)
- Admin approval workflow
- User-linked reviews

#### Notifications
- User notifications
- Related entity tracking
- Read/unread status
- Multiple notification types

---

## 🔧 Stored Procedures & Functions

### 1. sp_GetProductListing
Fetch products with pagination and filters.

**Parameters:**
- `p_category_id` - Filter by category (optional)
- `p_min_price` - Minimum price filter (optional)
- `p_max_price` - Maximum price filter (optional)
- `p_search_term` - Search in product names (optional)
- `p_is_featured` - Filter featured products (optional)
- `p_sort_by` - Sort field (default: 'created_at')
- `p_sort_order` - Sort direction (default: 'DESC')
- `p_page_number` - Page number (default: 1)
- `p_page_size` - Records per page (default: 20)

**Example:**
```sql
SELECT * FROM sp_GetProductListing(
    p_category_id := '770e8400-e29b-41d4-a716-446655440004',
    p_min_price := 20.00,
    p_max_price := 50.00,
    p_is_featured := TRUE,
    p_page_number := 1,
    p_page_size := 10
);
```

### 2. sp_CreateOrder
Create a new order with automatic stock updates.

**Parameters:**
- `p_customer_id` - Customer UUID
- `p_shipping_address_id` - Shipping address UUID
- `p_payment_method` - Payment method (Card, UPI, COD, Wallet)
- `p_items` - JSON array of order items
- `p_subtotal` - Subtotal amount
- `p_tax` - Tax amount
- `p_shipping_cost` - Shipping cost
- `p_total_amount` - Total amount

**Example:**
```sql
SELECT * FROM sp_CreateOrder(
    '660e8400-e29b-41d4-a716-446655440001',
    '990e8400-e29b-41d4-a716-446655440001',
    'Card',
    '[{"productId":"880e8400-e29b-41d4-a716-446655440001","productVariantId":null,"productName":"Classic Cotton T-Shirt","sku":"TSHIRT-001","quantity":2,"unitPrice":29.99,"totalPrice":59.98}]'::JSON,
    59.98,
    5.40,
    10.00,
    75.38
);
```

### 3. sp_GetDashboardStats
Get admin dashboard statistics.

**Returns:**
- Total orders
- Total revenue
- Pending orders
- Total customers
- Low stock products
- Today's orders
- Today's revenue

**Example:**
```sql
SELECT * FROM sp_GetDashboardStats();
```

### 4. sp_GetDailySalesReport
Daily sales report with date range.

**Parameters:**
- `p_start_date` - Start date (optional)
- `p_end_date` - End date (optional)

**Example:**
```sql
SELECT * FROM sp_GetDailySalesReport('2026-01-01', '2026-01-31');
```

### 5. sp_GetProductSalesReport
Product sales performance report.

**Parameters:**
- `p_start_date` - Start date (optional)
- `p_end_date` - End date (optional)

**Example:**
```sql
SELECT * FROM sp_GetProductSalesReport('2026-01-01', '2026-01-31');
```

### 6. sp_GetTopCustomers
Get top customers by spending.

**Parameters:**
- `p_limit` - Number of customers (default: 10)

**Example:**
```sql
SELECT * FROM sp_GetTopCustomers(20);
```

### 7. sp_GetStockLevels
Get inventory stock levels report.

**Example:**
```sql
SELECT * FROM sp_GetStockLevels();
```

### 8. fn_GetProductAverageRating
Get average rating for a product.

**Parameters:**
- `p_product_id` - Product UUID

**Example:**
```sql
SELECT fn_GetProductAverageRating('880e8400-e29b-41d4-a716-446655440001');
```

### 9. fn_GetProductReviewCount
Get review count for a product.

**Parameters:**
- `p_product_id` - Product UUID

**Example:**
```sql
SELECT fn_GetProductReviewCount('880e8400-e29b-41d4-a716-446655440001');
```

### 10. sp_CreateNotification
Create a notification for a user.

**Parameters:**
- `p_user_id` - User UUID
- `p_title` - Notification title
- `p_message` - Notification message
- `p_type` - Notification type (default: 'Info')
- `p_related_entity_type` - Entity type (Order, Product, Review)
- `p_related_entity_id` - Entity UUID

**Example:**
```sql
SELECT sp_CreateNotification(
    '660e8400-e29b-41d4-a716-446655440001',
    'Order Shipped',
    'Your order has been shipped!',
    'OrderUpdate',
    'Order',
    'aa0e8400-e29b-41d4-a716-446655440001'
);
```

### 11. sp_UpdateOrderStatus
Update order status and create notification automatically.

**Parameters:**
- `p_order_id` - Order UUID
- `p_status` - New status (Pending, Confirmed, Shipped, Delivered, Cancelled)
- `p_admin_notes` - Admin notes (optional)

**Example:**
```sql
SELECT sp_UpdateOrderStatus(
    'aa0e8400-e29b-41d4-a716-446655440001',
    'Shipped',
    'Shipped via FedEx - Tracking: 1234567890'
);
```

### 12. sp_GetOrCreateCart
Get existing cart or create new one for user.

**Parameters:**
- `p_user_id` - User UUID

**Example:**
```sql
SELECT sp_GetOrCreateCart('660e8400-e29b-41d4-a716-446655440001');
```

---

## 🧪 Test Data

After running the seed data script, you'll have:

### Test Users

| Email | Password | Role | User ID |
|-------|----------|------|---------|
| admin@ECM.com | (hashed) | Admin | 550e8400-e29b-41d4-a716-446655440000 |
| john.doe@example.com | (hashed) | Customer | 660e8400-e29b-41d4-a716-446655440001 |
| jane.smith@example.com | (hashed) | Customer | 660e8400-e29b-41d4-a716-446655440002 |
| mike.johnson@example.com | (hashed) | Customer | 660e8400-e29b-41d4-a716-446655440003 |

### Sample Products

- Classic Cotton T-Shirt ($29.99) - Men's T-Shirts
- Slim Fit Jeans ($79.99) - Men's Jeans
- Summer Floral Dress ($89.99) - Women's Dresses
- Casual Cotton Top ($39.99) - Women's Tops
- And 4 more products...

### Sample Orders

- Order 1: Delivered (2 items, $129.88)
- Order 2: Shipped (1 item, $108.09)
- Order 3: Pending (3 items, $200.72)

---

## 🔍 Useful Queries

### Check all tables
```sql
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public' ORDER BY table_name;
```

### Check all indexes
```sql
SELECT tablename, indexname FROM pg_indexes
WHERE schemaname = 'public' ORDER BY tablename, indexname;
```

### Check record counts
```sql
SELECT 'Users' AS TableName, COUNT(*) AS RecordCount FROM Users
UNION ALL
SELECT 'Products', COUNT(*) FROM Products
UNION ALL
SELECT 'Orders', COUNT(*) FROM Orders;
```

### Get low stock products
```sql
SELECT Name, SKU, Stock, LowStockThreshold
FROM Products
WHERE Stock <= LowStockThreshold
  AND IsActive = TRUE
ORDER BY Stock ASC;
```

### Get today's orders
```sql
SELECT OrderNumber, TotalAmount, Status, PaymentStatus
FROM Orders
WHERE DATE(OrderDate) = CURRENT_DATE;
```

### Get unread notifications for a user
```sql
SELECT Title, Message, Type, CreatedAt
FROM Notifications
WHERE UserId = '660e8400-e29b-41d4-a716-446655440001'
  AND IsRead = FALSE
ORDER BY CreatedAt DESC;
```

---

## 🔐 Connection String

Update your `appsettings.json` with the connection string:

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Host=localhost;Port=5432;Database=ECM;Username=your_username;Password=your_password"
  }
}
```

---

## ⚠️ Important Notes

1. **Password Hashing**: The seed data contains placeholder password hashes. In production, passwords should be properly hashed using BCrypt.

2. **UUIDs**: All IDs use UUID format. PostgreSQL's `gen_random_uuid()` function generates them automatically.

3. **Triggers**: UpdatedAt columns are automatically updated via triggers when records are modified.

4. **Indexes**: All critical columns have indexes for optimal query performance.

5. **Foreign Keys**: All foreign key relationships are defined with appropriate CASCADE or RESTRICT actions.

6. **Stock Management**: When orders are created using `sp_CreateOrder`, product stock is automatically decremented.

7. **Notifications**: Use `sp_UpdateOrderStatus` instead of direct UPDATE queries to automatically create notifications for customers.

---

## 🛠️ Maintenance

### Backup Database
```bash
pg_dump -U your_username ECM > backup_$(date +%Y%m%d_%H%M%S).sql
```

### Restore Database
```bash
psql -U your_username ECM < backup_20260118_120000.sql
```

### Reset Database (Clean Start)
```bash
# Drop and recreate database
psql -U your_username -c "DROP DATABASE IF EXISTS ECM;"
psql -U your_username -c "CREATE DATABASE ECM;"

# Run all scripts in order
psql -U your_username -d ECM -f 01_CreateTables.sql
psql -U your_username -d ECM -f sp_UDF.sql
psql -U your_username -d ECM -f 02_SeedData.sql
```

---

## 📞 Support

If you encounter any issues:
1. Check PostgreSQL logs for error messages
2. Verify all prerequisites are met
3. Ensure scripts are run in the correct order
4. Check connection string in appsettings.json

---

## ✅ Verification

After setup, verify everything works:

```sql
-- Check all tables exist
SELECT COUNT(*) FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE';
-- Should return: 12

-- Check stored procedures exist
SELECT COUNT(*) FROM pg_proc WHERE proname LIKE 'sp_%' OR proname LIKE 'fn_%';
-- Should return: 12

-- Check seed data (if loaded)
SELECT COUNT(*) FROM Users;
-- Should return: 4

SELECT COUNT(*) FROM Products;
-- Should return: 8

SELECT COUNT(*) FROM Orders;
-- Should return: 3
```

---

🎉 **Database setup complete!** Your e-commerce application is ready to run.
