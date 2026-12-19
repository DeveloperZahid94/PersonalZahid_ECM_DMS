using Dapper;
using Npgsql;

namespace ClothingBrand.API.Demo
{
    /// <summary>
    /// Creates and fills the demo database: a separate PostgreSQL database next to the real
    /// one, named after it with a "_DEMO" suffix. Nothing here ever writes to the real store.
    /// </summary>
    public class DemoDatabase
    {
        private const string Suffix = "_DEMO";
        private static readonly SemaphoreSlim Gate = new(1, 1);

        private readonly string _realConnectionString;
        private readonly ILogger<DemoDatabase> _logger;

        public DemoDatabase(IConfiguration configuration, ILogger<DemoDatabase> logger)
        {
            _realConnectionString = configuration.GetConnectionString("DefaultConnection")
                ?? throw new InvalidOperationException("Connection string 'DefaultConnection' not found.");
            _logger = logger;
        }

        public static string ConnectionStringFor(string realConnectionString)
        {
            var builder = new NpgsqlConnectionStringBuilder(realConnectionString);
            builder.Database += Suffix;
            return builder.ConnectionString;
        }

        /// <summary>
        /// Makes the demo store ready for this admin. Sample dates are relative to the day they
        /// were created, so data from an earlier day is rebuilt; <paramref name="reset"/> forces it.
        /// </summary>
        /// <returns>False when the user is not an active admin of the real store.</returns>
        public async Task<bool> PrepareAsync(Guid adminId, string assetBaseUrl, bool reset)
        {
            AdminUser? admin;
            await using (var real = new NpgsqlConnection(_realConnectionString))
            {
                admin = await real.QuerySingleOrDefaultAsync<AdminUser>(
                    "SELECT Id, Email, FirstName, LastName FROM Users WHERE Id = @adminId AND Role = 'Admin' AND IsActive",
                    new { adminId });
            }
            if (admin == null) return false;

            await Gate.WaitAsync();
            try
            {
                await CreateDatabaseIfMissingAsync();

                // Not pooled: the schema script changes session settings.
                var connectionString = new NpgsqlConnectionStringBuilder(ConnectionStringFor(_realConnectionString)) { Pooling = false };
                await using var demo = new NpgsqlConnection(connectionString.ConnectionString);
                await demo.OpenAsync();

                if (reset || !await IsFreshAsync(demo))
                {
                    await RebuildAsync(demo, admin, assetBaseUrl);
                }
                else
                {
                    await AddAdminAsync(demo, admin);
                }
                await CopyBrandAsync(demo);
                return true;
            }
            finally
            {
                Gate.Release();
            }
        }

        private async Task CreateDatabaseIfMissingAsync()
        {
            var name = new NpgsqlConnectionStringBuilder(ConnectionStringFor(_realConnectionString)).Database!;
            await using var real = new NpgsqlConnection(_realConnectionString);
            var exists = await real.ExecuteScalarAsync<bool>("SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = @name)", new { name });
            if (exists) return;

            _logger.LogInformation("Creating demo database {Database}", name);
            await real.ExecuteAsync($"CREATE DATABASE \"{name.Replace("\"", "\"\"")}\"");
        }

        private static async Task<bool> IsFreshAsync(NpgsqlConnection demo)
        {
            var seeded = await demo.ExecuteScalarAsync<bool>("SELECT to_regclass('public.demoinfo') IS NOT NULL");
            return seeded && await demo.ExecuteScalarAsync<bool>("SELECT EXISTS (SELECT 1 FROM DemoInfo WHERE SeededAt::date = CURRENT_DATE)");
        }

        private async Task RebuildAsync(NpgsqlConnection demo, AdminUser admin, string assetBaseUrl)
        {
            // Last line of defence before dropping anything.
            var database = await demo.ExecuteScalarAsync<string>("SELECT current_database()");
            if (database == null || !database.EndsWith(Suffix, StringComparison.Ordinal))
                throw new InvalidOperationException($"Refusing to rebuild '{database}': it is not a demo database.");

            _logger.LogInformation("Filling demo database {Database} with sample data", database);
            await demo.ExecuteAsync("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
            await RunScriptAsync(demo, "schema.sql");
            await AddAdminAsync(demo, admin);
            await demo.ExecuteAsync("SELECT set_config('demo.assets', @assets, false)", new { assets = $"{assetBaseUrl}/demo/" });
            await RunScriptAsync(demo, "demo-seed.sql");
        }

        /// <summary>The demo store carries the real shop's name and logo, not the schema's placeholder brand.</summary>
        private async Task CopyBrandAsync(NpgsqlConnection demo)
        {
            BrandCopy? brand;
            await using (var real = new NpgsqlConnection(_realConnectionString))
            {
                brand = await real.QueryFirstOrDefaultAsync<BrandCopy>(
                    @"SELECT BrandName, BrandTagline, LogoUrl, FaviconUrl, FooterText, CopyrightText
                      FROM BrandSettings ORDER BY IsActive DESC, UpdatedAt DESC LIMIT 1");
            }
            if (brand == null) return;

            await demo.ExecuteAsync(
                @"UPDATE BrandSettings SET BrandName = @BrandName, BrandTagline = @BrandTagline, LogoUrl = @LogoUrl,
                         FaviconUrl = @FaviconUrl, FooterText = @FooterText, CopyrightText = @CopyrightText", brand);
        }

        private sealed class BrandCopy
        {
            public string BrandName { get; set; } = string.Empty;
            public string? BrandTagline { get; set; }
            public string? LogoUrl { get; set; }
            public string? FaviconUrl { get; set; }
            public string? FooterText { get; set; }
            public string? CopyrightText { get; set; }
        }

        private static Task AddAdminAsync(NpgsqlConnection demo, AdminUser admin)
            => demo.ExecuteAsync(
                @"INSERT INTO Users (Id, Email, PasswordHash, FirstName, LastName, Role, CreatedAt)
                  VALUES (@Id, @Email, '', @FirstName, @LastName, 'Admin', NOW() - INTERVAL '1 year')
                  ON CONFLICT DO NOTHING", admin);

        private static async Task RunScriptAsync(NpgsqlConnection demo, string name)
        {
            await using var stream = typeof(DemoDatabase).Assembly.GetManifestResourceStream($"Demo.{name}")
                ?? throw new FileNotFoundException($"The demo script '{name}' was not included in this build.");
            using var reader = new StreamReader(stream);
            await demo.ExecuteAsync(await reader.ReadToEndAsync(), commandTimeout: 120);
        }

        private sealed class AdminUser
        {
            public Guid Id { get; set; }
            public string Email { get; set; } = string.Empty;
            public string FirstName { get; set; } = string.Empty;
            public string LastName { get; set; } = string.Empty;
        }
    }
}
