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

            var cartSql = "SELECT Id FROM ShoppingCarts WHERE UserId = @UserId";
            var cartId = await connection.QueryFirstOrDefaultAsync<Guid?>(cartSql, new { UserId = userId });

            if (cartId == null)
            {
                var newCartId = Guid.NewGuid();
                var createCartSql = @"
                    INSERT INTO ShoppingCarts (Id, UserId, CreatedAt, UpdatedAt)
                    VALUES (@Id, @UserId, @CreatedAt, @UpdatedAt)";

                await connection.ExecuteAsync(createCartSql, new
                {
                    Id = newCartId,
                    UserId = userId,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                });

                return new CartDto { Id = newCartId, UserId = userId, CartItems = new List<CartItemDto>(), TotalAmount = 0, TotalItems = 0 };
            }

            // When a weight/pack (Size) was chosen and that pack carries its own
            // price, charge the pack price; otherwise fall back to the product's
            // base price. ps.Price defaults to 0 for products without priced packs,
            // so guard with > 0 before preferring it.
            var itemsSql = @"
                SELECT
                    ci.Id, ci.ProductId, ci.Quantity, ci.Size, ci.Color,
                    p.Name as ProductName,
                    CASE WHEN ps.Price IS NOT NULL AND ps.Price > 0 THEN ps.Price ELSE p.Price END as ProductPrice,
                    p.Stock as StockAvailable,
                    p.HsnCode, COALESCE(p.IsTaxable, TRUE) as IsTaxable,
                    COALESCE(tc.RatePercent, 0) as TaxRatePercent,
                    pi.ImageUrl as ProductImage
                FROM CartItems ci
                JOIN Products p ON ci.ProductId = p.Id
                LEFT JOIN ProductSizes ps ON ps.ProductId = ci.ProductId AND ps.Name = ci.Size
                LEFT JOIN TaxClasses tc ON p.TaxClassId = tc.Id AND tc.IsActive = TRUE
                LEFT JOIN ProductImages pi ON p.Id = pi.ProductId AND pi.IsPrimary = true
                WHERE ci.CartId = @CartId AND p.IsActive = true";

            var items = await connection.QueryAsync<CartItemDto>(itemsSql, new { CartId = cartId.Value });

            var cartDto = new CartDto { Id = cartId.Value, UserId = userId, CartItems = items.ToList(), TotalAmount = 0, TotalItems = 0 };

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

            var cartSql = "SELECT Id FROM ShoppingCarts WHERE UserId = @UserId";
            var cartId = await connection.QueryFirstOrDefaultAsync<Guid?>(cartSql, new { UserId = userId });

            if (cartId == null)
            {
                cartId = Guid.NewGuid();
                var createCartSql = "INSERT INTO ShoppingCarts (Id, UserId, CreatedAt, UpdatedAt) VALUES (@Id, @UserId, @CreatedAt, @UpdatedAt)";
                await connection.ExecuteAsync(createCartSql, new { Id = cartId, UserId = userId, CreatedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow });
            }

            // Match on Size/Color too so different weight packs (e.g. 250g vs 1kg)
            // of the same product stay as separate, independently-priced lines.
            var existingSql = @"SELECT Id, Quantity FROM CartItems
                WHERE CartId = @CartId AND ProductId = @ProductId
                  AND COALESCE(Size, '') = COALESCE(@Size, '')
                  AND COALESCE(Color, '') = COALESCE(@Color, '')";
            var existingItem = await connection.QueryFirstOrDefaultAsync<dynamic>(existingSql,
                new { CartId = cartId, cartItemDto.ProductId, cartItemDto.Size, cartItemDto.Color });

            if (existingItem != null)
            {
                await connection.ExecuteAsync("UPDATE CartItems SET Quantity = Quantity + @Quantity, UpdatedAt = @UpdatedAt WHERE Id = @Id",
                    new { Id = existingItem.Id, cartItemDto.Quantity, UpdatedAt = DateTime.UtcNow });
            }
            else
            {
                await connection.ExecuteAsync("INSERT INTO CartItems (Id, CartId, ProductId, Quantity, Size, Color, CreatedAt, UpdatedAt) VALUES (@Id, @CartId, @ProductId, @Quantity, @Size, @Color, @CreatedAt, @UpdatedAt)",
                    new { Id = Guid.NewGuid(), CartId = cartId, cartItemDto.ProductId, cartItemDto.Quantity, cartItemDto.Size, cartItemDto.Color, CreatedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow });
            }

            return true;
        }

        public async Task<bool> UpdateCartItemAsync(Guid cartItemId, UpdateCartItemDto updateDto)
        {
            using var connection = _context.CreateConnection();
            var rowsAffected = await connection.ExecuteAsync("UPDATE CartItems SET Quantity = @Quantity, UpdatedAt = @UpdatedAt WHERE Id = @Id",
                new { Id = cartItemId, updateDto.Quantity, UpdatedAt = DateTime.UtcNow });
            return rowsAffected > 0;
        }

        public async Task<bool> RemoveFromCartAsync(Guid cartItemId)
        {
            using var connection = _context.CreateConnection();
            var rowsAffected = await connection.ExecuteAsync("DELETE FROM CartItems WHERE Id = @Id", new { Id = cartItemId });
            return rowsAffected > 0;
        }

        public async Task<bool> ClearCartAsync(Guid userId)
        {
            using var connection = _context.CreateConnection();
            await connection.ExecuteAsync("DELETE FROM CartItems WHERE CartId IN (SELECT Id FROM ShoppingCarts WHERE UserId = @UserId)", new { UserId = userId });
            return true;
        }
    }
}
