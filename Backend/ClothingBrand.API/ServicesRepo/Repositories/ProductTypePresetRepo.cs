using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class ProductTypePresetRepo : IProductTypePreset
    {
        private readonly DapperContext _context;

        public ProductTypePresetRepo(DapperContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<ProductTypePresetDto>> GetAllAsync(bool includeInactive = false)
        {
            using var connection = _context.CreateConnection();
            var sql = @"
                SELECT
                    Id,
                    PresetKey,
                    Title,
                    Icon,
                    Description,
                    PricingMode,
                    UnitLabel,
                    OptionTypes::text AS OptionTypes,
                    Attributes::text AS Attributes,
                    DisplayOrder,
                    IsActive
                FROM ProductTypePresets
                " + (includeInactive ? "" : "WHERE IsActive = TRUE") + @"
                ORDER BY DisplayOrder, Title";
            return await connection.QueryAsync<ProductTypePresetDto>(sql);
        }

        public async Task<Guid> CreateAsync(ProductTypePresetSaveDto dto)
        {
            using var connection = _context.CreateConnection();
            var sql = @"
                INSERT INTO ProductTypePresets
                (Id, PresetKey, Title, Icon, Description, PricingMode, UnitLabel, OptionTypes, Attributes, DisplayOrder, IsActive, CreatedAt, UpdatedAt)
                VALUES
                (@Id, @PresetKey, @Title, @Icon, @Description, @PricingMode, @UnitLabel, @OptionTypes::jsonb, @Attributes::jsonb, @DisplayOrder, @IsActive, @Now, @Now)
                RETURNING Id";
            var id = Guid.NewGuid();
            await connection.ExecuteAsync(sql, new
            {
                Id = id,
                PresetKey = string.IsNullOrWhiteSpace(dto.PresetKey) ? Guid.NewGuid().ToString("N")[..8] : dto.PresetKey,
                dto.Title,
                Icon = string.IsNullOrWhiteSpace(dto.Icon) ? "bi-box-seam" : dto.Icon,
                dto.Description,
                PricingMode = string.IsNullOrWhiteSpace(dto.PricingMode) ? "fixed" : dto.PricingMode,
                dto.UnitLabel,
                OptionTypes = string.IsNullOrWhiteSpace(dto.OptionTypes) ? "[]" : dto.OptionTypes,
                Attributes = string.IsNullOrWhiteSpace(dto.Attributes) ? "[]" : dto.Attributes,
                dto.DisplayOrder,
                dto.IsActive,
                Now = DateTime.UtcNow
            });
            return id;
        }

        public async Task<bool> UpdateAsync(Guid id, ProductTypePresetSaveDto dto)
        {
            using var connection = _context.CreateConnection();
            var sql = @"
                UPDATE ProductTypePresets SET
                    PresetKey = @PresetKey,
                    Title = @Title,
                    Icon = @Icon,
                    Description = @Description,
                    PricingMode = @PricingMode,
                    UnitLabel = @UnitLabel,
                    OptionTypes = @OptionTypes::jsonb,
                    Attributes = @Attributes::jsonb,
                    DisplayOrder = @DisplayOrder,
                    IsActive = @IsActive,
                    UpdatedAt = @Now
                WHERE Id = @Id";
            var rows = await connection.ExecuteAsync(sql, new
            {
                Id = id,
                PresetKey = string.IsNullOrWhiteSpace(dto.PresetKey) ? Guid.NewGuid().ToString("N")[..8] : dto.PresetKey,
                dto.Title,
                Icon = string.IsNullOrWhiteSpace(dto.Icon) ? "bi-box-seam" : dto.Icon,
                dto.Description,
                PricingMode = string.IsNullOrWhiteSpace(dto.PricingMode) ? "fixed" : dto.PricingMode,
                dto.UnitLabel,
                OptionTypes = string.IsNullOrWhiteSpace(dto.OptionTypes) ? "[]" : dto.OptionTypes,
                Attributes = string.IsNullOrWhiteSpace(dto.Attributes) ? "[]" : dto.Attributes,
                dto.DisplayOrder,
                dto.IsActive,
                Now = DateTime.UtcNow
            });
            return rows > 0;
        }

        public async Task<bool> DeleteAsync(Guid id)
        {
            using var connection = _context.CreateConnection();
            var rows = await connection.ExecuteAsync("DELETE FROM ProductTypePresets WHERE Id = @Id", new { Id = id });
            return rows > 0;
        }
    }
}
