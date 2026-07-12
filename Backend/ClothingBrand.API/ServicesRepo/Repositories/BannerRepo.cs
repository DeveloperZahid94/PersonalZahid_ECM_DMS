using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class BannerRepo : IBanner
    {
        private readonly DapperContext _context;

        public BannerRepo(DapperContext context)
        {
            _context = context;
        }

        #region Banner CRUD

        public async Task<IEnumerable<BannerDto>> GetAllBannersAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT Id, Title, Subtitle, Description, ImageUrl,
                       ButtonText, ButtonLink, SecondaryButtonText, SecondaryButtonLink,
                       DisplayOrder, IsActive, CreatedAt, UpdatedAt
                FROM Banners
                ORDER BY DisplayOrder ASC, CreatedAt DESC";

            return await connection.QueryAsync<BannerDto>(sql);
        }

        public async Task<IEnumerable<BannerDto>> GetActiveBannersAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT Id, Title, Subtitle, Description, ImageUrl,
                       ButtonText, ButtonLink, SecondaryButtonText, SecondaryButtonLink,
                       DisplayOrder, IsActive, CreatedAt, UpdatedAt
                FROM Banners
                WHERE IsActive = true
                ORDER BY DisplayOrder ASC, CreatedAt DESC
                LIMIT 3";

            return await connection.QueryAsync<BannerDto>(sql);
        }

        public async Task<BannerDto?> GetBannerByIdAsync(Guid id)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT Id, Title, Subtitle, Description, ImageUrl,
                       ButtonText, ButtonLink, SecondaryButtonText, SecondaryButtonLink,
                       DisplayOrder, IsActive, CreatedAt, UpdatedAt
                FROM Banners
                WHERE Id = @Id";

            return await connection.QueryFirstOrDefaultAsync<BannerDto>(sql, new { Id = id });
        }

        public async Task<Guid> CreateBannerAsync(BannerSaveDto banner)
        {
            using var connection = _context.CreateConnection();

            var id = Guid.NewGuid();
            var sql = @"
                INSERT INTO Banners (Id, Title, Subtitle, Description, ImageUrl,
                                     ButtonText, ButtonLink, SecondaryButtonText, SecondaryButtonLink,
                                     DisplayOrder, IsActive, CreatedAt, UpdatedAt)
                VALUES (@Id, @Title, @Subtitle, @Description, @ImageUrl,
                        @ButtonText, @ButtonLink, @SecondaryButtonText, @SecondaryButtonLink,
                        @DisplayOrder, @IsActive, @CreatedAt, @UpdatedAt)
                RETURNING Id";

            await connection.ExecuteAsync(sql, new
            {
                Id = id,
                banner.Title,
                banner.Subtitle,
                banner.Description,
                banner.ImageUrl,
                banner.ButtonText,
                banner.ButtonLink,
                banner.SecondaryButtonText,
                banner.SecondaryButtonLink,
                banner.DisplayOrder,
                banner.IsActive,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            });

            return id;
        }

        public async Task<bool> UpdateBannerAsync(Guid id, BannerSaveDto banner)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                UPDATE Banners
                SET Title = @Title,
                    Subtitle = @Subtitle,
                    Description = @Description,
                    ImageUrl = @ImageUrl,
                    ButtonText = @ButtonText,
                    ButtonLink = @ButtonLink,
                    SecondaryButtonText = @SecondaryButtonText,
                    SecondaryButtonLink = @SecondaryButtonLink,
                    DisplayOrder = @DisplayOrder,
                    IsActive = @IsActive,
                    UpdatedAt = @UpdatedAt
                WHERE Id = @Id";

            var rowsAffected = await connection.ExecuteAsync(sql, new
            {
                Id = id,
                banner.Title,
                banner.Subtitle,
                banner.Description,
                banner.ImageUrl,
                banner.ButtonText,
                banner.ButtonLink,
                banner.SecondaryButtonText,
                banner.SecondaryButtonLink,
                banner.DisplayOrder,
                banner.IsActive,
                UpdatedAt = DateTime.UtcNow
            });

            return rowsAffected > 0;
        }

        public async Task<bool> DeleteBannerAsync(Guid id)
        {
            using var connection = _context.CreateConnection();

            var sql = "DELETE FROM Banners WHERE Id = @Id";
            var rowsAffected = await connection.ExecuteAsync(sql, new { Id = id });

            return rowsAffected > 0;
        }

        public async Task<bool> UpdateBannerOrderAsync(Guid id, int newOrder)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                UPDATE Banners
                SET DisplayOrder = @DisplayOrder,
                    UpdatedAt = @UpdatedAt
                WHERE Id = @Id";

            var rowsAffected = await connection.ExecuteAsync(sql, new
            {
                Id = id,
                DisplayOrder = newOrder,
                UpdatedAt = DateTime.UtcNow
            });

            return rowsAffected > 0;
        }

        #endregion

        #region Banner Settings

        public async Task<BannerSettingsDto> GetBannerSettingsAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT Id, UseCarousel, AutoPlayInterval, ShowIndicators, ShowArrows, UpdatedAt
                FROM BannerSettings
                LIMIT 1";

            var settings = await connection.QueryFirstOrDefaultAsync<BannerSettingsDto>(sql);

            if (settings == null)
            {
                // Create default settings if none exist
                var defaultSettings = new BannerSettingsSaveDto
                {
                    UseCarousel = false,
                    AutoPlayInterval = 5000,
                    ShowIndicators = true,
                    ShowArrows = true
                };
                await CreateDefaultSettingsAsync(defaultSettings);
                return await GetBannerSettingsAsync();
            }

            return settings;
        }

        private async Task CreateDefaultSettingsAsync(BannerSettingsSaveDto settings)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                INSERT INTO BannerSettings (Id, UseCarousel, AutoPlayInterval, ShowIndicators, ShowArrows, UpdatedAt)
                VALUES (@Id, @UseCarousel, @AutoPlayInterval, @ShowIndicators, @ShowArrows, @UpdatedAt)
                ON CONFLICT DO NOTHING";

            await connection.ExecuteAsync(sql, new
            {
                Id = Guid.NewGuid(),
                settings.UseCarousel,
                settings.AutoPlayInterval,
                settings.ShowIndicators,
                settings.ShowArrows,
                UpdatedAt = DateTime.UtcNow
            });
        }

        public async Task<bool> UpdateBannerSettingsAsync(BannerSettingsSaveDto settings)
        {
            using var connection = _context.CreateConnection();

            // First, check if settings exist
            var existingSql = "SELECT COUNT(*) FROM BannerSettings";
            var count = await connection.ExecuteScalarAsync<int>(existingSql);

            if (count == 0)
            {
                // Insert new settings
                var insertSql = @"
                    INSERT INTO BannerSettings (Id, UseCarousel, AutoPlayInterval, ShowIndicators, ShowArrows, UpdatedAt)
                    VALUES (@Id, @UseCarousel, @AutoPlayInterval, @ShowIndicators, @ShowArrows, @UpdatedAt)";

                await connection.ExecuteAsync(insertSql, new
                {
                    Id = Guid.NewGuid(),
                    settings.UseCarousel,
                    settings.AutoPlayInterval,
                    settings.ShowIndicators,
                    settings.ShowArrows,
                    UpdatedAt = DateTime.UtcNow
                });
                return true;
            }
            else
            {
                // Update existing settings
                var updateSql = @"
                    UPDATE BannerSettings
                    SET UseCarousel = @UseCarousel,
                        AutoPlayInterval = @AutoPlayInterval,
                        ShowIndicators = @ShowIndicators,
                        ShowArrows = @ShowArrows,
                        UpdatedAt = @UpdatedAt";

                var rowsAffected = await connection.ExecuteAsync(updateSql, new
                {
                    settings.UseCarousel,
                    settings.AutoPlayInterval,
                    settings.ShowIndicators,
                    settings.ShowArrows,
                    UpdatedAt = DateTime.UtcNow
                });

                return rowsAffected > 0;
            }
        }

        #endregion

        #region Combined Data

        public async Task<BannerPageDto> GetBannerPageDataAsync()
        {
            var banners = await GetActiveBannersAsync();
            var settings = await GetBannerSettingsAsync();

            return new BannerPageDto
            {
                Banners = banners.ToList(),
                Settings = settings
            };
        }

        #endregion
    }
}
