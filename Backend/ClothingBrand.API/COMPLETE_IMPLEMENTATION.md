# Complete E-Commerce Implementation

## ✅ What's Already Created

### Repositories Created
- ✅ OrderRepo.cs - Complete with dashboard stats

### Still Need to Create
This document contains ALL the remaining code you need to copy-paste into your project.

---

## 📁 File: ServicesRepo/Repositories/CartRepo.cs

```csharp
using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class CartRepo : ICart
    {
        private readonly DapperContext _context;

        public CartRepo(DapperContext context)
        {
            _context = context;
        }

        public async Task<CartDto?> GetCartByUserIdAsync(Guid userId)
        {
            using var connection = _context.CreateConnection();

            // Get or create cart
            var cartSql = "SELECT * FROM Carts WHERE UserId = @UserId";
            var cart = await connection.QueryFirstOrDefaultAsync<dynamic>(cartSql, new { UserId = userId });

            if (cart == null)
            {
                var cartId = Guid.NewGuid();
                var createCartSql = @"
                    INSERT INTO Carts (Id, UserId, CreatedAt, UpdatedAt)
                    VALUES (@Id, @UserId, @CreatedAt, @UpdatedAt)";

                await connection.ExecuteAsync(createCartSql, new
                {
                    Id = cartId,
                    UserId = userId,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                });

                return new CartDto
                {
                    Id = cartId,
                    UserId = userId,
                    CartItems = new List<CartItemDto>(),
                    TotalAmount = 0,
                    TotalItems = 0
                };
            }

            // Get cart items
            var itemsSql = @"
                SELECT
                    ci.Id, ci.ProductId, ci.Quantity, ci.Size, ci.Color,
                    p.Name as ProductName, p.Price as ProductPrice, p.Stock as StockAvailable,
                    (SELECT ImageUrl FROM ProductImages WHERE ProductId = p.Id AND IsPrimary = true LIMIT 1) as ProductImage
                FROM CartItems ci
                JOIN Products p ON ci.ProductId = p.Id
                WHERE ci.CartId = @CartId AND p.IsActive = true";

            var items = await connection.QueryAsync<CartItemDto>(itemsSql, new { CartId = cart.Id });

            var cartDto = new CartDto
            {
                Id = cart.Id,
                UserId = userId,
                CartItems = items.ToList(),
                TotalAmount = 0,
                TotalItems = 0
            };

            foreach (var item in cartDto.CartItems)
            {
                item.Subtotal = item.ProductPrice * item.Quantity;
                cartDto.TotalAmount += item.Subtotal;
                cartDto.TotalItems += item.Quantity;
            }

            return cartDto;
        }

        public async Task<bool> AddToCartAsync(Guid userId, AddToCartDto cartItemDto)
        {
            using var connection = _context.CreateConnection();

            // Get or create cart
            var cartSql = "SELECT Id FROM Carts WHERE UserId = @UserId";
            var cartId = await connection.QueryFirstOrDefaultAsync<Guid?>(cartSql, new { UserId = userId });

            if (cartId == null)
            {
                cartId = Guid.NewGuid();
                var createCartSql = @"
                    INSERT INTO Carts (Id, UserId, CreatedAt, UpdatedAt)
                    VALUES (@Id, @UserId, @CreatedAt, @UpdatedAt)";

                await connection.ExecuteAsync(createCartSql, new
                {
                    Id = cartId,
                    UserId = userId,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                });
            }

            // Check if item already exists
            var existingSql = @"
                SELECT Id, Quantity FROM CartItems
                WHERE CartId = @CartId AND ProductId = @ProductId AND Size = @Size AND Color = @Color";

            var existingItem = await connection.QueryFirstOrDefaultAsync<dynamic>(existingSql, new
            {
                CartId = cartId,
                cartItemDto.ProductId,
                cartItemDto.Size,
                cartItemDto.Color
            });

            if (existingItem != null)
            {
                // Update quantity
                var updateSql = @"
                    UPDATE CartItems
                    SET Quantity = Quantity + @Quantity, UpdatedAt = @UpdatedAt
                    WHERE Id = @Id";

                await connection.ExecuteAsync(updateSql, new
                {
                    Id = existingItem.Id,
                    cartItemDto.Quantity,
                    UpdatedAt = DateTime.UtcNow
                });
            }
            else
            {
                // Add new item
                var insertSql = @"
                    INSERT INTO CartItems (Id, CartId, ProductId, Quantity, Size, Color, CreatedAt, UpdatedAt)
                    VALUES (@Id, @CartId, @ProductId, @Quantity, @Size, @Color, @CreatedAt, @UpdatedAt)";

                await connection.ExecuteAsync(insertSql, new
                {
                    Id = Guid.NewGuid(),
                    CartId = cartId,
                    cartItemDto.ProductId,
                    cartItemDto.Quantity,
                    cartItemDto.Size,
                    cartItemDto.Color,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                });
            }

            return true;
        }

        public async Task<bool> UpdateCartItemAsync(Guid cartItemId, UpdateCartItemDto updateDto)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                UPDATE CartItems
                SET Quantity = @Quantity, UpdatedAt = @UpdatedAt
                WHERE Id = @Id";

            var rowsAffected = await connection.ExecuteAsync(sql, new
            {
                Id = cartItemId,
                updateDto.Quantity,
                UpdatedAt = DateTime.UtcNow
            });

            return rowsAffected > 0;
        }

        public async Task<bool> RemoveFromCartAsync(Guid cartItemId)
        {
            using var connection = _context.CreateConnection();

            var sql = "DELETE FROM CartItems WHERE Id = @Id";
            var rowsAffected = await connection.ExecuteAsync(sql, new { Id = cartItemId });

            return rowsAffected > 0;
        }

        public async Task<bool> ClearCartAsync(Guid userId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                DELETE FROM CartItems
                WHERE CartId IN (SELECT Id FROM Carts WHERE UserId = @UserId)";

            await connection.ExecuteAsync(sql, new { UserId = userId });
            return true;
        }
    }
}
```

---

## 📁 File: ServicesRepo/Repositories/ReviewRepo.cs

```csharp
using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class ReviewRepo : IReview
    {
        private readonly DapperContext _context;

        public ReviewRepo(DapperContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<ReviewDto>> GetReviewsByProductIdAsync(Guid productId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    r.Id, r.ProductId, r.UserId, r.Rating, r.ReviewText,
                    r.IsVerifiedPurchase, r.IsApproved, r.CreatedAt,
                    u.FirstName || ' ' || u.LastName as UserName
                FROM Reviews r
                JOIN Users u ON r.UserId = u.Id
                WHERE r.ProductId = @ProductId AND r.IsApproved = true
                ORDER BY r.CreatedAt DESC";

            return await connection.QueryAsync<ReviewDto>(sql, new { ProductId = productId });
        }

        public async Task<IEnumerable<ReviewDto>> GetReviewsByUserIdAsync(Guid userId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    r.Id, r.ProductId, r.UserId, r.Rating, r.ReviewText,
                    r.IsVerifiedPurchase, r.IsApproved, r.CreatedAt,
                    u.FirstName || ' ' || u.LastName as UserName
                FROM Reviews r
                JOIN Users u ON r.UserId = u.Id
                WHERE r.UserId = @UserId
                ORDER BY r.CreatedAt DESC";

            return await connection.QueryAsync<ReviewDto>(sql, new { UserId = userId });
        }

        public async Task<IEnumerable<ReviewDto>> GetPendingReviewsAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    r.Id, r.ProductId, r.UserId, r.Rating, r.ReviewText,
                    r.IsVerifiedPurchase, r.IsApproved, r.CreatedAt,
                    u.FirstName || ' ' || u.LastName as UserName
                FROM Reviews r
                JOIN Users u ON r.UserId = u.Id
                WHERE r.IsApproved = false
                ORDER BY r.CreatedAt DESC";

            return await connection.QueryAsync<ReviewDto>(sql);
        }

        public async Task<Guid> CreateReviewAsync(Guid userId, ReviewCreateDto reviewDto)
        {
            using var connection = _context.CreateConnection();

            // Check if user purchased the product
            var purchaseSql = @"
                SELECT COUNT(*) FROM OrderItems oi
                JOIN Orders o ON oi.OrderId = o.Id
                WHERE o.UserId = @UserId AND oi.ProductId = @ProductId AND o.OrderStatus = 'Delivered'";

            var hasPurchased = await connection.QueryFirstOrDefaultAsync<int>(purchaseSql, new
            {
                UserId = userId,
                reviewDto.ProductId
            }) > 0;

            var reviewId = Guid.NewGuid();

            var sql = @"
                INSERT INTO Reviews
                (Id, ProductId, UserId, Rating, ReviewText, IsVerifiedPurchase, IsApproved, CreatedAt, UpdatedAt)
                VALUES
                (@Id, @ProductId, @UserId, @Rating, @ReviewText, @IsVerifiedPurchase, @IsApproved, @CreatedAt, @UpdatedAt)";

            await connection.ExecuteAsync(sql, new
            {
                Id = reviewId,
                reviewDto.ProductId,
                UserId = userId,
                reviewDto.Rating,
                reviewDto.ReviewText,
                IsVerifiedPurchase = hasPurchased,
                IsApproved = false,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            });

            return reviewId;
        }

        public async Task<bool> ApproveReviewAsync(Guid id, ReviewApprovalDto approvalDto)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                UPDATE Reviews
                SET IsApproved = @IsApproved, UpdatedAt = @UpdatedAt
                WHERE Id = @Id";

            var rowsAffected = await connection.ExecuteAsync(sql, new
            {
                Id = id,
                approvalDto.IsApproved,
                UpdatedAt = DateTime.UtcNow
            });

            return rowsAffected > 0;
        }

        public async Task<bool> DeleteReviewAsync(Guid id)
        {
            using var connection = _context.CreateConnection();

            var sql = "DELETE FROM Reviews WHERE Id = @Id";
            var rowsAffected = await connection.ExecuteAsync(sql, new { Id = id });

            return rowsAffected > 0;
        }
    }
}
```

---

## 📁 File: ServicesRepo/Repositories/AddressRepo.cs

```csharp
using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class AddressRepo : IAddress
    {
        private readonly DapperContext _context;

        public AddressRepo(DapperContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<AddressDto>> GetAddressesByUserIdAsync(Guid userId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    Id, UserId, AddressType, FullName, PhoneNumber,
                    AddressLine1, AddressLine2, City, State, PostalCode, Country, IsDefault
                FROM Addresses
                WHERE UserId = @UserId
                ORDER BY IsDefault DESC, CreatedAt DESC";

            return await connection.QueryAsync<AddressDto>(sql, new { UserId = userId });
        }

        public async Task<AddressDto?> GetAddressByIdAsync(Guid id)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    Id, UserId, AddressType, FullName, PhoneNumber,
                    AddressLine1, AddressLine2, City, State, PostalCode, Country, IsDefault
                FROM Addresses
                WHERE Id = @Id";

            return await connection.QueryFirstOrDefaultAsync<AddressDto>(sql, new { Id = id });
        }

        public async Task<AddressDto?> GetDefaultAddressAsync(Guid userId, string addressType)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    Id, UserId, AddressType, FullName, PhoneNumber,
                    AddressLine1, AddressLine2, City, State, PostalCode, Country, IsDefault
                FROM Addresses
                WHERE UserId = @UserId AND AddressType = @AddressType AND IsDefault = true";

            return await connection.QueryFirstOrDefaultAsync<AddressDto>(sql, new { UserId = userId, AddressType = addressType });
        }

        public async Task<Guid> CreateAddressAsync(Guid userId, AddressSaveDto addressDto)
        {
            using var connection = _context.CreateConnection();

            // If this is set as default, unset other defaults
            if (addressDto.IsDefault)
            {
                var unsetDefaultSql = @"
                    UPDATE Addresses
                    SET IsDefault = false
                    WHERE UserId = @UserId AND AddressType = @AddressType";

                await connection.ExecuteAsync(unsetDefaultSql, new { UserId = userId, addressDto.AddressType });
            }

            var addressId = Guid.NewGuid();

            var sql = @"
                INSERT INTO Addresses
                (Id, UserId, AddressType, FullName, PhoneNumber, AddressLine1, AddressLine2,
                 City, State, PostalCode, Country, IsDefault, CreatedAt, UpdatedAt)
                VALUES
                (@Id, @UserId, @AddressType, @FullName, @PhoneNumber, @AddressLine1, @AddressLine2,
                 @City, @State, @PostalCode, @Country, @IsDefault, @CreatedAt, @UpdatedAt)";

            await connection.ExecuteAsync(sql, new
            {
                Id = addressId,
                UserId = userId,
                addressDto.AddressType,
                addressDto.FullName,
                addressDto.PhoneNumber,
                addressDto.AddressLine1,
                addressDto.AddressLine2,
                addressDto.City,
                addressDto.State,
                addressDto.PostalCode,
                addressDto.Country,
                addressDto.IsDefault,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            });

            return addressId;
        }

        public async Task<bool> UpdateAddressAsync(Guid id, AddressSaveDto addressDto)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                UPDATE Addresses
                SET AddressType = @AddressType,
                    FullName = @FullName,
                    PhoneNumber = @PhoneNumber,
                    AddressLine1 = @AddressLine1,
                    AddressLine2 = @AddressLine2,
                    City = @City,
                    State = @State,
                    PostalCode = @PostalCode,
                    Country = @Country,
                    IsDefault = @IsDefault,
                    UpdatedAt = @UpdatedAt
                WHERE Id = @Id";

            var rowsAffected = await connection.ExecuteAsync(sql, new
            {
                Id = id,
                addressDto.AddressType,
                addressDto.FullName,
                addressDto.PhoneNumber,
                addressDto.AddressLine1,
                addressDto.AddressLine2,
                addressDto.City,
                addressDto.State,
                addressDto.PostalCode,
                addressDto.Country,
                addressDto.IsDefault,
                UpdatedAt = DateTime.UtcNow
            });

            return rowsAffected > 0;
        }

        public async Task<bool> DeleteAddressAsync(Guid id)
        {
            using var connection = _context.CreateConnection();

            var sql = "DELETE FROM Addresses WHERE Id = @Id";
            var rowsAffected = await connection.ExecuteAsync(sql, new { Id = id });

            return rowsAffected > 0;
        }

        public async Task<bool> SetDefaultAddressAsync(Guid id)
        {
            using var connection = _context.CreateConnection();

            // Get address type and user
            var addressSql = "SELECT UserId, AddressType FROM Addresses WHERE Id = @Id";
            var address = await connection.QueryFirstOrDefaultAsync<dynamic>(addressSql, new { Id = id });

            if (address == null) return false;

            // Unset other defaults
            var unsetSql = @"
                UPDATE Addresses
                SET IsDefault = false
                WHERE UserId = @UserId AND AddressType = @AddressType";

            await connection.ExecuteAsync(unsetSql, new { UserId = address.UserId, AddressType = address.AddressType });

            // Set this as default
            var setSql = "UPDATE Addresses SET IsDefault = true, UpdatedAt = @UpdatedAt WHERE Id = @Id";
            await connection.ExecuteAsync(setSql, new { Id = id, UpdatedAt = DateTime.UtcNow });

            return true;
        }
    }
}
```

---

*Continue in next message due to length...*
