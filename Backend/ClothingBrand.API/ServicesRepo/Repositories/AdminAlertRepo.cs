using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class AdminAlertRepo : IAdminAlert
    {
        private readonly DapperContext _context;

        public AdminAlertRepo(DapperContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<AdminAlertDto>> GetAllAsync(bool activeOnly = true)
        {
            using var connection = _context.CreateConnection();
            var sql = @"
                SELECT Id, Message, Level, ActionLabel, ActionUrl, IsActive, CreatedAt, UpdatedAt
                FROM AdminAlerts
                " + (activeOnly ? "WHERE IsActive = TRUE" : "") + @"
                ORDER BY CreatedAt DESC";
            return await connection.QueryAsync<AdminAlertDto>(sql);
        }

        public async Task<Guid> CreateAsync(AdminAlertSaveDto dto)
        {
            using var connection = _context.CreateConnection();
            var sql = @"
                INSERT INTO AdminAlerts (Id, Message, Level, ActionLabel, ActionUrl, IsActive, CreatedAt, UpdatedAt)
                VALUES (@Id, @Message, @Level, @ActionLabel, @ActionUrl, @IsActive, @Now, @Now)
                RETURNING Id";
            var id = Guid.NewGuid();
            await connection.ExecuteAsync(sql, new
            {
                Id = id,
                dto.Message,
                Level = string.IsNullOrWhiteSpace(dto.Level) ? "info" : dto.Level,
                dto.ActionLabel,
                dto.ActionUrl,
                dto.IsActive,
                Now = DateTime.UtcNow
            });
            return id;
        }

        public async Task<bool> UpdateAsync(Guid id, AdminAlertSaveDto dto)
        {
            using var connection = _context.CreateConnection();
            var sql = @"
                UPDATE AdminAlerts SET
                    Message = @Message,
                    Level = @Level,
                    ActionLabel = @ActionLabel,
                    ActionUrl = @ActionUrl,
                    IsActive = @IsActive,
                    UpdatedAt = @Now
                WHERE Id = @Id";
            var rows = await connection.ExecuteAsync(sql, new
            {
                Id = id,
                dto.Message,
                Level = string.IsNullOrWhiteSpace(dto.Level) ? "info" : dto.Level,
                dto.ActionLabel,
                dto.ActionUrl,
                dto.IsActive,
                Now = DateTime.UtcNow
            });
            return rows > 0;
        }

        public async Task<bool> DeleteAsync(Guid id)
        {
            using var connection = _context.CreateConnection();
            var rows = await connection.ExecuteAsync("DELETE FROM AdminAlerts WHERE Id = @Id", new { Id = id });
            return rows > 0;
        }
    }
}
