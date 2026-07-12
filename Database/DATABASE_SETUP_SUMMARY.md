# 📊 Database Setup Summary

## Database Information

**Database Name:** `ECM`
**Database Engine:** PostgreSQL 12+
**Total Tables:** 12
**Total Stored Procedures:** 12
**Total Indexes:** 50+

---

## ✅ Quick Setup (Recommended)

### Step 1: Create Database
```bash
psql -U postgres -c "CREATE DATABASE ECM;"
```

### Step 2: Run Smart Migration
```bash
cd Database
psql -U postgres -d ECM -f 01_IncrementalMigration.sql
```

### Step 3: Create Stored Procedures
```bash
psql -U postgres -d ECM -f sp_UDF.sql
```

### Step 4: Load Test Data (Optional)
```bash
psql -U postgres -d ECM -f 02_SeedData.sql
```

---

## 📁 Available Scripts

### 1. **00_CreateDatabase.sql**
- Helper script with database creation instructions
- Reference for database configuration

### 2. **01_IncrementalMigration.sql** ⭐ **RECOMMENDED**
- Smart migration that checks before creating
- Safe to run multiple times
- Won't drop existing data
- Perfect for production

### 3. **01_CreateTables.sql**
- Fresh installation (drops existing tables)
- Use for clean slate/development reset
- **WARNING:** Deletes all existing data!

### 4. **sp_UDF.sql**
- Creates all stored procedures and functions
- Safe to run multiple times (uses CREATE OR REPLACE)

### 5. **02_SeedData.sql**
- Test data for development
- 4 users, 8 products, 3 orders, reviews, notifications

---

## 🗃️ Database Schema

### Tables Created (12 Total)

1. **Users** - User accounts and authentication
2. **Categories** - Product categories (hierarchical)
3. **Products** - Product catalog with pricing and stock
4. **ProductImages** - Product photos (multiple per product)
5. **ProductVariants** - Size/color variations
6. **Addresses** - Customer shipping/billing addresses
7. **Orders** - Order management
8. **OrderItems** - Order line items
9. **ShoppingCarts** - User shopping carts
10. **CartItems** - Items in cart
11. **Reviews** - Product reviews with ratings (1-5)
12. **Notifications** - User notification system

---

## 🔧 Stored Procedures & Functions

1. `sp_GetProductListing()` - Product search with pagination
2. `sp_CreateOrder()` - Order creation with stock updates
3. `sp_GetDashboardStats()` - Admin dashboard statistics
4. `sp_GetDailySalesReport()` - Daily sales breakdown
5. `sp_GetProductSalesReport()` - Product performance
6. `sp_GetTopCustomers()` - Top customers by spending
7. `sp_GetStockLevels()` - Inventory stock report
8. `fn_GetProductAverageRating()` - Calculate average rating
9. `fn_GetProductReviewCount()` - Count approved reviews
10. `sp_CreateNotification()` - Create user notifications
11. `sp_UpdateOrderStatus()` - Update order + auto notify
12. `sp_GetOrCreateCart()` - Get or create user cart

---

## 🔗 Connection String

Update `Backend/ClothingBrand.API/appsettings.json`:

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Host=localhost;Port=5432;Database=ECM;Username=postgres;Password=your_password"
  }
}
```

**Current Configuration:**
```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Host=localhost;Port=5433;Database=ECM;Username=postgres;Password=ecm"
  }
}
```

---

## 📊 Verification Commands

### Check Database Exists
```sql
SELECT datname FROM pg_database WHERE datname = 'ECM';
```

### Check All Tables
```sql
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
ORDER BY table_name;
-- Should return 12 tables
```

### Check All Stored Procedures
```sql
SELECT proname FROM pg_proc
WHERE pronamespace = 'public'::regnamespace
  AND (proname LIKE 'sp_%' OR proname LIKE 'fn_%')
ORDER BY proname;
-- Should return 12 procedures/functions
```

### Check All Indexes
```sql
SELECT indexname FROM pg_indexes
WHERE schemaname = 'public'
ORDER BY indexname;
-- Should return 50+ indexes
```

### Check Sample Data (if loaded)
```sql
-- Users
SELECT COUNT(*) FROM Users; -- Expected: 4

-- Products
SELECT COUNT(*) FROM Products; -- Expected: 8

-- Orders
SELECT COUNT(*) FROM Orders; -- Expected: 3
```

---

## 🎯 Test User Credentials

After running seed data:

| Email | Role | User ID |
|-------|------|---------|
| admin@clothingbrand.com | Admin | 550e8400-e29b-41d4-a716-446655440000 |
| john.doe@example.com | Customer | 660e8400-e29b-41d4-a716-446655440001 |
| jane.smith@example.com | Customer | 660e8400-e29b-41d4-a716-446655440002 |
| mike.johnson@example.com | Customer | 660e8400-e29b-41d4-a716-446655440003 |

**Note:** Use header-based authentication for testing:
```bash
X-User-Id: 550e8400-e29b-41d4-a716-446655440000
X-User-Role: Admin
```

---

## 🚀 Next Steps

1. ✅ Database created and migrated
2. ✅ Stored procedures installed
3. ✅ Test data loaded (optional)
4. ⏭️ Start the API:
   ```bash
   cd Backend/ClothingBrand.API
   dotnet run
   ```
5. ⏭️ Test with Swagger: http://localhost:5000
6. ⏭️ Build frontend application

---

## 📚 Documentation

- [QUICK_START.md](QUICK_START.md) - Fast setup commands
- [SCRIPTS_GUIDE.md](SCRIPTS_GUIDE.md) - Detailed script guide
- [README.md](README.md) - Complete documentation
- [DATABASE_STRUCTURE.md](DATABASE_STRUCTURE.md) - Schema visualization
- [CHANGELOG.md](CHANGELOG.md) - Detailed changes

---

## 🔧 Troubleshooting

### Database Already Exists
```bash
# Drop and recreate
psql -U postgres -c "DROP DATABASE IF EXISTS ECM;"
psql -U postgres -c "CREATE DATABASE ECM;"
```

### Tables Already Exist
```bash
# Use incremental migration (safe)
psql -U postgres -d ECM -f 01_IncrementalMigration.sql
```

### Connection Failed
- Check PostgreSQL is running
- Verify port number (default: 5432, yours: 5433)
- Check username and password
- Ensure database "ECM" exists

### Permission Denied
```bash
# Grant permissions
psql -U postgres -d ECM -c "GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO your_user;"
```

---

## ✨ Features

✅ **Smart Migration** - Checks before creating
✅ **Comprehensive Schema** - 12 tables with relationships
✅ **Performance Optimized** - 50+ indexes
✅ **Business Logic** - 12 stored procedures
✅ **Test Data** - Ready-to-use sample data
✅ **Documentation** - Complete guides
✅ **Production Ready** - Safe deployment scripts

---

**Database Version:** 1.0
**Last Updated:** 2026-01-19
**Database Name:** ECM
