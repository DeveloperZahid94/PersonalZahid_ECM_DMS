using ClothingBrand.API.Data;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;
using Npgsql;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class StorefrontRepo : IStorefront
    {
        private readonly DapperContext _context;

        public StorefrontRepo(DapperContext context)
        {
            _context = context;
        }

        public async Task<string?> GetContentAsync()
        {
            using var connection = _context.CreateConnection();
            try
            {
                return await connection.QueryFirstOrDefaultAsync<string>("SELECT Content::text FROM StorefrontSettings WHERE Id = 1");
            }
            catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UndefinedTable)
            {
                // Migration not run yet: the shop works with its built-in text.
                return null;
            }
        }

        public async Task<bool> SaveContentAsync(string json)
        {
            using var connection = _context.CreateConnection();
            try
            {
                await connection.ExecuteAsync(@"
                    INSERT INTO StorefrontSettings (Id, Content, UpdatedAt)
                    VALUES (1, @Json::jsonb, CURRENT_TIMESTAMP)
                    ON CONFLICT (Id) DO UPDATE SET Content = EXCLUDED.Content, UpdatedAt = EXCLUDED.UpdatedAt", new { Json = json });
                return true;
            }
            catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UndefinedTable)
            {
                return false;
            }
        }
    }
}
