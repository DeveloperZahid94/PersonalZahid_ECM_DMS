# ClothingBrand API - Monolithic Architecture

This project has been restructured from Clean Architecture (multi-project) to a **Monolithic Layered Architecture** similar to StudyLounge25 pattern.

## Project Structure

```
ClothingBrand.API/
├── Controllers/              # Presentation Layer (API Endpoints)
│   └── CategoriesController.cs
│
├── DomainModels/             # Domain Layer (Database Entities)
│   ├── Category.cs
│   ├── Product.cs
│   └── User.cs
│
├── DTO/                      # Application Layer (Data Transfer Objects)
│   ├── CategoryDto.cs
│   ├── ProductDto.cs
│   └── UserDto.cs
│
├── Data/                     # Data Access Layer
│   ├── DapperContext.cs      # Dapper Database Connection Context
│   └── StoredProcedureNames.cs
│
├── ServicesRepo/             # Business Logic Layer
│   ├── IServiceRepo/         # Service Interfaces
│   │   ├── ICategory.cs
│   │   ├── IProduct.cs
│   │   └── IUser.cs
│   └── Repositories/         # Repository Implementations
│       ├── CategoryRepo.cs
│       ├── ProductRepo.cs
│       └── UserRepo.cs
│
├── Program.cs                # Application Entry Point & DI Configuration
├── appsettings.json
└── ClothingBrand.API.csproj
```

## Architecture Layers

### 1. Presentation Layer (Controllers)
- HTTP request handling via ASP.NET Core MVC
- Input validation and routing
- Dependency injection of service interfaces
- Returns structured JSON responses

### 2. Application Layer (DTO)
- Data Transfer Objects for API contracts
- Separate DTOs for different operations:
  - `CategoryDto` - For read operations
  - `CategorySaveDto` - For create/update operations
  - Similar pattern for Product and User

### 3. Business Logic Layer (ServicesRepo)
- Interfaces in `IServiceRepo/` folder
- Implementations in `Repositories/` folder
- Database operations via Dapper
- Async/await patterns throughout

### 4. Data Access Layer (Data)
- `DapperContext` manages database connections
- PostgreSQL via Npgsql
- Stored procedure names constants

### 5. Domain Layer (DomainModels)
- Database entities with properties
- POCOs (Plain Old CLR Objects)
- No business logic

## Key Technologies

- **Framework**: ASP.NET Core 10.0
- **ORM**: Dapper (Micro-ORM) with PostgreSQL
- **Authentication**: JWT Bearer tokens
- **Logging**: Serilog with Console sink
- **API Documentation**: Swagger/OpenAPI
- **Password Hashing**: BCrypt.Net

## Dependency Injection

Services are registered in `Program.cs`:

```csharp
builder.Services.AddSingleton<DapperContext>();
builder.Services.AddScoped<ICategory, CategoryRepo>();
builder.Services.AddScoped<IProduct, ProductRepo>();
builder.Services.AddScoped<IUser, UserRepo>();
```

## Database

- **Database**: PostgreSQL
- **Connection**: Via Npgsql and Dapper
- **Pattern**: Repository pattern with interfaces

## API Features

- RESTful API endpoints
- JWT authentication
- CORS enabled for Angular frontend (http://localhost:4200)
- Swagger UI at root path
- Health check endpoint at `/api/health`
- Structured logging with Serilog
- Response caching

## Migration from Clean Architecture

**Before**: Multi-project Clean Architecture
- ClothingBrand.API (Presentation)
- ClothingBrand.Application (Business Logic)
- ClothingBrand.Infrastructure (Data Access)
- ClothingBrand.Domain (Entities)
- ClothingBrand.Shared (Common)

**After**: Single-project Monolithic Architecture
- All layers within `ClothingBrand.API` project
- Clear folder separation for each layer
- Removed project references complexity
- Simpler dependency management

## Benefits of New Structure

1. **Simplicity**: All code in one project
2. **Faster development**: No project reference overhead
3. **Easier navigation**: Clear folder hierarchy
4. **Better for small teams**: Less architectural complexity
5. **Maintains separation of concerns**: Through folder structure

## Running the Project

```bash
cd Backend/ClothingBrand.API
dotnet restore
dotnet run
```

API will be available at the configured port with Swagger UI at the root.
