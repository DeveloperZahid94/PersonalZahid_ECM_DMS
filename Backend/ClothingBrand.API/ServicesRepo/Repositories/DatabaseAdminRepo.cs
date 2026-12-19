using System.Diagnostics;
using System.Text.RegularExpressions;
using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;
using Npgsql;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    /// <summary>
    /// SuperAdmin-only database utilities: full pg_dump backups, in-DB table
    /// copies, cloning a table under a new name, and dropping tool-created tables.
    ///
    /// Safety model: tables created through this tool are recorded in a registry
    /// (_dbadmin_managed_tables). Only registry entries may be dropped, so core
    /// business tables can never be removed via this surface. All identifiers are
    /// regex-validated and double-quoted.
    /// </summary>
    public class DatabaseAdminRepo : IDatabaseAdmin
    {
        private readonly DapperContext _context;
        private readonly IConfiguration _configuration;
        private readonly ILogger<DatabaseAdminRepo> _logger;

        // Valid Postgres identifier (also bounds length to 63 = NAMEDATALEN-1).
        private static readonly Regex IdentifierRegex = new(@"^[A-Za-z_][A-Za-z0-9_]{0,62}$", RegexOptions.Compiled);

        private const string RegistryTable = "_dbadmin_managed_tables";

        public DatabaseAdminRepo(DapperContext context, IConfiguration configuration, ILogger<DatabaseAdminRepo> logger)
        {
            _context = context;
            _configuration = configuration;
            _logger = logger;
        }

        private static bool IsValidIdentifier(string? name) => !string.IsNullOrWhiteSpace(name) && IdentifierRegex.IsMatch(name);

        private async Task EnsureRegistryAsync(System.Data.IDbConnection connection)
        {
            await connection.ExecuteAsync($@"
                CREATE TABLE IF NOT EXISTS {RegistryTable} (
                    table_name VARCHAR(63) PRIMARY KEY,
                    source_table VARCHAR(63),
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )");
        }

        private async Task<bool> TableExistsAsync(System.Data.IDbConnection connection, string tableName)
        {
            // Postgres folds unquoted identifiers to lowercase; compare lower.
            var count = await connection.ExecuteScalarAsync<int>(
                "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public' AND lower(table_name)=lower(@t)",
                new { t = tableName });
            return count > 0;
        }

        public async Task<List<DbTableInfoDto>> GetTablesAsync()
        {
            using var connection = _context.CreateConnection();
            await EnsureRegistryAsync(connection);

            // reltuples is a fast planner estimate; good enough for an overview.
            var rows = await connection.QueryAsync<(string name, long approx, bool managed)>($@"
                SELECT
                    t.tablename AS name,
                    GREATEST(c.reltuples, 0)::bigint AS approx,
                    EXISTS (SELECT 1 FROM {RegistryTable} m WHERE m.table_name = t.tablename) AS managed
                FROM pg_tables t
                JOIN pg_class c ON c.relname = t.tablename
                JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = t.schemaname
                WHERE t.schemaname = 'public'
                  AND t.tablename <> '{RegistryTable}'
                ORDER BY t.tablename");

            return rows.Select(r => new DbTableInfoDto
            {
                Name = r.name,
                ApproxRows = r.approx,
                IsProtected = !r.managed   // only tool-created tables are unprotected
            }).ToList();
        }

        public async Task<(bool Ok, string? Error, byte[]? Data, string? FileName)> CreateFullBackupAsync()
        {
            var connString = _configuration.GetConnectionString("DefaultConnection");
            if (string.IsNullOrWhiteSpace(connString))
                return (false, "Database connection string not configured.", null, null);

            var csb = new NpgsqlConnectionStringBuilder(connString);
            var pgDump = _configuration["Database:PgDumpPath"];
            if (string.IsNullOrWhiteSpace(pgDump)) pgDump = "pg_dump"; // assume on PATH

            var stamp = DateTime.Now.ToString("yyyyMMdd_HHmmss");
            var fileName = $"{csb.Database}_backup_{stamp}.sql";
            var tempFile = Path.Combine(Path.GetTempPath(), fileName);

            var psi = new ProcessStartInfo
            {
                FileName = pgDump,
                RedirectStandardError = true,
                RedirectStandardOutput = true,
                UseShellExecute = false,
                CreateNoWindow = true
            };
            psi.ArgumentList.Add("-h"); psi.ArgumentList.Add(csb.Host ?? "localhost");
            psi.ArgumentList.Add("-p"); psi.ArgumentList.Add((csb.Port == 0 ? 5432 : csb.Port).ToString());
            psi.ArgumentList.Add("-U"); psi.ArgumentList.Add(csb.Username ?? "postgres");
            psi.ArgumentList.Add("-d"); psi.ArgumentList.Add(csb.Database ?? "");
            psi.ArgumentList.Add("--no-owner");
            psi.ArgumentList.Add("--no-privileges");
            psi.ArgumentList.Add("-f"); psi.ArgumentList.Add(tempFile);
            psi.Environment["PGPASSWORD"] = csb.Password ?? "";
            // Hosted databases such as Neon only accept encrypted connections.
            if (csb.SslMode is SslMode.Require or SslMode.VerifyCA or SslMode.VerifyFull)
                psi.Environment["PGSSLMODE"] = csb.SslMode switch { SslMode.VerifyCA => "verify-ca", SslMode.VerifyFull => "verify-full", _ => "require" };

            try
            {
                using var proc = Process.Start(psi);
                if (proc == null)
                    return (false, "Could not start pg_dump.", null, null);

                var stderr = await proc.StandardError.ReadToEndAsync();
                await proc.WaitForExitAsync();

                if (proc.ExitCode != 0)
                {
                    _logger.LogError("pg_dump exited with code {Code}: {Error}", proc.ExitCode, stderr);
                    return (false, $"pg_dump failed: {stderr}", null, null);
                }

                var bytes = await File.ReadAllBytesAsync(tempFile);
                return (true, null, bytes, fileName);
            }
            catch (System.ComponentModel.Win32Exception)
            {
                return (false, "pg_dump executable not found. Set 'Database:PgDumpPath' in appsettings to the full path of pg_dump.", null, null);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Full DB backup failed");
                return (false, "Backup failed. See server logs for details.", null, null);
            }
            finally
            {
                try { if (File.Exists(tempFile)) File.Delete(tempFile); } catch { /* best effort */ }
            }
        }

        public async Task<(bool Ok, string? Error, string? NewTable)> BackupTableAsync(string tableName)
        {
            if (!IsValidIdentifier(tableName))
                return (false, "Invalid table name.", null);

            using var connection = _context.CreateConnection();
            await EnsureRegistryAsync(connection);

            if (!await TableExistsAsync(connection, tableName))
                return (false, "Table not found.", null);

            var newName = $"{tableName.ToLowerInvariant()}_bak_{DateTime.Now:yyyyMMdd_HHmmss}";
            if (newName.Length > 63) newName = newName.Substring(0, 63);

            try
            {
                await connection.ExecuteAsync($@"CREATE TABLE ""{newName}"" AS TABLE ""{tableName}""");
                await connection.ExecuteAsync(
                    $"INSERT INTO {RegistryTable} (table_name, source_table) VALUES (@n, @s)",
                    new { n = newName, s = tableName });
                return (true, null, newName);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Backup of table {Table} failed", tableName);
                return (false, "Could not back up the table.", null);
            }
        }

        public async Task<(bool Ok, string? Error)> CloneTableAsync(CloneTableRequestDto request)
        {
            if (!IsValidIdentifier(request.SourceTable))
                return (false, "Invalid source table name.");
            if (!IsValidIdentifier(request.NewTableName))
                return (false, "Invalid new table name. Use letters, numbers and underscores; must start with a letter or underscore.");

            var newName = request.NewTableName.ToLowerInvariant();
            if (string.Equals(newName, RegistryTable, StringComparison.OrdinalIgnoreCase))
                return (false, "That name is reserved.");

            using var connection = _context.CreateConnection();
            await EnsureRegistryAsync(connection);

            if (!await TableExistsAsync(connection, request.SourceTable))
                return (false, "Source table not found.");
            if (await TableExistsAsync(connection, newName))
                return (false, $"A table named \"{newName}\" already exists. Choose a different name.");

            try
            {
                var withData = request.IncludeData ? "" : " WITH NO DATA";
                await connection.ExecuteAsync($@"CREATE TABLE ""{newName}"" AS TABLE ""{request.SourceTable}""{withData}");
                await connection.ExecuteAsync(
                    $"INSERT INTO {RegistryTable} (table_name, source_table) VALUES (@n, @s)",
                    new { n = newName, s = request.SourceTable });
                return (true, null);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Clone of {Source} to {New} failed", request.SourceTable, newName);
                return (false, "Could not clone the table.");
            }
        }

        public async Task<(bool Ok, string? Error)> DropTableAsync(string tableName)
        {
            if (!IsValidIdentifier(tableName))
                return (false, "Invalid table name.");

            using var connection = _context.CreateConnection();
            await EnsureRegistryAsync(connection);

            // Only tables this tool created may be dropped.
            var managed = await connection.ExecuteScalarAsync<int>(
                $"SELECT COUNT(*) FROM {RegistryTable} WHERE lower(table_name)=lower(@t)",
                new { t = tableName });
            if (managed == 0)
                return (false, "This table is protected and can only be removed directly on the database.");

            try
            {
                await connection.ExecuteAsync($@"DROP TABLE IF EXISTS ""{tableName.ToLowerInvariant()}""");
                await connection.ExecuteAsync(
                    $"DELETE FROM {RegistryTable} WHERE lower(table_name)=lower(@t)",
                    new { t = tableName });
                return (true, null);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Drop of table {Table} failed", tableName);
                return (false, "Could not drop the table.");
            }
        }
    }
}
