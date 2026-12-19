using Dapper;
using Npgsql;

namespace ClothingBrand.API.Data
{
    /// <summary>
    /// For hosts without a shell, such as Render (Database:AutoSetup). Does at start-up what
    /// deploy/server/release.sh does on a server of your own: creates an empty shop, or runs the
    /// database scripts named YYYY-MM-DD_What.sql that have not run yet, each once.
    /// When a script fails the API does not start, and Render keeps the previous version running.
    /// </summary>
    public static class DatabaseSetup
    {
        private const string Notes = "CREATE TABLE IF NOT EXISTS shop_migrations (name text PRIMARY KEY, appliedat timestamptz NOT NULL DEFAULT now())";

        public static async Task RunAsync(IConfiguration configuration, Microsoft.Extensions.Logging.ILogger logger)
        {
            var folder = configuration["Database:ScriptsPath"] is { Length: > 0 } path ? path : Path.Combine(AppContext.BaseDirectory, "db");
            var fresh = Path.Combine(folder, "FRESH_DATABASE_SETUP.sql");
            if (!File.Exists(fresh))
                throw new InvalidOperationException($"The database scripts are missing from {folder}.");
            var scripts = Directory.GetFiles(folder, "20??-??-??_*.sql").Select(Path.GetFileName).OfType<string>().Order(StringComparer.Ordinal).ToList();

            // Not pooled: the scripts change settings of the connection.
            var address = new NpgsqlConnectionStringBuilder(configuration.GetConnectionString("DefaultConnection")) { Pooling = false, CommandTimeout = 300 };
            await using var db = new NpgsqlConnection(address.ConnectionString);
            await db.OpenAsync();

            // The new version starts while the old one still runs; only one may change the database.
            await db.ExecuteAsync("SELECT pg_advisory_lock(73512740)");
            try
            {
                if (await db.ExecuteScalarAsync<bool>("SELECT to_regclass('public.users') IS NULL"))
                    await CreateShopAsync(db, configuration, fresh, scripts, logger);
                else
                    await UpdateAsync(db, folder, scripts, logger);
            }
            finally
            {
                await db.ExecuteAsync("SELECT pg_advisory_unlock(73512740)");
            }
        }

        private static async Task CreateShopAsync(NpgsqlConnection db, IConfiguration configuration, string fresh, List<string> scripts, Microsoft.Extensions.Logging.ILogger logger)
        {
            // The password in the script is in the source code, so a new shop never keeps it.
            var password = configuration["SuperAdmin:InitialPassword"];
            if (string.IsNullOrWhiteSpace(password) || password.Length < 12)
                throw new InvalidOperationException("Set SuperAdmin__InitialPassword (12 characters or more) before the first start.");

            logger.LogInformation("Empty database: creating the shop");
            await db.ExecuteAsync(await File.ReadAllTextAsync(fresh));
            await db.ExecuteAsync(Notes);
            // The full script already contains everything in the dated ones.
            foreach (var name in scripts)
                await db.ExecuteAsync("INSERT INTO shop_migrations (name) VALUES (@name) ON CONFLICT DO NOTHING", new { name });

            if (configuration["ShopName"] is { Length: > 0 } shop)
            {
                await db.ExecuteAsync(
                    @"UPDATE brandsettings SET brandname = @shop, brandtagline = '', footertext = '',
                             copyrighttext = to_char(now(), 'YYYY') || ' ' || @shop || '. All rights reserved.'", new { shop });
            }
            await db.ExecuteAsync(
                @"UPDATE superadminconfig SET passwordhash = @hash, passwordplain = NULL,
                         failedattempts = 0, islocked = false, lockoutendtime = NULL",
                new { hash = BCrypt.Net.BCrypt.HashPassword(password, 11) });
        }

        private static async Task UpdateAsync(NpgsqlConnection db, string folder, List<string> scripts, Microsoft.Extensions.Logging.ILogger logger)
        {
            await db.ExecuteAsync("SET client_min_messages = warning; " + Notes);
            var done = (await db.QueryAsync<string>("SELECT name FROM shop_migrations")).ToHashSet();
            foreach (var name in scripts.Where(s => !done.Contains(s)))
            {
                logger.LogInformation("Database: {Script}", name);
                await using var change = await db.BeginTransactionAsync();
                await db.ExecuteAsync(await File.ReadAllTextAsync(Path.Combine(folder, name)), transaction: change);
                await db.ExecuteAsync("INSERT INTO shop_migrations (name) VALUES (@name)", new { name }, change);
                await change.CommitAsync();
            }
        }
    }
}
