using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class TaxClassRepo : ITaxClass
    {
        private readonly DapperContext _context;

        public TaxClassRepo(DapperContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<TaxClassDto>> GetAllAsync(bool includeInactive = false)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    tc.Id,
                    tc.Name,
                    tc.RatePercent,
                    tc.Description,
                    tc.IsActive,
                    tc.CreatedAt,
                    tc.UpdatedAt,
                    COALESCE(pc.cnt, 0) AS ProductCount
                FROM TaxClasses tc
                LEFT JOIN (
                    SELECT TaxClassId, COUNT(*) AS cnt
                    FROM Products
                    WHERE TaxClassId IS NOT NULL
                    GROUP BY TaxClassId
                ) pc ON pc.TaxClassId = tc.Id
                WHERE (@IncludeInactive = TRUE OR tc.IsActive = TRUE)
                ORDER BY tc.RatePercent, tc.Name";

            return await connection.QueryAsync<TaxClassDto>(sql, new { IncludeInactive = includeInactive });
        }

        public async Task<TaxClassDto?> GetByIdAsync(Guid id)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    tc.Id,
                    tc.Name,
                    tc.RatePercent,
                    tc.Description,
                    tc.IsActive,
                    tc.CreatedAt,
                    tc.UpdatedAt,
                    COALESCE(pc.cnt, 0) AS ProductCount
                FROM TaxClasses tc
                LEFT JOIN (
                    SELECT TaxClassId, COUNT(*) AS cnt
                    FROM Products
                    WHERE TaxClassId = @Id
                    GROUP BY TaxClassId
                ) pc ON pc.TaxClassId = tc.Id
                WHERE tc.Id = @Id";

            return await connection.QueryFirstOrDefaultAsync<TaxClassDto>(sql, new { Id = id });
        }

        public async Task<Guid> CreateAsync(TaxClassSaveDto dto)
        {
            using var connection = _context.CreateConnection();

            var id = Guid.NewGuid();
            var sql = @"
                INSERT INTO TaxClasses (Id, Name, RatePercent, Description, IsActive, CreatedAt, UpdatedAt)
                VALUES (@Id, @Name, @RatePercent, @Description, @IsActive, @CreatedAt, @UpdatedAt)";

            await connection.ExecuteAsync(sql, new
            {
                Id = id,
                dto.Name,
                dto.RatePercent,
                dto.Description,
                dto.IsActive,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            });

            return id;
        }

        public async Task<bool> UpdateAsync(Guid id, TaxClassSaveDto dto)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                UPDATE TaxClasses
                SET Name = @Name,
                    RatePercent = @RatePercent,
                    Description = @Description,
                    IsActive = @IsActive,
                    UpdatedAt = @UpdatedAt
                WHERE Id = @Id";

            var rowsAffected = await connection.ExecuteAsync(sql, new
            {
                Id = id,
                dto.Name,
                dto.RatePercent,
                dto.Description,
                dto.IsActive,
                UpdatedAt = DateTime.UtcNow
            });

            return rowsAffected > 0;
        }

        public async Task<DeleteResultDto> DeleteAsync(Guid id)
        {
            using var connection = _context.CreateConnection();

            var exists = await connection.ExecuteScalarAsync<int>(
                "SELECT COUNT(*) FROM TaxClasses WHERE Id = @Id",
                new { Id = id });

            if (exists == 0)
            {
                return new DeleteResultDto
                {
                    Success = false,
                    Message = "Tax class not found",
                    ActionTaken = DeleteAction.Blocked
                };
            }

            var linkedProducts = await connection.ExecuteScalarAsync<int>(
                "SELECT COUNT(*) FROM Products WHERE TaxClassId = @Id",
                new { Id = id });

            if (linkedProducts > 0)
            {
                // Soft delete — preserve historical references on products and orders
                await connection.ExecuteAsync(@"
                    UPDATE TaxClasses
                    SET IsActive = FALSE, UpdatedAt = @UpdatedAt
                    WHERE Id = @Id",
                    new { Id = id, UpdatedAt = DateTime.UtcNow });

                return new DeleteResultDto
                {
                    Success = true,
                    Message = $"Tax class deactivated (soft delete) — {linkedProducts} product(s) still reference it.",
                    ActionTaken = DeleteAction.SoftDeleted,
                    LinkedItemsCount = linkedProducts
                };
            }

            var rowsAffected = await connection.ExecuteAsync(
                "DELETE FROM TaxClasses WHERE Id = @Id",
                new { Id = id });

            return new DeleteResultDto
            {
                Success = rowsAffected > 0,
                Message = rowsAffected > 0 ? "Tax class deleted successfully" : "Failed to delete tax class",
                ActionTaken = rowsAffected > 0 ? DeleteAction.HardDeleted : DeleteAction.Blocked
            };
        }

        public async Task<bool> ToggleActiveAsync(Guid id)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                UPDATE TaxClasses
                SET IsActive = NOT IsActive,
                    UpdatedAt = @UpdatedAt
                WHERE Id = @Id";

            var rowsAffected = await connection.ExecuteAsync(sql, new
            {
                Id = id,
                UpdatedAt = DateTime.UtcNow
            });

            return rowsAffected > 0;
        }
    }
}
