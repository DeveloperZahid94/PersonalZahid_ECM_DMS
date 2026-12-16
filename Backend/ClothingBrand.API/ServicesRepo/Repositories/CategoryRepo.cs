using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class CategoryRepo : ICategory
    {
        private readonly DapperContext _context;

        public CategoryRepo(DapperContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<CategoryDto>> GetAllCategoriesAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    Id,
                    Name,
                    Slug,
                    Description,
                    ImageUrl,
                    ParentCategoryId,
                    VariantType,
                    pricing_mode AS PricingMode,
                    unit_label AS UnitLabel,
                    option_types::text AS OptionTypes,
                    attributes::text AS Attributes,
                    DisplayOrder,
                    IsActive,
                    CreatedAt,
                    UpdatedAt
                FROM Categories
                WHERE IsActive = true
                ORDER BY DisplayOrder, Name";

            return await connection.QueryAsync<CategoryDto>(sql);
        }

        public async Task<CategoryDto?> GetCategoryByIdAsync(Guid id)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    Id,
                    Name,
                    Slug,
                    Description,
                    ImageUrl,
                    ParentCategoryId,
                    VariantType,
                    pricing_mode AS PricingMode,
                    unit_label AS UnitLabel,
                    option_types::text AS OptionTypes,
                    attributes::text AS Attributes,
                    DisplayOrder,
                    IsActive,
                    CreatedAt,
                    UpdatedAt
                FROM Categories
                WHERE Id = @Id AND IsActive = true";

            return await connection.QueryFirstOrDefaultAsync<CategoryDto>(sql, new { Id = id });
        }

        public async Task<CategoryDto?> GetCategoryBySlugAsync(string slug)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    Id,
                    Name,
                    Slug,
                    Description,
                    ImageUrl,
                    ParentCategoryId,
                    VariantType,
                    pricing_mode AS PricingMode,
                    unit_label AS UnitLabel,
                    option_types::text AS OptionTypes,
                    attributes::text AS Attributes,
                    DisplayOrder,
                    IsActive,
                    CreatedAt,
                    UpdatedAt
                FROM Categories
                WHERE Slug = @Slug AND IsActive = true";

            return await connection.QueryFirstOrDefaultAsync<CategoryDto>(sql, new { Slug = slug });
        }

        public async Task<Guid> CreateCategoryAsync(CategorySaveDto category)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                INSERT INTO Categories (Id, Name, Slug, Description, ImageUrl, ParentCategoryId, VariantType,
                    pricing_mode, unit_label, option_types, attributes, DisplayOrder, IsActive, CreatedAt, UpdatedAt)
                VALUES (@Id, @Name, @Slug, @Description, @ImageUrl, @ParentCategoryId, @VariantType,
                    @PricingMode, @UnitLabel, @OptionTypes::jsonb, @Attributes::jsonb, @DisplayOrder, @IsActive, @CreatedAt, @UpdatedAt)
                RETURNING Id";

            var id = Guid.NewGuid();
            await connection.ExecuteAsync(sql, new
            {
                Id = id,
                category.Name,
                category.Slug,
                category.Description,
                category.ImageUrl,
                category.ParentCategoryId,
                VariantType = string.IsNullOrWhiteSpace(category.VariantType) ? "simple" : category.VariantType,
                PricingMode = string.IsNullOrWhiteSpace(category.PricingMode) ? "fixed" : category.PricingMode,
                category.UnitLabel,
                OptionTypes = string.IsNullOrWhiteSpace(category.OptionTypes) ? "[]" : category.OptionTypes,
                Attributes = string.IsNullOrWhiteSpace(category.Attributes) ? "[]" : category.Attributes,
                category.DisplayOrder,
                category.IsActive,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            });

            return id;
        }

        public async Task<bool> UpdateCategoryAsync(Guid id, CategorySaveDto category)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                UPDATE Categories
                SET Name = @Name,
                    Slug = @Slug,
                    Description = @Description,
                    ImageUrl = @ImageUrl,
                    ParentCategoryId = @ParentCategoryId,
                    VariantType = @VariantType,
                    pricing_mode = @PricingMode,
                    unit_label = @UnitLabel,
                    option_types = @OptionTypes::jsonb,
                    attributes = @Attributes::jsonb,
                    DisplayOrder = @DisplayOrder,
                    IsActive = @IsActive,
                    UpdatedAt = @UpdatedAt
                WHERE Id = @Id";

            var rowsAffected = await connection.ExecuteAsync(sql, new
            {
                Id = id,
                category.Name,
                category.Slug,
                category.Description,
                category.ImageUrl,
                category.ParentCategoryId,
                VariantType = string.IsNullOrWhiteSpace(category.VariantType) ? "simple" : category.VariantType,
                PricingMode = string.IsNullOrWhiteSpace(category.PricingMode) ? "fixed" : category.PricingMode,
                category.UnitLabel,
                OptionTypes = string.IsNullOrWhiteSpace(category.OptionTypes) ? "[]" : category.OptionTypes,
                Attributes = string.IsNullOrWhiteSpace(category.Attributes) ? "[]" : category.Attributes,
                category.DisplayOrder,
                category.IsActive,
                UpdatedAt = DateTime.UtcNow
            });

            return rowsAffected > 0;
        }

        public async Task<DeleteResultDto> DeleteCategoryAsync(Guid id)
        {
            using var connection = _context.CreateConnection();

            // Check if category exists
            var categoryExists = await connection.ExecuteScalarAsync<int>(
                "SELECT COUNT(*) FROM Categories WHERE Id = @Id",
                new { Id = id });

            if (categoryExists == 0)
            {
                return new DeleteResultDto
                {
                    Success = false,
                    Message = "Category not found",
                    ActionTaken = DeleteAction.Blocked
                };
            }

            // Check for linked products (both active and inactive)
            var linkedProductsCount = await connection.ExecuteScalarAsync<int>(
                "SELECT COUNT(*) FROM Products WHERE CategoryId = @CategoryId",
                new { CategoryId = id });

            if (linkedProductsCount > 0)
            {
                return new DeleteResultDto
                {
                    Success = false,
                    Message = $"Cannot delete category. There are {linkedProductsCount} product(s) linked to this category. Please remove or reassign the products first.",
                    ActionTaken = DeleteAction.Blocked,
                    LinkedItemsCount = linkedProductsCount
                };
            }

            // Check for recent orders on products in this category (within 30 days)
            var recentOrdersCount = await connection.ExecuteScalarAsync<int>(@"
                SELECT COUNT(DISTINCT o.Id)
                FROM Orders o
                INNER JOIN OrderItems oi ON o.Id = oi.OrderId
                INNER JOIN Products p ON oi.ProductId = p.Id
                WHERE p.CategoryId = @CategoryId
                AND o.CreatedAt >= @ThirtyDaysAgo",
                new { CategoryId = id, ThirtyDaysAgo = DateTime.UtcNow.AddDays(-30) });

            if (recentOrdersCount > 0)
            {
                // Soft delete - make inactive
                var softDeleteSql = @"
                    UPDATE Categories
                    SET IsActive = false,
                        UpdatedAt = @UpdatedAt
                    WHERE Id = @Id";

                await connection.ExecuteAsync(softDeleteSql, new { Id = id, UpdatedAt = DateTime.UtcNow });

                return new DeleteResultDto
                {
                    Success = true,
                    Message = $"Category has been deactivated (soft deleted) because there are {recentOrdersCount} order(s) within the last 30 days.",
                    ActionTaken = DeleteAction.SoftDeleted,
                    LinkedItemsCount = recentOrdersCount
                };
            }

            // Hard delete - no products linked and no recent orders
            var hardDeleteSql = "DELETE FROM Categories WHERE Id = @Id";
            var rowsAffected = await connection.ExecuteAsync(hardDeleteSql, new { Id = id });

            return new DeleteResultDto
            {
                Success = rowsAffected > 0,
                Message = rowsAffected > 0 ? "Category deleted successfully" : "Failed to delete category",
                ActionTaken = rowsAffected > 0 ? DeleteAction.HardDeleted : DeleteAction.Blocked
            };
        }
    }
}
