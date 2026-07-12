# 🗺️ Database Structure Overview

Visual representation of the complete database schema for the E-Commerce Clothing Brand application.

---

## 📊 Entity Relationship Diagram (Text Format)

```
┌─────────────────────┐
│      Users          │
│─────────────────────│
│ Id (PK)             │───┐
│ Email (UQ)          │   │
│ PasswordHash        │   │
│ FirstName           │   │
│ LastName            │   │
│ PhoneNumber         │   │
│ Role                │   │
│ IsActive            │   │
│ CreatedAt           │   │
│ UpdatedAt           │   │
└─────────────────────┘   │
         │                │
         │ 1:N            │ 1:N
         │                │
         ▼                ▼
┌─────────────────────┐  ┌─────────────────────┐
│    ShoppingCarts    │  │     Addresses       │
│─────────────────────│  │─────────────────────│
│ Id (PK)             │  │ Id (PK)             │
│ UserId (FK)         │  │ UserId (FK)         │
│ CreatedAt           │  │ FullName            │
│ UpdatedAt           │  │ PhoneNumber         │
└─────────────────────┘  │ AddressLine1        │
         │                │ AddressLine2        │
         │ 1:N            │ City, State, Zip    │
         │                │ Country             │
         ▼                │ IsDefault           │
┌─────────────────────┐  │ AddressType         │
│     CartItems       │  │ CreatedAt           │
│─────────────────────│  │ UpdatedAt           │
│ Id (PK)             │  └─────────────────────┘
│ CartId (FK)         │           │
│ ProductId (FK)      │           │ N:1
│ ProductVariantId(FK)│           │
│ Quantity            │           ▼
│ CreatedAt           │  ┌─────────────────────┐
│ UpdatedAt           │  │       Orders        │
└─────────────────────┘  │─────────────────────│
                          │ Id (PK)             │
┌─────────────────────┐  │ OrderNumber (UQ)    │
│    Categories       │  │ CustomerId (FK)     │◄───────────┐
│─────────────────────│  │ OrderDate           │            │
│ Id (PK)             │  │ Status              │            │
│ Name                │  │ SubTotal            │            │
│ Slug (UQ)           │  │ Tax                 │            │
│ Description         │  │ ShippingCost        │            │
│ ImageUrl            │  │ TotalAmount         │            │
│ ParentCategoryId(FK)│  │ PaymentStatus       │            │
│ DisplayOrder        │  │ PaymentMethod       │            │
│ IsActive            │  │ TransactionId       │            │
│ CreatedAt           │  │ ShippingAddressId   │            │
│ UpdatedAt           │  │ Notes               │            │
└─────────────────────┘  │ CreatedAt           │            │
         │                │ UpdatedAt           │            │
         │ 1:N            └─────────────────────┘            │
         │                         │                          │
         ▼                         │ 1:N                     │
┌─────────────────────┐           ▼                          │
│      Products       │  ┌─────────────────────┐            │
│─────────────────────│  │    OrderItems       │            │
│ Id (PK)             │  │─────────────────────│            │
│ Name                │  │ Id (PK)             │            │
│ Slug (UQ)           │  │ OrderId (FK)        │            │
│ Description         │  │ ProductId (FK)      │            │
│ ShortDescription    │  │ ProductVariantId(FK)│            │
│ SKU (UQ)            │  │ ProductName         │            │
│ Price               │  │ SKU                 │            │
│ CompareAtPrice      │  │ Quantity            │            │
│ CategoryId (FK)     │  │ UnitPrice           │            │
│ IsActive            │  │ TotalPrice          │            │
│ IsFeatured          │  │ CreatedAt           │            │
│ Stock               │  └─────────────────────┘            │
│ LowStockThreshold   │                                      │
│ CreatedAt           │                                      │
│ UpdatedAt           │                                      │
└─────────────────────┘                                      │
    │           │                                            │
    │ 1:N       │ 1:N                                       │
    │           │                                            │
    ▼           ▼                                            │
┌─────────────────┐  ┌─────────────────────┐               │
│ ProductImages   │  │  ProductVariants    │               │
│─────────────────│  │─────────────────────│               │
│ Id (PK)         │  │ Id (PK)             │               │
│ ProductId (FK)  │  │ ProductId (FK)      │               │
│ ImageUrl        │  │ Size                │               │
│ AltText         │  │ Color               │               │
│ DisplayOrder    │  │ SKU (UQ)            │               │
│ IsPrimary       │  │ Price               │               │
│ CreatedAt       │  │ Stock               │               │
└─────────────────┘  │ IsActive            │               │
                      │ CreatedAt           │               │
                      │ UpdatedAt           │               │
                      └─────────────────────┘               │
                                                             │
┌─────────────────────┐                                     │
│       Reviews       │                                     │
│─────────────────────│                                     │
│ Id (PK)             │                                     │
│ ProductId (FK)      │─────────────────────────────────────┘
│ UserId (FK)         │─────────────────────────────────────┐
│ Rating (1-5)        │                                     │
│ ReviewText          │                                     │
│ IsApproved          │                                     │
│ AdminNotes          │                                     │
│ CreatedAt           │                                     │
│ UpdatedAt           │                                     │
└─────────────────────┘                                     │
                                                             │
┌─────────────────────┐                                     │
│   Notifications     │                                     │
│─────────────────────│                                     │
│ Id (PK)             │                                     │
│ UserId (FK)         │◄────────────────────────────────────┘
│ Title               │
│ Message             │
│ Type                │
│ IsRead              │
│ RelatedEntityType   │
│ RelatedEntityId     │
│ CreatedAt           │
└─────────────────────┘
```

---

## 🔗 Relationships Summary

### One-to-Many (1:N)

1. **Users → ShoppingCarts** (One user has one cart)
2. **Users → Addresses** (One user has many addresses)
3. **Users → Orders** (One user places many orders)
4. **Users → Reviews** (One user writes many reviews)
5. **Users → Notifications** (One user receives many notifications)
6. **Categories → Categories** (Parent-child hierarchy)
7. **Categories → Products** (One category contains many products)
8. **Products → ProductImages** (One product has many images)
9. **Products → ProductVariants** (One product has many variants)
10. **Products → CartItems** (One product in many carts)
11. **Products → OrderItems** (One product in many orders)
12. **Products → Reviews** (One product has many reviews)
13. **ShoppingCarts → CartItems** (One cart has many items)
14. **Orders → OrderItems** (One order has many line items)
15. **Addresses → Orders** (One address used in many orders)

### Many-to-One (N:1)

All the reverse relationships of the above.

---

## 📋 Table Categories

### 👤 User Management (2 tables)
- **Users** - User accounts and authentication
- **Addresses** - Customer shipping/billing addresses

### 🏷️ Product Catalog (5 tables)
- **Categories** - Product categorization
- **Products** - Product information
- **ProductImages** - Product photos
- **ProductVariants** - Size/color variations
- **Reviews** - Product ratings and feedback

### 🛒 Shopping Experience (2 tables)
- **ShoppingCarts** - User cart container
- **CartItems** - Items in cart

### 📦 Order Management (2 tables)
- **Orders** - Order headers
- **OrderItems** - Order line items

### 🔔 Communication (1 table)
- **Notifications** - User notifications

---

## 🔍 Key Fields by Purpose

### Identification
- **Primary Keys**: All tables use UUID
- **Unique Fields**: Email, Slug, SKU, OrderNumber

### Status Tracking
- **IsActive**: Users, Categories, Products, ProductVariants
- **OrderStatus**: Pending, Confirmed, Shipped, Delivered, Cancelled
- **PaymentStatus**: Pending, Paid, Failed, Refunded
- **IsApproved**: Reviews (admin approval)
- **IsRead**: Notifications

### Pricing & Money
- **Price**: Products, ProductVariants
- **CompareAtPrice**: Original price for discounts
- **SubTotal, Tax, ShippingCost, TotalAmount**: Orders
- **UnitPrice, TotalPrice**: OrderItems

### Stock Management
- **Stock**: Products, ProductVariants
- **LowStockThreshold**: Alert level for low inventory
- **Quantity**: CartItems, OrderItems

### Timestamps
- **CreatedAt**: All tables (when record created)
- **UpdatedAt**: Most tables (when record modified)
- **OrderDate**: When order placed

### Hierarchy & Ordering
- **ParentCategoryId**: Category hierarchy
- **DisplayOrder**: Categories, ProductImages
- **IsPrimary**: ProductImages (main photo)
- **IsFeatured**: Products (homepage display)

---

## 📊 Data Flow Diagrams

### Customer Shopping Flow

```
1. Browse Products
   ↓
   SELECT FROM Products
   JOIN Categories
   JOIN ProductImages (IsPrimary = TRUE)

2. View Product Details
   ↓
   SELECT FROM Products
   JOIN ProductImages
   JOIN ProductVariants
   JOIN Reviews (IsApproved = TRUE)
   + fn_GetProductAverageRating()
   + fn_GetProductReviewCount()

3. Add to Cart
   ↓
   sp_GetOrCreateCart(userId) → Get/Create ShoppingCarts
   INSERT INTO CartItems

4. View Cart
   ↓
   SELECT FROM ShoppingCarts
   JOIN CartItems
   JOIN Products

5. Place Order
   ↓
   sp_CreateOrder() → INSERT Orders
                    → INSERT OrderItems
                    → UPDATE Products (Stock)
                    → DELETE CartItems

6. Order Notification
   ↓
   sp_CreateNotification() → INSERT Notifications
```

### Admin Management Flow

```
1. Dashboard
   ↓
   sp_GetDashboardStats() → Aggregate queries

2. Manage Products
   ↓
   INSERT/UPDATE/DELETE Products
   INSERT/UPDATE ProductImages
   INSERT/UPDATE ProductVariants

3. Manage Orders
   ↓
   SELECT Orders with filters
   sp_UpdateOrderStatus() → UPDATE Orders
                          → INSERT Notifications (auto)

4. View Reports
   ↓
   sp_GetDailySalesReport()
   sp_GetProductSalesReport()
   sp_GetTopCustomers()
   sp_GetStockLevels()

5. Manage Reviews
   ↓
   SELECT Reviews WHERE IsApproved = FALSE
   UPDATE Reviews SET IsApproved = TRUE
```

---

## 🔐 Security Features

### Data Protection
- **Password Hashing**: PasswordHash field (BCrypt)
- **Soft Deletes**: IsActive flags preserve data
- **Audit Trail**: CreatedAt/UpdatedAt timestamps

### Referential Integrity
- **CASCADE Deletes**: Remove dependent data automatically
- **RESTRICT Deletes**: Prevent deletion of referenced data
- **Foreign Keys**: Enforce valid relationships

### Query Protection
- **Parameterized Queries**: All stored procedures use parameters
- **Role-Based Access**: Enforced at API level
- **Input Validation**: Check constraints on critical fields

---

## ⚡ Performance Optimizations

### Indexes (50+)

**Single Column:**
- Primary keys (automatic)
- Foreign keys
- Unique constraints (Email, Slug, SKU)
- Filter fields (IsActive, IsFeatured, Status)
- Date fields (CreatedAt, OrderDate)

**Composite:**
- (UserId, IsRead) on Notifications
- (ProductId, IsPrimary) on ProductImages
- (ProductId, DisplayOrder) on ProductImages

### Query Optimizations
- **Stored Procedures**: Reduce network roundtrips
- **Selective Columns**: Don't SELECT *
- **LIMIT/OFFSET**: Pagination in sp_GetProductListing
- **Aggregation**: Pre-calculated in stored procedures

### Database Settings
- **Connection Pooling**: Configured in API
- **Prepared Statements**: Dapper handles automatically
- **Async Operations**: All queries use async/await

---

## 📈 Scalability Considerations

### Horizontal Scaling
- **UUID Primary Keys**: No auto-increment conflicts
- **Stateless Design**: No session storage in DB
- **Read Replicas**: Possible with proper connection routing

### Vertical Scaling
- **Indexes**: Fast queries on large datasets
- **Partitioning**: Consider date-based partitioning for Orders
- **Archiving**: Move old orders to archive tables

### Caching Strategies
- **Product Catalog**: Cache category tree and featured products
- **User Sessions**: Cache cart contents
- **Dashboard Stats**: Cache for 5-15 minutes
- **Product Details**: Cache with invalidation on update

---

## 🧪 Testing Queries

### Verify Schema
```sql
-- Count all tables
SELECT COUNT(*) FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE';
-- Expected: 12

-- Check all foreign keys
SELECT COUNT(*) FROM information_schema.table_constraints
WHERE constraint_type = 'FOREIGN KEY' AND table_schema = 'public';
-- Expected: 15+

-- Check all indexes
SELECT COUNT(*) FROM pg_indexes WHERE schemaname = 'public';
-- Expected: 50+
```

### Test Relationships
```sql
-- Products with categories
SELECT p.Name, c.Name as Category
FROM Products p
JOIN Categories c ON p.CategoryId = c.Id
LIMIT 5;

-- Orders with customers
SELECT o.OrderNumber, u.Email, o.TotalAmount
FROM Orders o
JOIN Users u ON o.CustomerId = u.Id
LIMIT 5;

-- Products with average rating
SELECT p.Name, fn_GetProductAverageRating(p.Id) as AvgRating
FROM Products p
LIMIT 5;
```

---

## 📚 Related Documentation

- [README.md](README.md) - Complete setup guide
- [QUICK_START.md](QUICK_START.md) - Fast setup commands
- [CHANGELOG.md](CHANGELOG.md) - Detailed changelog
- [../Backend/ClothingBrand.API/ROLE_BASED_SETUP_GUIDE.md](../Backend/ClothingBrand.API/ROLE_BASED_SETUP_GUIDE.md) - API setup

---

**Schema Version**: 1.0
**Last Updated**: 2026-01-19
**Total Tables**: 12
**Total Stored Procedures**: 12
**Total Indexes**: 50+
