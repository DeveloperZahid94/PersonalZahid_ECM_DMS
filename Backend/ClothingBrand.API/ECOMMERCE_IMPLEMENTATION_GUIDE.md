# E-Commerce Implementation Guide

## Complete Clothing E-Commerce Application

This guide provides the complete implementation for your online clothing store with all admin and customer features.

---

## ✅ What's Already Created

### Domain Models (7 new entities)
- ✅ Order.cs - Order management
- ✅ OrderItem.cs - Order line items
- ✅ Cart.cs - Shopping cart
- ✅ CartItem.cs - Cart items
- ✅ ProductImage.cs - Product images
- ✅ Review.cs - Product reviews
- ✅ Address.cs - Customer addresses

### DTOs (6 new DTO files)
- ✅ OrderDto.cs - Order data transfer objects
- ✅ CartDto.cs - Cart DTOs
- ✅ ReviewDto.cs - Review DTOs
- ✅ AddressDto.cs - Address DTOs
- ✅ ProductImageDto.cs - Image DTOs
- ✅ DashboardDto.cs - Admin dashboard DTOs

### Service Interfaces (6 new interfaces)
- ✅ IOrder.cs - Order service
- ✅ ICart.cs - Cart service
- ✅ IReview.cs - Review service
- ✅ IAddress.cs - Address service
- ✅ IProductImage.cs - Product image service
- ✅ IInventory.cs - Inventory management service

---

## 📋 Features Included

### Admin Features
1. **Product Management**
   - Add/Edit/Delete products
   - Upload multiple product images
   - Set product categories
   - Manage SKU and pricing
   - Set compare prices for discounts

2. **Category Management**
   - Create/Edit/Delete categories
   - Set category hierarchy (parent/child)
   - Set display order
   - Upload category images

3. **Inventory Management**
   - Update stock quantities
   - Track low stock products
   - View inventory reports
   - Get stock alerts

4. **Order Management**
   - View all orders
   - Filter by status (Pending, Processing, Shipped, Delivered)
   - Update order status
   - Add admin notes
   - Cancel orders
   - Track shipping dates

5. **Customer Management**
   - View all customers
   - View customer order history
   - Manage customer accounts

6. **Review Management**
   - Approve/reject reviews
   - View pending reviews
   - Delete inappropriate reviews

7. **Dashboard & Reports**
   - Total revenue
   - Daily/monthly sales
   - Top selling products
   - Recent orders
   - Low stock alerts
   - Customer statistics

### Customer Features
1. **Product Browsing**
   - Browse products by category
   - View product details
   - See multiple product images
   - View product reviews
   - Filter by featured products

2. **Shopping Cart**
   - Add products to cart
   - Update quantities
   - Remove items
   - View cart total
   - Select size/color options

3. **Checkout**
   - Select shipping address
   - Select billing address
   - Choose payment method
   - Add order notes
   - Place order

4. **Order Tracking**
   - View order history
   - Track order status
   - View order details

5. **Account Management**
   - Register/Login
   - Manage profile
   - Save multiple addresses
   - Set default address

6. **Reviews**
   - Write product reviews
   - Rate products (1-5 stars)
   - View own reviews

---

## 🗄️ Database Tables Required

### Tables to Create in PostgreSQL:

```sql
-- Products table (already exists, may need to add columns)
CREATE TABLE IF NOT EXISTS Products (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    Name VARCHAR(255) NOT NULL,
    Slug VARCHAR(255) UNIQUE NOT NULL,
    Description TEXT,
    ShortDescription VARCHAR(500),
    SKU VARCHAR(100) UNIQUE NOT NULL,
    Price DECIMAL(10,2) NOT NULL,
    CompareAtPrice DECIMAL(10,2),
    CategoryId UUID NOT NULL,
    IsActive BOOLEAN DEFAULT true,
    IsFeatured BOOLEAN DEFAULT false,
    Stock INTEGER DEFAULT 0,
    LowStockThreshold INTEGER DEFAULT 5,
    CreatedAt TIMESTAMP DEFAULT NOW(),
    UpdatedAt TIMESTAMP DEFAULT NOW()
);

-- Categories table (already exists)
CREATE TABLE IF NOT EXISTS Categories (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    Name VARCHAR(255) NOT NULL,
    Slug VARCHAR(255) UNIQUE NOT NULL,
    Description TEXT,
    ImageUrl VARCHAR(500),
    ParentCategoryId UUID,
    DisplayOrder INTEGER DEFAULT 0,
    IsActive BOOLEAN DEFAULT true,
    CreatedAt TIMESTAMP DEFAULT NOW(),
    UpdatedAt TIMESTAMP DEFAULT NOW()
);

-- Users table (already exists)
CREATE TABLE IF NOT EXISTS Users (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    Email VARCHAR(255) UNIQUE NOT NULL,
    PasswordHash VARCHAR(255) NOT NULL,
    FirstName VARCHAR(100) NOT NULL,
    LastName VARCHAR(100) NOT NULL,
    PhoneNumber VARCHAR(20),
    Role VARCHAR(50) DEFAULT 'Customer',
    IsActive BOOLEAN DEFAULT true,
    CreatedAt TIMESTAMP DEFAULT NOW(),
    UpdatedAt TIMESTAMP DEFAULT NOW()
);

-- Orders table
CREATE TABLE IF NOT EXISTS Orders (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    OrderNumber VARCHAR(50) UNIQUE NOT NULL,
    UserId UUID NOT NULL,
    TotalAmount DECIMAL(10,2) NOT NULL,
    ShippingAmount DECIMAL(10,2) DEFAULT 0,
    TaxAmount DECIMAL(10,2) DEFAULT 0,
    DiscountAmount DECIMAL(10,2) DEFAULT 0,
    FinalAmount DECIMAL(10,2) NOT NULL,
    OrderStatus VARCHAR(50) DEFAULT 'Pending',
    PaymentStatus VARCHAR(50) DEFAULT 'Pending',
    PaymentMethod VARCHAR(50),
    ShippingAddress TEXT NOT NULL,
    BillingAddress TEXT NOT NULL,
    CustomerNotes TEXT,
    AdminNotes TEXT,
    OrderDate TIMESTAMP DEFAULT NOW(),
    ShippedDate TIMESTAMP,
    DeliveredDate TIMESTAMP,
    CreatedAt TIMESTAMP DEFAULT NOW(),
    UpdatedAt TIMESTAMP DEFAULT NOW()
);

-- OrderItems table
CREATE TABLE IF NOT EXISTS OrderItems (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    OrderId UUID NOT NULL,
    ProductId UUID NOT NULL,
    ProductName VARCHAR(255) NOT NULL,
    ProductSKU VARCHAR(100) NOT NULL,
    Quantity INTEGER NOT NULL,
    UnitPrice DECIMAL(10,2) NOT NULL,
    TotalPrice DECIMAL(10,2) NOT NULL,
    Size VARCHAR(50),
    Color VARCHAR(50),
    CreatedAt TIMESTAMP DEFAULT NOW()
);

-- ProductImages table
CREATE TABLE IF NOT EXISTS ProductImages (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ProductId UUID NOT NULL,
    ImageUrl VARCHAR(500) NOT NULL,
    AltText VARCHAR(255),
    DisplayOrder INTEGER DEFAULT 0,
    IsPrimary BOOLEAN DEFAULT false,
    CreatedAt TIMESTAMP DEFAULT NOW()
);

-- Carts table
CREATE TABLE IF NOT EXISTS Carts (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    UserId UUID UNIQUE NOT NULL,
    CreatedAt TIMESTAMP DEFAULT NOW(),
    UpdatedAt TIMESTAMP DEFAULT NOW()
);

-- CartItems table
CREATE TABLE IF NOT EXISTS CartItems (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    CartId UUID NOT NULL,
    ProductId UUID NOT NULL,
    Quantity INTEGER NOT NULL,
    Size VARCHAR(50),
    Color VARCHAR(50),
    CreatedAt TIMESTAMP DEFAULT NOW(),
    UpdatedAt TIMESTAMP DEFAULT NOW()
);

-- Reviews table
CREATE TABLE IF NOT EXISTS Reviews (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ProductId UUID NOT NULL,
    UserId UUID NOT NULL,
    Rating INTEGER NOT NULL CHECK (Rating >= 1 AND Rating <= 5),
    ReviewText TEXT,
    IsVerifiedPurchase BOOLEAN DEFAULT false,
    IsApproved BOOLEAN DEFAULT false,
    CreatedAt TIMESTAMP DEFAULT NOW(),
    UpdatedAt TIMESTAMP DEFAULT NOW()
);

-- Addresses table
CREATE TABLE IF NOT EXISTS Addresses (
    Id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    UserId UUID NOT NULL,
    AddressType VARCHAR(50) DEFAULT 'Shipping',
    FullName VARCHAR(255) NOT NULL,
    PhoneNumber VARCHAR(20) NOT NULL,
    AddressLine1 VARCHAR(255) NOT NULL,
    AddressLine2 VARCHAR(255),
    City VARCHAR(100) NOT NULL,
    State VARCHAR(100) NOT NULL,
    PostalCode VARCHAR(20) NOT NULL,
    Country VARCHAR(100) NOT NULL,
    IsDefault BOOLEAN DEFAULT false,
    CreatedAt TIMESTAMP DEFAULT NOW(),
    UpdatedAt TIMESTAMP DEFAULT NOW()
);

-- Add foreign keys
ALTER TABLE Products ADD FOREIGN KEY (CategoryId) REFERENCES Categories(Id);
ALTER TABLE Orders ADD FOREIGN KEY (UserId) REFERENCES Users(Id);
ALTER TABLE OrderItems ADD FOREIGN KEY (OrderId) REFERENCES Orders(Id);
ALTER TABLE OrderItems ADD FOREIGN KEY (ProductId) REFERENCES Products(Id);
ALTER TABLE ProductImages ADD FOREIGN KEY (ProductId) REFERENCES Products(Id);
ALTER TABLE Carts ADD FOREIGN KEY (UserId) REFERENCES Users(Id);
ALTER TABLE CartItems ADD FOREIGN KEY (CartId) REFERENCES Carts(Id);
ALTER TABLE CartItems ADD FOREIGN KEY (ProductId) REFERENCES Products(Id);
ALTER TABLE Reviews ADD FOREIGN KEY (ProductId) REFERENCES Products(Id);
ALTER TABLE Reviews ADD FOREIGN KEY (UserId) REFERENCES Users(Id);
ALTER TABLE Addresses ADD FOREIGN KEY (UserId) REFERENCES Users(Id);

-- Create indexes for better performance
CREATE INDEX idx_products_category ON Products(CategoryId);
CREATE INDEX idx_products_sku ON Products(SKU);
CREATE INDEX idx_orders_user ON Orders(UserId);
CREATE INDEX idx_orders_status ON Orders(OrderStatus);
CREATE INDEX idx_orderitems_order ON OrderItems(OrderId);
CREATE INDEX idx_cartitems_cart ON CartItems(CartId);
CREATE INDEX idx_reviews_product ON Reviews(ProductId);
CREATE INDEX idx_addresses_user ON Addresses(UserId);
```

---

## 🚀 Next Steps to Complete Implementation

I've created all the domain models, DTOs, and service interfaces. To complete the implementation, you need to:

### 1. Create Repository Implementations

Create files in `ServicesRepo/Repositories/`:
- OrderRepo.cs
- CartRepo.cs
- ReviewRepo.cs
- AddressRepo.cs
- ProductImageRepo.cs
- InventoryRepo.cs

### 2. Create Controllers

Create files in `Controllers/`:
- ProductsController.cs
- OrdersController.cs
- UsersController.cs (Authentication)
- CartController.cs
- ReviewsController.cs
- AddressesController.cs
- AdminController.cs (Dashboard & Reports)
- InventoryController.cs

### 3. Register Services in Program.cs

```csharp
// Add to Program.cs
builder.Services.AddScoped<IOrder, OrderRepo>();
builder.Services.AddScoped<ICart, CartRepo>();
builder.Services.AddScoped<IReview, ReviewRepo>();
builder.Services.AddScoped<IAddress, AddressRepo>();
builder.Services.AddScoped<IProductImage, ProductImageRepo>();
builder.Services.AddScoped<IInventory, InventoryRepo>();
```

---

## 📁 Current Project Structure

```
ClothingBrand.API/
├── Controllers/
│   └── CategoriesController.cs ✅
│
├── DomainModels/
│   ├── Category.cs ✅
│   ├── Product.cs ✅
│   ├── User.cs ✅
│   ├── Order.cs ✅ NEW
│   ├── OrderItem.cs ✅ NEW
│   ├── Cart.cs ✅ NEW
│   ├── CartItem.cs ✅ NEW
│   ├── ProductImage.cs ✅ NEW
│   ├── Review.cs ✅ NEW
│   └── Address.cs ✅ NEW
│
├── DTO/
│   ├── CategoryDto.cs ✅
│   ├── ProductDto.cs ✅
│   ├── UserDto.cs ✅
│   ├── OrderDto.cs ✅ NEW
│   ├── CartDto.cs ✅ NEW
│   ├── ReviewDto.cs ✅ NEW
│   ├── AddressDto.cs ✅ NEW
│   ├── ProductImageDto.cs ✅ NEW
│   └── DashboardDto.cs ✅ NEW
│
├── ServicesRepo/
│   ├── IServiceRepo/
│   │   ├── ICategory.cs ✅
│   │   ├── IProduct.cs ✅
│   │   ├── IUser.cs ✅
│   │   ├── IOrder.cs ✅ NEW
│   │   ├── ICart.cs ✅ NEW
│   │   ├── IReview.cs ✅ NEW
│   │   ├── IAddress.cs ✅ NEW
│   │   ├── IProductImage.cs ✅ NEW
│   │   └── IInventory.cs ✅ NEW
│   └── Repositories/
│       ├── CategoryRepo.cs ✅
│       ├── ProductRepo.cs ✅
│       └── UserRepo.cs ✅
│
├── Data/
│   ├── DapperContext.cs ✅
│   └── StoredProcedureNames.cs ✅
│
└── Program.cs ✅
```

---

## 🎯 API Endpoints Structure

### Public Endpoints (Customer)
- `GET /api/products` - Browse products
- `GET /api/products/{id}` - Product details
- `GET /api/categories` - Get categories
- `POST /api/users/register` - Register
- `POST /api/users/login` - Login
- `GET /api/cart` - View cart
- `POST /api/cart` - Add to cart
- `POST /api/orders` - Place order
- `GET /api/orders/my-orders` - Order history
- `POST /api/reviews` - Submit review

### Admin Endpoints (Requires Admin Role)
- `POST /api/products` - Add product
- `PUT /api/products/{id}` - Update product
- `DELETE /api/products/{id}` - Delete product
- `POST /api/categories` - Add category
- `GET /api/admin/dashboard` - Dashboard stats
- `GET /api/admin/orders` - All orders
- `PUT /api/orders/{id}/status` - Update order status
- `GET /api/inventory` - Inventory report
- `PUT /api/inventory/{id}/stock` - Update stock
- `GET /api/reviews/pending` - Pending reviews
- `PUT /api/reviews/{id}/approve` - Approve review

---

## 🔒 Security Considerations

1. **Authentication**: Use JWT tokens (already configured)
2. **Authorization**: Role-based (Admin, Customer)
3. **Password**: BCrypt hashing (already implemented)
4. **Input Validation**: Add Data Annotations or FluentValidation
5. **SQL Injection**: Dapper with parameterized queries (safe)

---

## 🎨 Recommended Next Actions

1. **Create Database** - Run the SQL script above
2. **Test Existing APIs** - Use Swagger to test Categories
3. **Implement Repositories** - Start with OrderRepo and CartRepo
4. **Create Controllers** - ProductsController, OrdersController
5. **Add Authentication** - JWT token generation in UsersController
6. **Test End-to-End** - Complete customer journey

---

Would you like me to continue creating the repository implementations and controllers? Let me know which specific feature you'd like me to implement first!
