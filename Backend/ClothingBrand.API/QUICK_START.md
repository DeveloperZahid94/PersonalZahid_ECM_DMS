# Quick Start Guide - ClothingBrand API

## Project Successfully Restructured! ✅

Your project has been converted from Clean Architecture to a **Monolithic Layered Architecture** following the **StudyLounge25 pattern**.

---

## 📁 New Folder Structure

```
ClothingBrand.API/
├── Controllers/                # Your API endpoints
│   └── CategoriesController.cs
│
├── DomainModels/               # Your database entities
│   ├── Category.cs
│   ├── Product.cs
│   └── User.cs
│
├── DTO/                        # Your data transfer objects
│   ├── CategoryDto.cs
│   ├── ProductDto.cs
│   └── UserDto.cs
│
├── Data/                       # Your database connection
│   ├── DapperContext.cs
│   └── StoredProcedureNames.cs
│
├── ServicesRepo/               # Your business logic
│   ├── IServiceRepo/           # Interfaces
│   │   ├── ICategory.cs
│   │   ├── IProduct.cs
│   │   └── IUser.cs
│   └── Repositories/           # Implementations
│       ├── CategoryRepo.cs
│       ├── ProductRepo.cs
│       └── UserRepo.cs
│
├── Program.cs                  # App entry point
└── appsettings.json            # Configuration
```

---

## 🚀 How to Run

### 1. Restore Packages
```bash
cd Backend/ClothingBrand.API
dotnet restore
```

### 2. Update Connection String
Edit `appsettings.json`:
```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Host=localhost;Database=clothingbrand;Username=youruser;Password=yourpass"
  }
}
```

### 3. Run the Application
```bash
dotnet run
```

### 4. Open Swagger UI
Navigate to: `http://localhost:5000` (or the port shown in console)

---

## 🎯 What's Already Implemented

### ✅ Full CRUD for Categories
- GET `/api/categories` - Get all
- GET `/api/categories/{id}` - Get by ID
- GET `/api/categories/slug/{slug}` - Get by slug
- POST `/api/categories` - Create
- PUT `/api/categories/{id}` - Update
- DELETE `/api/categories/{id}` - Delete (soft)

### ✅ Repository Pattern
All repositories implement:
- Async/await throughout
- Dapper for database access
- Dependency injection ready
- Soft delete pattern

### ✅ Password Security
- BCrypt.Net for password hashing
- Authentication method in UserRepo

---

## 📝 How to Add a New Feature

### Example: Adding Products Controller

1. **Controller already exists template**, create your own:
```csharp
// Controllers/ProductsController.cs
[ApiController]
[Route("api/[controller]")]
public class ProductsController : ControllerBase
{
    private readonly IProduct _productService;

    public ProductsController(IProduct productService)
    {
        _productService = productService;
    }

    [HttpGet]
    public async Task<IActionResult> GetProducts()
    {
        var products = await _productService.GetAllProductsAsync();
        return Ok(new { success = true, data = products });
    }
}
```

2. **Service is already registered** in Program.cs:
```csharp
builder.Services.AddScoped<IProduct, ProductRepo>();
```

3. **Repository is already implemented** in `ServicesRepo/Repositories/ProductRepo.cs`

---

## 🔍 Key Files to Know

| File | Purpose |
|------|---------|
| [Program.cs](Program.cs) | Dependency injection & configuration |
| [DapperContext.cs](Data/DapperContext.cs) | Database connection management |
| [CategoryRepo.cs](ServicesRepo/Repositories/CategoryRepo.cs) | Example repository implementation |
| [CategoriesController.cs](Controllers/CategoriesController.cs) | Example controller |
| [README.md](README.md) | Full documentation |
| [ARCHITECTURE_COMPARISON.md](ARCHITECTURE_COMPARISON.md) | Before/After comparison |

---

## 🎨 Architecture Pattern

**Request Flow:**
```
HTTP Request
    ↓
Controller (receives request)
    ↓
Service Interface (ICategory, IProduct, IUser)
    ↓
Repository (CategoryRepo, ProductRepo, UserRepo)
    ↓
DapperContext (database connection)
    ↓
PostgreSQL Database
```

**Separation of Concerns:**
- **Controllers**: Handle HTTP requests/responses
- **DTOs**: Define API contracts
- **Interfaces**: Define service contracts
- **Repositories**: Implement business logic & data access
- **DomainModels**: Define database structure
- **Data**: Manage database connections

---

## 🛠️ Technology Stack

- **.NET 10.0** - Latest .NET framework
- **Dapper** - Lightweight ORM (faster than EF Core)
- **PostgreSQL** - Robust open-source database
- **JWT** - Token-based authentication
- **BCrypt** - Secure password hashing
- **Serilog** - Structured logging
- **Swagger** - API documentation

---

## 📚 Documentation

- **[README.md](README.md)** - Complete project overview
- **[ARCHITECTURE_COMPARISON.md](ARCHITECTURE_COMPARISON.md)** - Old vs New architecture
- **[QUICK_START.md](QUICK_START.md)** - This file
- **[RESTRUCTURING_SUMMARY.md](../RESTRUCTURING_SUMMARY.md)** - What was done

---

## ✨ Key Features

✅ Clean folder structure (matches StudyLounge25)
✅ Repository pattern with interfaces
✅ Dependency injection configured
✅ Full CRUD operations implemented
✅ Async/await throughout
✅ Soft delete pattern
✅ Password hashing with BCrypt
✅ JWT authentication ready
✅ Serilog logging configured
✅ Swagger UI enabled
✅ CORS configured for Angular
✅ Health check endpoint

---

## 🔧 Common Tasks

### Add a New Entity

1. Create model in `DomainModels/YourEntity.cs`
2. Create DTOs in `DTO/YourEntityDto.cs`
3. Create interface in `ServicesRepo/IServiceRepo/IYourEntity.cs`
4. Create repository in `ServicesRepo/Repositories/YourEntityRepo.cs`
5. Create controller in `Controllers/YourEntityController.cs`
6. Register in `Program.cs`:
   ```csharp
   builder.Services.AddScoped<IYourEntity, YourEntityRepo>();
   ```

### Test an Endpoint

1. Run the app: `dotnet run`
2. Open Swagger UI at root URL
3. Click "Try it out" on any endpoint
4. Execute and see results

---

## 🎯 Next Steps

1. **Set up database**: Create PostgreSQL database and tables
2. **Test endpoints**: Use Swagger UI to test Category endpoints
3. **Add more controllers**: ProductsController, UsersController
4. **Implement authentication**: Use JWT service for login
5. **Add validation**: Use FluentValidation or Data Annotations
6. **Add unit tests**: Test your repositories

---

## 💡 Tips

- **Use Swagger UI** for testing - it's already configured at root URL
- **Check logs** - Serilog outputs to console with structured logging
- **Soft deletes** - All deletes set `IsActive = false` instead of removing records
- **DTOs are your friends** - Always use DTOs, never expose domain models directly
- **Repository pattern** - All database access goes through repositories
- **Keep it simple** - Don't over-engineer, add complexity only when needed

---

## 🆘 Need Help?

Check these files:
1. [README.md](README.md) - Full documentation
2. [ARCHITECTURE_COMPARISON.md](ARCHITECTURE_COMPARISON.md) - Architecture details
3. Look at `CategoriesController.cs` and `CategoryRepo.cs` as examples

---

## 🎉 You're Ready!

Your project is now:
- ✅ Built successfully (0 errors, 0 warnings)
- ✅ Following StudyLounge25 pattern
- ✅ Clean and organized
- ✅ Ready for development

**Happy Coding!** 🚀
