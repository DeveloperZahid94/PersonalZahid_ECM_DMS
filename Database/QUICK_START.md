# 🚀 Database Quick Start

## Choose Your Setup Method

### Option 1: Smart Incremental Migration (Recommended) ✨

**Perfect for:** Updates, production deployments, or when you're unsure if tables exist

```bash
# 1. Create database (if not exists)
psql -U postgres -c "CREATE DATABASE ECM;"

# 2. Run smart migration (checks for missing tables/columns)
psql -U postgres -d ECM -f 01_IncrementalMigration.sql

# 3. Create stored procedures
psql -U postgres -d ECM -f sp_UDF.sql

# 4. (Optional) Load test data
psql -U postgres -d ECM -f 02_SeedData.sql
```

**Benefits:**
- ✅ Safe to run multiple times
- ✅ Only creates missing tables and columns
- ✅ Won't drop existing data
- ✅ Shows detailed progress messages

### Option 2: Fresh Installation (Clean Slate)

**Perfect for:** First-time setup or development reset

```bash
# 1. Create database
psql -U postgres -c "CREATE DATABASE ECM;"

# 2. Create all tables (drops existing)
psql -U postgres -d ECM -f 01_CreateTables.sql

# 3. Create stored procedures
psql -U postgres -d ECM -f sp_UDF.sql

# 4. (Optional) Load test data
psql -U postgres -d ECM -f 02_SeedData.sql
```

**Warning:** This drops all existing tables first!

---

## Using pgAdmin (GUI)

1. **Open pgAdmin** → Connect to PostgreSQL server
2. **Right-click Databases** → Create → Database
   - Name: `ECM`
3. **Right-click ECM** → Query Tool
4. **Open File** → Select `01_CreateTables.sql` → Execute (F5)
5. **Open File** → Select `sp_UDF.sql` → Execute (F5)
6. **Open File** → Select `02_SeedData.sql` → Execute (F5) *(optional)*

---

## Update Connection String

Edit `Backend/ClothingBrand.API/appsettings.json`:

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Host=localhost;Port=5432;Database=ECM;Username=postgres;Password=your_password"
  }
}
```

---

## Verify Setup

```sql
-- Check tables (should return 12)
SELECT COUNT(*) FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE';

-- Check test users (should return 4 if seed data loaded)
SELECT Email, Role FROM Users;

-- Check products (should return 8 if seed data loaded)
SELECT Name, Price, Stock FROM Products;
```

---

## Test API

1. Run the API:
   ```bash
   cd Backend/ClothingBrand.API
   dotnet run
   ```

2. Open Swagger: http://localhost:5000

3. Test with headers:
   - Admin: `X-User-Id: 550e8400-e29b-41d4-a716-446655440000` & `X-User-Role: Admin`
   - Customer: `X-User-Id: 660e8400-e29b-41d4-a716-446655440001` & `X-User-Role: Customer`

---

## Need Help?

See the full [README.md](README.md) for detailed documentation.
