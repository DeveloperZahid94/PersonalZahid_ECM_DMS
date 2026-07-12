# 📚 Database Scripts Guide

Complete guide to all database scripts and when to use each one.

---

## 📁 Available Scripts

### 1. `00_CreateDatabase.sql`
**Purpose**: Database creation helper

**What it does:**
- Provides instructions for creating the `ECM` database
- Cannot auto-create (PostgreSQL limitation)

**When to use:**
- First time setup
- Reference for database creation command

**How to use:**
```bash
# Run manually:
CREATE DATABASE ECM;
```

---

### 2. `01_IncrementalMigration.sql` ⭐ **RECOMMENDED**
**Purpose**: Smart incremental migration

**What it does:**
- ✅ Checks if each table exists before creating
- ✅ Checks if each column exists before adding
- ✅ Checks if each index exists before creating
- ✅ Safe to run multiple times
- ✅ Won't drop existing data
- ✅ Shows detailed progress with NOTICE messages
- ✅ Creates helper functions for checking existence

**When to use:**
- **Production deployments** (safest option)
- **Updates to existing database** (adds missing tables/columns)
- **You're unsure if tables already exist**
- **CI/CD pipelines** (idempotent operations)
- **Team environments** (different database states)

**Features:**
```sql
-- Creates helper functions:
- table_exists(table_name)
- column_exists(table_name, column_name)
- index_exists(index_name)
- constraint_exists(constraint_name)

-- Then checks each element before creation:
IF NOT table_exists('Users') THEN
    CREATE TABLE Users (...);
    RAISE NOTICE '[✓] Created table: Users';
END IF;
```

**Output Example:**
```
[✓] Created table: Users
[✓] Created table: Categories
Table already exists: Products
[✓] Created index: idx_users_email
====================================================================
Migration Summary:
  - Tables created: 5
  - Indexes created: 23
====================================================================
```

**How to use:**
```bash
# Can run multiple times safely
psql -U postgres -d ECM -f 01_IncrementalMigration.sql
```

---

### 3. `01_CreateTables.sql`
**Purpose**: Fresh installation with clean slate

**What it does:**
- ⚠️ **DROPS all existing tables** (CASCADE)
- Creates all 12 tables from scratch
- Creates all indexes
- Creates all triggers
- Verification queries at the end

**When to use:**
- **First-time installation** (no existing data)
- **Development reset** (start fresh)
- **Testing environments** (clean slate for tests)
- **You want to wipe and recreate everything**

**Warning:**
```sql
-- DESTRUCTIVE! Drops everything first:
DROP TABLE IF EXISTS Notifications CASCADE;
DROP TABLE IF EXISTS Reviews CASCADE;
DROP TABLE IF EXISTS CartItems CASCADE;
-- ... drops all 12 tables
```

**How to use:**
```bash
# WARNING: Deletes all existing data!
psql -U postgres -d ECM -f 01_CreateTables.sql
```

---

### 4. `sp_UDF.sql`
**Purpose**: Stored procedures and functions

**What it does:**
- Creates 12 stored procedures and functions
- Product listing with filters
- Order creation with stock management
- Dashboard statistics
- Sales reports (daily, product, customer)
- Inventory reports
- Review calculations
- Notification management
- Cart management

**When to use:**
- **After creating tables** (either method)
- **Updating stored procedures** (safe to run multiple times)

**Features:**
- Uses `CREATE OR REPLACE` (safe to rerun)
- Won't affect existing data
- Updates procedure logic if changed

**How to use:**
```bash
# Safe to run multiple times
psql -U postgres -d ECM -f sp_UDF.sql
```

**Stored Procedures Created:**
1. `sp_GetProductListing()` - Product search with pagination
2. `sp_CreateOrder()` - Order creation with stock updates
3. `sp_GetDashboardStats()` - Admin dashboard data
4. `sp_GetDailySalesReport()` - Daily sales breakdown
5. `sp_GetProductSalesReport()` - Product performance
6. `sp_GetTopCustomers()` - Top customers by spending
7. `sp_GetStockLevels()` - Inventory status
8. `fn_GetProductAverageRating()` - Product rating calculation
9. `fn_GetProductReviewCount()` - Review count
10. `sp_CreateNotification()` - Create notifications
11. `sp_UpdateOrderStatus()` - Update order + auto notify
12. `sp_GetOrCreateCart()` - Get/create user cart

---

### 5. `02_SeedData.sql`
**Purpose**: Test data for development

**What it does:**
- Inserts sample data for testing
- 4 users (1 admin, 3 customers)
- 7 categories
- 8 products with variants
- 3 sample orders
- 5 reviews
- 4 notifications

**When to use:**
- **After creating tables** (development only)
- **Testing and demos**
- **NOT for production**

**How to use:**
```bash
# Development/testing only!
psql -U postgres -d ECM -f 02_SeedData.sql
```

---

## 🎯 Which Script Should I Use?

### Scenario 1: Brand New Database (First Time)
**Recommended: Incremental Migration**
```bash
psql -U postgres -c "CREATE DATABASE ECM;"
psql -U postgres -d ECM -f 01_IncrementalMigration.sql
psql -U postgres -d ECM -f sp_UDF.sql
psql -U postgres -d ECM -f 02_SeedData.sql  # Optional
```

**Alternative: Fresh Install**
```bash
psql -U postgres -c "CREATE DATABASE ECM;"
psql -U postgres -d ECM -f 01_CreateTables.sql
psql -U postgres -d ECM -f sp_UDF.sql
psql -U postgres -d ECM -f 02_SeedData.sql  # Optional
```

---

### Scenario 2: Updating Existing Database (Add New Tables/Columns)
**Use: Incremental Migration** ⭐
```bash
# Safe - won't delete existing data
psql -U postgres -d ECM -f 01_IncrementalMigration.sql
psql -U postgres -d ECM -f sp_UDF.sql
```

**Why:** Only creates what's missing, preserves existing data

---

### Scenario 3: Production Deployment
**Use: Incremental Migration** ⭐
```bash
# Production-safe approach
psql -U $DB_USER -d ECM -f 01_IncrementalMigration.sql
psql -U $DB_USER -d ECM -f sp_UDF.sql
```

**Why:**
- Idempotent (can run multiple times)
- Won't drop existing data
- Safe for CI/CD pipelines
- Detailed progress logging

---

### Scenario 4: Development Reset (Start Over)
**Use: Fresh Install**
```bash
# Nuclear option - deletes everything
psql -U postgres -d ECM -f 01_CreateTables.sql
psql -U postgres -d ECM -f sp_UDF.sql
psql -U postgres -d ECM -f 02_SeedData.sql
```

**Why:** Clean slate for testing

---

### Scenario 5: Updating Stored Procedures Only
**Use: sp_UDF.sql**
```bash
# Just update functions/procedures
psql -U postgres -d ECM -f sp_UDF.sql
```

**Why:** Doesn't touch tables or data

---

### Scenario 6: CI/CD Pipeline
**Use: Incremental Migration** ⭐
```bash
#!/bin/bash
# .github/workflows/deploy.yml or similar

psql -U $DB_USER -d ECM -f 01_IncrementalMigration.sql
psql -U $DB_USER -d ECM -f sp_UDF.sql

# Check for errors
if [ $? -eq 0 ]; then
    echo "Migration successful"
else
    echo "Migration failed"
    exit 1
fi
```

**Why:** Handles different database states across environments

---

## 🔍 Script Comparison Table

| Feature | Incremental Migration | CreateTables | sp_UDF | SeedData |
|---------|----------------------|--------------|--------|----------|
| **Safe for Production** | ✅ Yes | ❌ No (drops data) | ✅ Yes | ❌ No |
| **Idempotent** | ✅ Yes | ❌ No | ✅ Yes | ❌ No |
| **Preserves Data** | ✅ Yes | ❌ No | ✅ Yes | ⚠️ Adds data |
| **Creates Tables** | ✅ Yes | ✅ Yes | ❌ No | ❌ No |
| **Creates Indexes** | ✅ Yes | ✅ Yes | ❌ No | ❌ No |
| **Creates Triggers** | ✅ Yes | ✅ Yes | ❌ No | ❌ No |
| **Creates Functions** | ❌ No | ❌ No | ✅ Yes | ❌ No |
| **Adds Test Data** | ❌ No | ❌ No | ❌ No | ✅ Yes |
| **Shows Progress** | ✅ Detailed | ⚠️ Basic | ⚠️ Basic | ✅ Yes |
| **Run Multiple Times** | ✅ Safe | ⚠️ Wipes data | ✅ Safe | ⚠️ Duplicates |

---

## 🚨 Important Notes

### Incremental Migration Safety
✅ **Safe to run:**
- Multiple times
- On existing databases
- In production
- In CI/CD pipelines

⚠️ **Note:**
- Doesn't remove columns (by design)
- Doesn't alter column types (manual ALTER needed)
- Doesn't remove tables (use DROP manually if needed)

### CreateTables Dangers
❌ **Destructive actions:**
```sql
DROP TABLE IF EXISTS Notifications CASCADE;
DROP TABLE IF EXISTS Reviews CASCADE;
-- ... ALL DATA LOST
```

**Use with caution in:**
- Development environments only
- When you want to reset completely
- Never in production with real data

### Stored Procedures Updates
✅ **Always safe:**
```sql
CREATE OR REPLACE FUNCTION sp_GetProductListing(...)
-- Replaces existing, preserves data
```

---

## 📝 Best Practices

### 1. Always Backup First
```bash
# Before any migration
pg_dump -U postgres ECM > backup_$(date +%Y%m%d_%H%M%S).sql
```

### 2. Test in Development First
```bash
# Test environment
psql -U postgres -d ECM_dev -f 01_IncrementalMigration.sql

# If successful, run in production
psql -U postgres -d ECM -f 01_IncrementalMigration.sql
```

### 3. Version Control Your Migrations
```bash
# Tag each migration
git tag -a v1.0-schema -m "Initial schema"
git push origin v1.0-schema
```

### 4. Use Incremental for Automation
```yaml
# .github/workflows/deploy.yml
- name: Run database migration
  run: |
    psql $DATABASE_URL -f 01_IncrementalMigration.sql
    psql $DATABASE_URL -f sp_UDF.sql
```

---

## 🆘 Troubleshooting

### "Table already exists" error
**Solution:** Use `01_IncrementalMigration.sql` instead of `01_CreateTables.sql`

### "Column already exists" error
**Solution:** Use `01_IncrementalMigration.sql` - it checks before adding

### "Function does not exist" error
**Solution:** Run `sp_UDF.sql`

### Want to start completely fresh
**Solution:**
```bash
# Nuclear option
DROP DATABASE ECM;
CREATE DATABASE ECM;
psql -U postgres -d ECM -f 01_CreateTables.sql
```

---

## 📚 Related Documentation

- [README.md](README.md) - Complete setup guide
- [QUICK_START.md](QUICK_START.md) - Fast setup commands
- [DATABASE_STRUCTURE.md](DATABASE_STRUCTURE.md) - Schema visualization
- [CHANGELOG.md](CHANGELOG.md) - Detailed changes

---

**Last Updated:** 2026-01-19
**Scripts Version:** 1.0
