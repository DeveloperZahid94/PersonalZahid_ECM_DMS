# Backend API Setup Complete! ✅

## What We've Built

Your .NET Core 8 Web API with Swagger integration is now ready!

---

## Project Structure Created

```
/ClothingBrand
├── ClothingBrand.sln                              # Solution file
└── /Backend
    ├── /ClothingBrand.API                         # Web API project
    │   ├── Controllers/
    │   │   └── CategoriesController.cs            # Test controller
    │   ├── Program.cs                             # Main entry point
    │   └── appsettings.json                       # Configuration
    │
    ├── /ClothingBrand.Application                  # Business logic layer
    │
    ├── /ClothingBrand.Domain                       # Domain entities
    │   └── /Entities
    │       ├── User.cs
    │       ├── Category.cs
    │       └── Product.cs
    │
    ├── /ClothingBrand.Infrastructure               # Data access layer
    │   └── /Data
    │       ├── DapperContext.cs                    # Database connection
    │       └── StoredProcedureNames.cs             # SP constants
    │
    └── /ClothingBrand.Shared                       # Shared utilities
```

---

## Features Configured

### ✅ Database Connection
- **Database**: ECM
- **Port**: 5433
- **Username**: postgres
- **Password**: ecm
- **Provider**: PostgreSQL with Npgsql
- **ORM**: Dapper (lightweight, fast)

### ✅ Swagger/OpenAPI
- Interactive API documentation
- Accessible at: `http://localhost:5000` (root path)
- Test endpoints directly from browser

### ✅ Authentication Ready
- JWT Bearer token authentication configured
- Secret key, issuer, and audience settings in appsettings.json
- Ready for implementation

### ✅ CORS Configured
- Allows Angular frontend at `http://localhost:4200`
- Cross-origin requests enabled

### ✅ Logging with Serilog
- Console logging for development
- File logging to `/Logs` folder
- Structured logging with timestamps

### ✅ Clean Architecture
- Clear separation of concerns
- Domain, Application, Infrastructure layers
- Dependency injection configured

---

## NuGet Packages Installed

### Core Packages
- ✅ Dapper 2.1.66 - Micro ORM
- ✅ Npgsql 10.0.1 - PostgreSQL provider
- ✅ Dapper.Contrib 2.0.78 - Dapper extensions

### API Packages
- ✅ Swashbuckle.AspNetCore 10.1.0 - Swagger/OpenAPI
- ✅ Microsoft.AspNetCore.Authentication.JwtBearer 10.0.2 - JWT auth
- ✅ Serilog.AspNetCore 10.0.0 - Logging
- ✅ Serilog.Sinks.Console 6.1.1 - Console logging

### Infrastructure Packages
- ✅ Microsoft.Extensions.Configuration.Abstractions 10.0.2

---

## Test Endpoint Created

### Categories Controller
**Endpoint**: `GET /api/categories`
- Fetches all active categories from your database
- Returns JSON response with success status
- Includes error handling and logging

**Endpoint**: `GET /api/categories/{id}`
- Fetches single category by ID
- Returns 404 if not found
- Fully documented with XML comments

---

## How to Run the API

### Option 1: Command Line
```bash
cd d:\Learning\PersonalZahid_ECM\Backend\ClothingBrand.API
dotnet run
```

### Option 2: Visual Studio
1. Open `ClothingBrand.sln`
2. Set `ClothingBrand.API` as startup project
3. Press F5 or click "Run"

### Option 3: VS Code
1. Open folder in VS Code
2. Press F5
3. Select ".NET Core Launch (web)"

---

## Access Points

Once running, you can access:

### Swagger UI (API Documentation)
```
http://localhost:5000
or
https://localhost:5001
```

### Health Check
```
GET http://localhost:5000/api/health
```

Response:
```json
{
  "status": "Healthy",
  "timestamp": "2026-01-16T...",
  "service": "ClothingBrand API",
  "version": "1.0.0"
}
```

### Categories Endpoint
```
GET http://localhost:5000/api/categories
```

---

## Configuration Files

### appsettings.json
Located at: `Backend/ClothingBrand.API/appsettings.json`

**Key Settings**:
- Connection string to PostgreSQL (port 5433)
- JWT authentication settings
- Serilog logging configuration
- CORS allowed origins

### Program.cs
Located at: `Backend/ClothingBrand.API/Program.cs`

**Configured**:
- Serilog integration
- Swagger/OpenAPI
- JWT authentication
- CORS policy
- Dapper context registration
- Response caching
- Request logging

---

## Next Steps

### 1. Test the API
```bash
# Run the API
cd Backend/ClothingBrand.API
dotnet run

# Open browser to http://localhost:5000
# You'll see Swagger UI with your API documentation
```

### 2. Test Database Connection
The Categories endpoint will test your database connection.
Make sure you have some categories in your database.

### 3. Add More Endpoints
- Products controller
- Orders controller
- Authentication controller (login/register)
- User profile controller

### 4. Implement Repositories
- Create repository interfaces in `ClothingBrand.Application`
- Implement repositories with Dapper in `ClothingBrand.Infrastructure`
- Register in Program.cs

### 5. Add Stored Procedures
- Create stored procedures in PostgreSQL
- Call them using Dapper's `QueryAsync` with `CommandType.StoredProcedure`

---

## Sample Code Patterns

### Calling a Stored Procedure with Dapper
```csharp
using var connection = _context.CreateConnection();

var parameters = new DynamicParameters();
parameters.Add("p_category_id", categoryId);
parameters.Add("p_page_number", pageNumber);

var products = await connection.QueryAsync<ProductDto>(
    StoredProcedureNames.GetProductListing,
    parameters,
    commandType: CommandType.StoredProcedure
);
```

### Simple Query with Dapper
```csharp
using var connection = _context.CreateConnection();

var sql = "SELECT * FROM Users WHERE Email = @Email";
var user = await connection.QueryFirstOrDefaultAsync<User>(sql, new { Email = email });
```

### Insert with Dapper
```csharp
using var connection = _context.CreateConnection();

var sql = @"
    INSERT INTO Categories (Name, Slug, IsActive)
    VALUES (@Name, @Slug, @IsActive)
    RETURNING *";

var category = await connection.QuerySingleAsync<Category>(sql, new
{
    Name = "New Category",
    Slug = "new-category",
    IsActive = true
});
```

---

## Troubleshooting

### Port Already in Use
If port 5000/5001 is in use, you can change it in `launchSettings.json` or `appsettings.json`

### Database Connection Error
1. Verify PostgreSQL is running on port 5433
2. Check database name is "ECM"
3. Verify username/password
4. Test connection: `psql -h localhost -p 5433 -U postgres -d ECM`

### Build Errors
```bash
# Clean and rebuild
dotnet clean
dotnet restore
dotnet build
```

---

## Project Status

✅ **Phase 1 Complete**: Backend API Foundation

**What's Working**:
- Clean Architecture structure
- Database connection configured
- Swagger documentation
- CORS for Angular
- Logging with Serilog
- JWT authentication ready
- Test endpoint (Categories)
- Health check endpoint

**Ready For**:
- Adding more controllers
- Implementing repositories
- Creating stored procedures
- Building Angular frontend

---

## Commands Reference

```bash
# Build solution
dotnet build

# Run API
cd Backend/ClothingBrand.API
dotnet run

# Add new controller
dotnet new apicontroller -n ProductsController -o Controllers

# Add NuGet package
dotnet add package PackageName

# Create migration (if using EF Core)
dotnet ef migrations add InitialCreate

# Run tests
dotnet test

# Publish for deployment
dotnet publish -c Release
```

---

## Resources

- [Dapper Documentation](https://github.com/DapperLib/Dapper)
- [.NET API Documentation](https://docs.microsoft.com/aspnet/core/web-api)
- [Swagger Documentation](https://swagger.io/docs/)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)

---

**Your API is ready to use! 🚀**

Next: Run `dotnet run` in the API project and open your browser to see Swagger UI!
