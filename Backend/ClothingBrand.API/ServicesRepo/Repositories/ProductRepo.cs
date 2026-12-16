using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class ProductRepo : IProduct
    {
        private readonly DapperContext _context;

        public ProductRepo(DapperContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<ProductDto>> GetAllProductsAsync()
        {
            using var connection = _context.CreateConnection();

            var productSql = @"
                SELECT
                    p.Id,
                    p.Name,
                    p.Slug,
                    p.Description,
                    p.ShortDescription,
                    p.SKU,
                    p.Price,
                    p.CompareAtPrice,
                    p.CategoryId,
                    c.Name as CategoryName,
                    c.pricing_mode AS CategoryPricingMode,
                    c.unit_label AS CategoryUnitLabel,
                    c.attributes::text AS CategoryAttributes,
                    p.IsActive,
                    p.IsFeatured,
                    p.Stock,
                    p.LowStockThreshold,
                    p.CreatedAt,
                    p.UpdatedAt,
                    p.TaxClassId,
                    p.HsnCode,
                    p.IsTaxable,
                    p.SizeChartId,
                    sc.Name as SizeChartName,
                    tc.Name as TaxClassName,
                    tc.RatePercent as TaxRatePercent,
                    p.attribute_values::text AS AttributeValues
                FROM Products p
                LEFT JOIN Categories c ON p.CategoryId = c.Id
                LEFT JOIN TaxClasses tc ON p.TaxClassId = tc.Id
                LEFT JOIN sizecharts sc ON p.SizeChartId = sc.Id
                ORDER BY p.CreatedAt DESC";

            var products = (await connection.QueryAsync<ProductDto>(productSql)).ToList();

            // Fetch images, colors, and sizes for all products
            if (products.Any())
            {
                var productIds = products.Select(p => p.Id).ToArray();

                // Fetch images
                var imageSql = "SELECT * FROM ProductImages WHERE ProductId = ANY(@ProductIds) ORDER BY DisplayOrder";
                var images = await connection.QueryAsync<ProductImageDto>(imageSql, new { ProductIds = productIds });

                // Fetch colors
                var colorSql = "SELECT * FROM ProductColors WHERE ProductId = ANY(@ProductIds) ORDER BY DisplayOrder";
                var colors = await connection.QueryAsync<ProductColorDto>(colorSql, new { ProductIds = productIds });

                // Fetch sizes
                var sizeSql = "SELECT * FROM ProductSizes WHERE ProductId = ANY(@ProductIds) ORDER BY DisplayOrder";
                var sizes = await connection.QueryAsync<ProductSizeDto>(sizeSql, new { ProductIds = productIds });

                // Group by product
                var imagesByProduct = images.GroupBy(img => img.ProductId).ToDictionary(g => g.Key, g => g.ToList());
                var colorsByProduct = colors.GroupBy(c => c.ProductId).ToDictionary(g => g.Key, g => g.ToList());
                var sizesByProduct = sizes.GroupBy(s => s.ProductId).ToDictionary(g => g.Key, g => g.ToList());

                // Assign to products
                foreach (var product in products)
                {
                    product.Images = imagesByProduct.ContainsKey(product.Id) ? imagesByProduct[product.Id] : new List<ProductImageDto>();
                    product.Colors = colorsByProduct.ContainsKey(product.Id) ? colorsByProduct[product.Id] : new List<ProductColorDto>();
                    product.Sizes = sizesByProduct.ContainsKey(product.Id) ? sizesByProduct[product.Id] : new List<ProductSizeDto>();
                }
            }

            return products;
        }

        public async Task<ProductDto?> GetProductByIdAsync(Guid id)
        {
            using var connection = _context.CreateConnection();

            var productSql = @"
                SELECT
                    p.Id,
                    p.Name,
                    p.Slug,
                    p.Description,
                    p.ShortDescription,
                    p.SKU,
                    p.Price,
                    p.CompareAtPrice,
                    p.CategoryId,
                    c.Name as CategoryName,
                    c.pricing_mode AS CategoryPricingMode,
                    c.unit_label AS CategoryUnitLabel,
                    c.attributes::text AS CategoryAttributes,
                    p.IsActive,
                    p.IsFeatured,
                    p.Stock,
                    p.LowStockThreshold,
                    p.CreatedAt,
                    p.UpdatedAt,
                    p.TaxClassId,
                    p.HsnCode,
                    p.IsTaxable,
                    p.SizeChartId,
                    sc.Name as SizeChartName,
                    tc.Name as TaxClassName,
                    tc.RatePercent as TaxRatePercent,
                    p.attribute_values::text AS AttributeValues
                FROM Products p
                LEFT JOIN Categories c ON p.CategoryId = c.Id
                LEFT JOIN TaxClasses tc ON p.TaxClassId = tc.Id
                LEFT JOIN sizecharts sc ON p.SizeChartId = sc.Id
                WHERE p.Id = @Id";

            var product = await connection.QueryFirstOrDefaultAsync<ProductDto>(productSql, new { Id = id });

            if (product != null)
            {
                // Fetch images for this product
                var imageSql = "SELECT * FROM ProductImages WHERE ProductId = @ProductId ORDER BY DisplayOrder";
                var images = await connection.QueryAsync<ProductImageDto>(imageSql, new { ProductId = id });
                product.Images = images.ToList();

                // Fetch colors for this product
                var colorSql = "SELECT * FROM ProductColors WHERE ProductId = @ProductId ORDER BY DisplayOrder";
                var colors = await connection.QueryAsync<ProductColorDto>(colorSql, new { ProductId = id });
                product.Colors = colors.ToList();

                // Fetch sizes for this product
                var sizeSql = "SELECT * FROM ProductSizes WHERE ProductId = @ProductId ORDER BY DisplayOrder";
                var sizes = await connection.QueryAsync<ProductSizeDto>(sizeSql, new { ProductId = id });
                product.Sizes = sizes.ToList();
            }

            return product;
        }

        public async Task<ProductDto?> GetProductBySlugAsync(string slug)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    p.Id,
                    p.Name,
                    p.Slug,
                    p.Description,
                    p.ShortDescription,
                    p.SKU,
                    p.Price,
                    p.CompareAtPrice,
                    p.CategoryId,
                    c.Name as CategoryName,
                    c.pricing_mode AS CategoryPricingMode,
                    c.unit_label AS CategoryUnitLabel,
                    c.attributes::text AS CategoryAttributes,
                    p.IsActive,
                    p.IsFeatured,
                    p.Stock,
                    p.LowStockThreshold,
                    p.CreatedAt,
                    p.UpdatedAt,
                    p.TaxClassId,
                    p.HsnCode,
                    p.IsTaxable,
                    p.SizeChartId,
                    sc.Name as SizeChartName,
                    tc.Name as TaxClassName,
                    tc.RatePercent as TaxRatePercent,
                    p.attribute_values::text AS AttributeValues
                FROM Products p
                LEFT JOIN Categories c ON p.CategoryId = c.Id
                LEFT JOIN TaxClasses tc ON p.TaxClassId = tc.Id
                LEFT JOIN sizecharts sc ON p.SizeChartId = sc.Id
                WHERE p.Slug = @Slug AND p.IsActive = true";

            var product = await connection.QueryFirstOrDefaultAsync<ProductDto>(sql, new { Slug = slug });

            if (product != null)
            {
                // Fetch images for this product
                var imageSql = "SELECT * FROM ProductImages WHERE ProductId = @ProductId ORDER BY DisplayOrder";
                var images = await connection.QueryAsync<ProductImageDto>(imageSql, new { ProductId = product.Id });
                product.Images = images.ToList();

                // Fetch colors for this product
                var colorSql = "SELECT * FROM ProductColors WHERE ProductId = @ProductId ORDER BY DisplayOrder";
                var colors = await connection.QueryAsync<ProductColorDto>(colorSql, new { ProductId = product.Id });
                product.Colors = colors.ToList();

                // Fetch sizes for this product
                var sizeSql = "SELECT * FROM ProductSizes WHERE ProductId = @ProductId ORDER BY DisplayOrder";
                var sizes = await connection.QueryAsync<ProductSizeDto>(sizeSql, new { ProductId = product.Id });
                product.Sizes = sizes.ToList();
            }

            return product;
        }

        public async Task<IEnumerable<ProductDto>> GetProductsByCategoryAsync(Guid categoryId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    p.Id,
                    p.Name,
                    p.Slug,
                    p.Description,
                    p.ShortDescription,
                    p.SKU,
                    p.Price,
                    p.CompareAtPrice,
                    p.CategoryId,
                    c.Name as CategoryName,
                    c.pricing_mode AS CategoryPricingMode,
                    c.unit_label AS CategoryUnitLabel,
                    c.attributes::text AS CategoryAttributes,
                    p.IsActive,
                    p.IsFeatured,
                    p.Stock,
                    p.LowStockThreshold,
                    p.CreatedAt,
                    p.UpdatedAt,
                    p.TaxClassId,
                    p.HsnCode,
                    p.IsTaxable,
                    p.SizeChartId,
                    sc.Name as SizeChartName,
                    tc.Name as TaxClassName,
                    tc.RatePercent as TaxRatePercent,
                    p.attribute_values::text AS AttributeValues
                FROM Products p
                LEFT JOIN Categories c ON p.CategoryId = c.Id
                LEFT JOIN TaxClasses tc ON p.TaxClassId = tc.Id
                LEFT JOIN sizecharts sc ON p.SizeChartId = sc.Id
                WHERE p.CategoryId = @CategoryId AND p.IsActive = true
                ORDER BY p.CreatedAt DESC";

            return await connection.QueryAsync<ProductDto>(sql, new { CategoryId = categoryId });
        }

        public async Task<IEnumerable<ProductDto>> GetFeaturedProductsAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    p.Id,
                    p.Name,
                    p.Slug,
                    p.Description,
                    p.ShortDescription,
                    p.SKU,
                    p.Price,
                    p.CompareAtPrice,
                    p.CategoryId,
                    c.Name as CategoryName,
                    c.pricing_mode AS CategoryPricingMode,
                    c.unit_label AS CategoryUnitLabel,
                    c.attributes::text AS CategoryAttributes,
                    p.IsActive,
                    p.IsFeatured,
                    p.Stock,
                    p.LowStockThreshold,
                    p.CreatedAt,
                    p.UpdatedAt,
                    p.TaxClassId,
                    p.HsnCode,
                    p.IsTaxable,
                    p.SizeChartId,
                    sc.Name as SizeChartName,
                    tc.Name as TaxClassName,
                    tc.RatePercent as TaxRatePercent,
                    p.attribute_values::text AS AttributeValues
                FROM Products p
                LEFT JOIN Categories c ON p.CategoryId = c.Id
                LEFT JOIN TaxClasses tc ON p.TaxClassId = tc.Id
                LEFT JOIN sizecharts sc ON p.SizeChartId = sc.Id
                WHERE p.IsFeatured = true AND p.IsActive = true
                ORDER BY p.CreatedAt DESC";

            var products = (await connection.QueryAsync<ProductDto>(sql)).ToList();

            // Fetch images, colors, and sizes for all featured products
            if (products.Any())
            {
                var productIds = products.Select(p => p.Id).ToArray();

                // Fetch images
                var imageSql = "SELECT * FROM ProductImages WHERE ProductId = ANY(@ProductIds) ORDER BY DisplayOrder";
                var images = await connection.QueryAsync<ProductImageDto>(imageSql, new { ProductIds = productIds });

                // Fetch colors
                var colorSql = "SELECT * FROM ProductColors WHERE ProductId = ANY(@ProductIds) ORDER BY DisplayOrder";
                var colors = await connection.QueryAsync<ProductColorDto>(colorSql, new { ProductIds = productIds });

                // Fetch sizes
                var sizeSql = "SELECT * FROM ProductSizes WHERE ProductId = ANY(@ProductIds) ORDER BY DisplayOrder";
                var sizes = await connection.QueryAsync<ProductSizeDto>(sizeSql, new { ProductIds = productIds });

                // Group by product
                var imagesByProduct = images.GroupBy(img => img.ProductId).ToDictionary(g => g.Key, g => g.ToList());
                var colorsByProduct = colors.GroupBy(c => c.ProductId).ToDictionary(g => g.Key, g => g.ToList());
                var sizesByProduct = sizes.GroupBy(s => s.ProductId).ToDictionary(g => g.Key, g => g.ToList());

                // Assign to products
                foreach (var product in products)
                {
                    product.Images = imagesByProduct.ContainsKey(product.Id) ? imagesByProduct[product.Id] : new List<ProductImageDto>();
                    product.Colors = colorsByProduct.ContainsKey(product.Id) ? colorsByProduct[product.Id] : new List<ProductColorDto>();
                    product.Sizes = sizesByProduct.ContainsKey(product.Id) ? sizesByProduct[product.Id] : new List<ProductSizeDto>();
                }
            }

            return products;
        }

        public async Task<IEnumerable<ProductDto>> GetLowStockProductsAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    p.Id,
                    p.Name,
                    p.Slug,
                    p.Description,
                    p.ShortDescription,
                    p.SKU,
                    p.Price,
                    p.CompareAtPrice,
                    p.CategoryId,
                    c.Name as CategoryName,
                    c.pricing_mode AS CategoryPricingMode,
                    c.unit_label AS CategoryUnitLabel,
                    c.attributes::text AS CategoryAttributes,
                    p.IsActive,
                    p.IsFeatured,
                    p.Stock,
                    p.LowStockThreshold,
                    p.CreatedAt,
                    p.UpdatedAt,
                    p.TaxClassId,
                    p.HsnCode,
                    p.IsTaxable,
                    p.SizeChartId,
                    sc.Name as SizeChartName,
                    tc.Name as TaxClassName,
                    tc.RatePercent as TaxRatePercent,
                    p.attribute_values::text AS AttributeValues
                FROM Products p
                LEFT JOIN Categories c ON p.CategoryId = c.Id
                LEFT JOIN TaxClasses tc ON p.TaxClassId = tc.Id
                LEFT JOIN sizecharts sc ON p.SizeChartId = sc.Id
                WHERE p.Stock <= p.LowStockThreshold AND p.IsActive = true
                ORDER BY p.Stock ASC";

            return await connection.QueryAsync<ProductDto>(sql);
        }

        public async Task<Guid> CreateProductAsync(ProductSaveDto product)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                INSERT INTO Products
                (Id, Name, Slug, Description, ShortDescription, SKU, Price, CompareAtPrice, CategoryId,
                 IsActive, IsFeatured, Stock, LowStockThreshold, TaxClassId, HsnCode, IsTaxable, SizeChartId, attribute_values, CreatedAt, UpdatedAt)
                VALUES
                (@Id, @Name, @Slug, @Description, @ShortDescription, @SKU, @Price, @CompareAtPrice, @CategoryId,
                 @IsActive, @IsFeatured, @Stock, @LowStockThreshold, @TaxClassId, @HsnCode, @IsTaxable, @SizeChartId, @AttributeValues::jsonb, @CreatedAt, @UpdatedAt)
                RETURNING Id";

            var id = Guid.NewGuid();
            await connection.ExecuteAsync(sql, new
            {
                Id = id,
                product.Name,
                product.Slug,
                product.Description,
                product.ShortDescription,
                product.SKU,
                product.Price,
                product.CompareAtPrice,
                product.CategoryId,
                product.IsActive,
                product.IsFeatured,
                product.Stock,
                product.LowStockThreshold,
                product.TaxClassId,
                product.HsnCode,
                product.IsTaxable,
                product.SizeChartId,
                AttributeValues = string.IsNullOrWhiteSpace(product.AttributeValues) ? "{}" : product.AttributeValues,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            });

            // Insert product images
            if (product.Images != null && product.Images.Any())
            {
                var imageSql = @"
                    INSERT INTO ProductImages
                    (Id, ProductId, ImageUrl, AltText, DisplayOrder, IsPrimary, CreatedAt)
                    VALUES
                    (@Id, @ProductId, @ImageUrl, @AltText, @DisplayOrder, @IsPrimary, @CreatedAt)";

                foreach (var image in product.Images)
                {
                    await connection.ExecuteAsync(imageSql, new
                    {
                        Id = Guid.NewGuid(),
                        ProductId = id,
                        image.ImageUrl,
                        image.AltText,
                        image.DisplayOrder,
                        image.IsPrimary,
                        CreatedAt = DateTime.UtcNow
                    });
                }
            }

            // Insert product colors
            if (product.Colors != null && product.Colors.Any())
            {
                var colorSql = @"
                    INSERT INTO ProductColors
                    (Id, ProductId, Name, ColorCode, DisplayOrder, CreatedAt)
                    VALUES
                    (@Id, @ProductId, @Name, @ColorCode, @DisplayOrder, @CreatedAt)";

                foreach (var color in product.Colors)
                {
                    await connection.ExecuteAsync(colorSql, new
                    {
                        Id = Guid.NewGuid(),
                        ProductId = id,
                        color.Name,
                        color.ColorCode,
                        color.DisplayOrder,
                        CreatedAt = DateTime.UtcNow
                    });
                }
            }

            // Insert product sizes
            if (product.Sizes != null && product.Sizes.Any())
            {
                var sizeSql = @"
                    INSERT INTO ProductSizes
                    (Id, ProductId, Name, DisplayOrder, Stock, Price, CreatedAt)
                    VALUES
                    (@Id, @ProductId, @Name, @DisplayOrder, @Stock, @Price, @CreatedAt)";

                foreach (var size in product.Sizes)
                {
                    await connection.ExecuteAsync(sizeSql, new
                    {
                        Id = Guid.NewGuid(),
                        ProductId = id,
                        size.Name,
                        size.DisplayOrder,
                        size.Stock,
                        size.Price,
                        CreatedAt = DateTime.UtcNow
                    });
                }
            }

            return id;
        }

        public async Task<bool> UpdateProductAsync(Guid id, ProductSaveDto product)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                UPDATE Products
                SET Name = @Name,
                    Slug = @Slug,
                    Description = @Description,
                    ShortDescription = @ShortDescription,
                    SKU = @SKU,
                    Price = @Price,
                    CompareAtPrice = @CompareAtPrice,
                    CategoryId = @CategoryId,
                    IsActive = @IsActive,
                    IsFeatured = @IsFeatured,
                    Stock = @Stock,
                    LowStockThreshold = @LowStockThreshold,
                    TaxClassId = @TaxClassId,
                    HsnCode = @HsnCode,
                    IsTaxable = @IsTaxable,
                    SizeChartId = @SizeChartId,
                    attribute_values = @AttributeValues::jsonb,
                    UpdatedAt = @UpdatedAt
                WHERE Id = @Id";

            var rowsAffected = await connection.ExecuteAsync(sql, new
            {
                Id = id,
                product.Name,
                product.Slug,
                product.Description,
                product.ShortDescription,
                product.SKU,
                product.Price,
                product.CompareAtPrice,
                product.CategoryId,
                product.IsActive,
                product.IsFeatured,
                product.Stock,
                product.LowStockThreshold,
                product.TaxClassId,
                product.HsnCode,
                product.IsTaxable,
                product.SizeChartId,
                AttributeValues = string.IsNullOrWhiteSpace(product.AttributeValues) ? "{}" : product.AttributeValues,
                UpdatedAt = DateTime.UtcNow
            });

            // Update product images
            if (product.Images != null)
            {
                // Delete existing images
                var deleteSql = "DELETE FROM ProductImages WHERE ProductId = @ProductId";
                await connection.ExecuteAsync(deleteSql, new { ProductId = id });

                // Insert new images
                if (product.Images.Any())
                {
                    var imageSql = @"
                        INSERT INTO ProductImages
                        (Id, ProductId, ImageUrl, AltText, DisplayOrder, IsPrimary, CreatedAt)
                        VALUES
                        (@Id, @ProductId, @ImageUrl, @AltText, @DisplayOrder, @IsPrimary, @CreatedAt)";

                    foreach (var image in product.Images)
                    {
                        await connection.ExecuteAsync(imageSql, new
                        {
                            Id = Guid.NewGuid(),
                            ProductId = id,
                            image.ImageUrl,
                            image.AltText,
                            image.DisplayOrder,
                            image.IsPrimary,
                            CreatedAt = DateTime.UtcNow
                        });
                    }
                }
            }

            // Update product colors
            if (product.Colors != null)
            {
                // Delete existing colors
                var deleteColorSql = "DELETE FROM ProductColors WHERE ProductId = @ProductId";
                await connection.ExecuteAsync(deleteColorSql, new { ProductId = id });

                // Insert new colors
                if (product.Colors.Any())
                {
                    var colorSql = @"
                        INSERT INTO ProductColors
                        (Id, ProductId, Name, ColorCode, DisplayOrder, CreatedAt)
                        VALUES
                        (@Id, @ProductId, @Name, @ColorCode, @DisplayOrder, @CreatedAt)";

                    foreach (var color in product.Colors)
                    {
                        await connection.ExecuteAsync(colorSql, new
                        {
                            Id = Guid.NewGuid(),
                            ProductId = id,
                            color.Name,
                            color.ColorCode,
                            color.DisplayOrder,
                            CreatedAt = DateTime.UtcNow
                        });
                    }
                }
            }

            // Update product sizes
            if (product.Sizes != null)
            {
                // Delete existing sizes
                var deleteSizeSql = "DELETE FROM ProductSizes WHERE ProductId = @ProductId";
                await connection.ExecuteAsync(deleteSizeSql, new { ProductId = id });

                // Insert new sizes
                if (product.Sizes.Any())
                {
                    var sizeSql = @"
                        INSERT INTO ProductSizes
                        (Id, ProductId, Name, DisplayOrder, Stock, Price, CreatedAt)
                        VALUES
                        (@Id, @ProductId, @Name, @DisplayOrder, @Stock, @Price, @CreatedAt)";

                    foreach (var size in product.Sizes)
                    {
                        await connection.ExecuteAsync(sizeSql, new
                        {
                            Id = Guid.NewGuid(),
                            ProductId = id,
                            size.Name,
                            size.DisplayOrder,
                            size.Stock,
                            size.Price,
                            CreatedAt = DateTime.UtcNow
                        });
                    }
                }
            }

            return rowsAffected > 0;
        }

        public async Task<DeleteResultDto> DeleteProductAsync(Guid id)
        {
            using var connection = _context.CreateConnection();

            // Check if product exists
            var productExists = await connection.ExecuteScalarAsync<int>(
                "SELECT COUNT(*) FROM Products WHERE Id = @Id",
                new { Id = id });

            if (productExists == 0)
            {
                return new DeleteResultDto
                {
                    Success = false,
                    Message = "Product not found",
                    ActionTaken = DeleteAction.Blocked
                };
            }

            // Check for active orders (Pending, Processing, Shipped statuses)
            var activeOrdersCount = await connection.ExecuteScalarAsync<int>(@"
                SELECT COUNT(DISTINCT o.Id)
                FROM Orders o
                INNER JOIN OrderItems oi ON o.Id = oi.OrderId
                WHERE oi.ProductId = @ProductId
                AND o.Status IN ('Pending', 'Processing', 'Shipped')",
                new { ProductId = id });

            if (activeOrdersCount > 0)
            {
                return new DeleteResultDto
                {
                    Success = false,
                    Message = $"Cannot delete product. There are {activeOrdersCount} active order(s) containing this product.",
                    ActionTaken = DeleteAction.Blocked,
                    LinkedItemsCount = activeOrdersCount
                };
            }

            // Check for recent orders (within 30 days) - completed or cancelled
            var recentOrdersCount = await connection.ExecuteScalarAsync<int>(@"
                SELECT COUNT(DISTINCT o.Id)
                FROM Orders o
                INNER JOIN OrderItems oi ON o.Id = oi.OrderId
                WHERE oi.ProductId = @ProductId
                AND o.CreatedAt >= @ThirtyDaysAgo",
                new { ProductId = id, ThirtyDaysAgo = DateTime.UtcNow.AddDays(-30) });

            if (recentOrdersCount > 0)
            {
                // Soft delete - make inactive
                var softDeleteSql = @"
                    UPDATE Products
                    SET IsActive = false,
                        UpdatedAt = @UpdatedAt
                    WHERE Id = @Id";

                await connection.ExecuteAsync(softDeleteSql, new { Id = id, UpdatedAt = DateTime.UtcNow });

                return new DeleteResultDto
                {
                    Success = true,
                    Message = $"Product has been deactivated (soft deleted) because there are {recentOrdersCount} order(s) within the last 30 days.",
                    ActionTaken = DeleteAction.SoftDeleted,
                    LinkedItemsCount = recentOrdersCount
                };
            }

            // Hard delete - no active orders and no recent orders
            // First delete related data (images, colors, sizes)
            await connection.ExecuteAsync("DELETE FROM ProductImages WHERE ProductId = @ProductId", new { ProductId = id });
            await connection.ExecuteAsync("DELETE FROM ProductColors WHERE ProductId = @ProductId", new { ProductId = id });
            await connection.ExecuteAsync("DELETE FROM ProductSizes WHERE ProductId = @ProductId", new { ProductId = id });

            // Delete the product
            var hardDeleteSql = "DELETE FROM Products WHERE Id = @Id";
            var rowsAffected = await connection.ExecuteAsync(hardDeleteSql, new { Id = id });

            return new DeleteResultDto
            {
                Success = rowsAffected > 0,
                Message = rowsAffected > 0 ? "Product deleted successfully" : "Failed to delete product",
                ActionTaken = rowsAffected > 0 ? DeleteAction.HardDeleted : DeleteAction.Blocked
            };
        }
    }
}
