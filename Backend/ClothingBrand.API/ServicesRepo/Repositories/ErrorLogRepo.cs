using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;
using Npgsql;
using System.Text.Json;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class ErrorLogRepo : IErrorLog
    {
        private readonly string _connectionString;
        private readonly ILogger<ErrorLogRepo> _logger;

        public ErrorLogRepo(IConfiguration configuration, ILogger<ErrorLogRepo> logger)
        {
            _connectionString = configuration.GetConnectionString("DefaultConnection")
                ?? throw new ArgumentNullException("Connection string not found");
            _logger = logger;
        }

        public async Task LogErrorAsync(ErrorLogCreateDto errorLog)
        {
            try
            {
                using var connection = new NpgsqlConnection(_connectionString);
                await connection.OpenAsync();

                var sql = @"
                    INSERT INTO errorlogs (
                        errortype, errormessage, stacktrace, endpoint, httpmethod,
                        requestpath, requestbody, querystring, userid, username,
                        ipaddress, useragent, source, additionaldata, severity
                    ) VALUES (
                        @ErrorType, @ErrorMessage, @StackTrace, @Endpoint, @HttpMethod,
                        @RequestPath, @RequestBody, @QueryString, @UserId, @Username,
                        @IpAddress, @UserAgent, @Source, @AdditionalData::jsonb, @Severity
                    )";

                var additionalDataJson = errorLog.AdditionalData != null
                    ? JsonSerializer.Serialize(errorLog.AdditionalData)
                    : null;

                await connection.ExecuteAsync(sql, new
                {
                    errorLog.ErrorType,
                    errorLog.ErrorMessage,
                    errorLog.StackTrace,
                    errorLog.Endpoint,
                    errorLog.HttpMethod,
                    errorLog.RequestPath,
                    errorLog.RequestBody,
                    errorLog.QueryString,
                    errorLog.UserId,
                    errorLog.Username,
                    errorLog.IpAddress,
                    errorLog.UserAgent,
                    errorLog.Source,
                    AdditionalData = additionalDataJson,
                    errorLog.Severity
                });
            }
            catch (Exception ex)
            {
                // Log to file/console as fallback if DB logging fails
                _logger.LogError(ex, "Failed to log error to database: {ErrorType} - {ErrorMessage}",
                    errorLog.ErrorType, errorLog.ErrorMessage);
            }
        }

        public async Task<List<ErrorLogDto>> GetErrorLogsAsync(ErrorLogFilterDto filter)
        {
            using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();

            var sql = @"
                SELECT
                    id, errortype, errormessage, stacktrace, endpoint, httpmethod,
                    requestpath, requestbody, querystring, userid, username,
                    ipaddress, useragent, source, additionaldata::text as additionaldata,
                    severity, isresolved, resolvednote, resolvedby, resolvedat, createdat
                FROM errorlogs
                WHERE 1=1";

            var parameters = new DynamicParameters();

            if (!string.IsNullOrEmpty(filter.Severity))
            {
                sql += " AND severity = @Severity";
                parameters.Add("Severity", filter.Severity);
            }

            if (!string.IsNullOrEmpty(filter.ErrorType))
            {
                sql += " AND errortype ILIKE @ErrorType";
                parameters.Add("ErrorType", $"%{filter.ErrorType}%");
            }

            if (!string.IsNullOrEmpty(filter.Endpoint))
            {
                sql += " AND endpoint ILIKE @Endpoint";
                parameters.Add("Endpoint", $"%{filter.Endpoint}%");
            }

            if (filter.IsResolved.HasValue)
            {
                sql += " AND isresolved = @IsResolved";
                parameters.Add("IsResolved", filter.IsResolved.Value);
            }

            if (filter.FromDate.HasValue)
            {
                sql += " AND createdat >= @FromDate";
                parameters.Add("FromDate", filter.FromDate.Value);
            }

            if (filter.ToDate.HasValue)
            {
                sql += " AND createdat <= @ToDate";
                parameters.Add("ToDate", filter.ToDate.Value.AddDays(1));
            }

            sql += " ORDER BY createdat DESC";
            sql += " LIMIT @PageSize OFFSET @Offset";
            parameters.Add("PageSize", filter.PageSize);
            parameters.Add("Offset", (filter.Page - 1) * filter.PageSize);

            var results = await connection.QueryAsync<ErrorLogDto>(sql, parameters);
            return results.ToList();
        }

        public async Task<ErrorLogDto?> GetErrorLogByIdAsync(Guid id)
        {
            using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();

            var sql = @"
                SELECT
                    id, errortype, errormessage, stacktrace, endpoint, httpmethod,
                    requestpath, requestbody, querystring, userid, username,
                    ipaddress, useragent, source, additionaldata::text as additionaldata,
                    severity, isresolved, resolvednote, resolvedby, resolvedat, createdat
                FROM errorlogs
                WHERE id = @Id";

            return await connection.QueryFirstOrDefaultAsync<ErrorLogDto>(sql, new { Id = id });
        }

        public async Task<int> GetTotalCountAsync(ErrorLogFilterDto filter)
        {
            using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();

            var sql = "SELECT COUNT(*) FROM errorlogs WHERE 1=1";
            var parameters = new DynamicParameters();

            if (!string.IsNullOrEmpty(filter.Severity))
            {
                sql += " AND severity = @Severity";
                parameters.Add("Severity", filter.Severity);
            }

            if (!string.IsNullOrEmpty(filter.ErrorType))
            {
                sql += " AND errortype ILIKE @ErrorType";
                parameters.Add("ErrorType", $"%{filter.ErrorType}%");
            }

            if (!string.IsNullOrEmpty(filter.Endpoint))
            {
                sql += " AND endpoint ILIKE @Endpoint";
                parameters.Add("Endpoint", $"%{filter.Endpoint}%");
            }

            if (filter.IsResolved.HasValue)
            {
                sql += " AND isresolved = @IsResolved";
                parameters.Add("IsResolved", filter.IsResolved.Value);
            }

            if (filter.FromDate.HasValue)
            {
                sql += " AND createdat >= @FromDate";
                parameters.Add("FromDate", filter.FromDate.Value);
            }

            if (filter.ToDate.HasValue)
            {
                sql += " AND createdat <= @ToDate";
                parameters.Add("ToDate", filter.ToDate.Value.AddDays(1));
            }

            return await connection.ExecuteScalarAsync<int>(sql, parameters);
        }

        public async Task<ErrorLogSummaryDto> GetErrorSummaryAsync()
        {
            using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();

            var summary = new ErrorLogSummaryDto();

            // Total errors
            summary.TotalErrors = await connection.ExecuteScalarAsync<int>(
                "SELECT COUNT(*) FROM errorlogs");

            // Today's errors
            summary.TodayErrors = await connection.ExecuteScalarAsync<int>(
                "SELECT COUNT(*) FROM errorlogs WHERE createdat >= CURRENT_DATE");

            // Unresolved errors
            summary.UnresolvedErrors = await connection.ExecuteScalarAsync<int>(
                "SELECT COUNT(*) FROM errorlogs WHERE isresolved = false");

            // Critical errors
            summary.CriticalErrors = await connection.ExecuteScalarAsync<int>(
                "SELECT COUNT(*) FROM errorlogs WHERE severity = 'Critical' AND isresolved = false");

            // Errors by type (top 10)
            var errorsByType = await connection.QueryAsync<ErrorCountByType>(
                @"SELECT errortype, COUNT(*) as count
                  FROM errorlogs
                  GROUP BY errortype
                  ORDER BY count DESC
                  LIMIT 10");
            summary.ErrorsByType = errorsByType.ToList();

            // Errors by day (last 7 days)
            var errorsByDay = await connection.QueryAsync<ErrorCountByDay>(
                @"SELECT DATE(createdat) as date, COUNT(*) as count
                  FROM errorlogs
                  WHERE createdat >= CURRENT_DATE - INTERVAL '7 days'
                  GROUP BY DATE(createdat)
                  ORDER BY date DESC");
            summary.ErrorsByDay = errorsByDay.ToList();

            return summary;
        }

        public async Task<bool> ResolveErrorAsync(Guid id, string resolvedBy, string? resolvedNote)
        {
            using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();

            var sql = @"
                UPDATE errorlogs
                SET isresolved = true,
                    resolvedby = @ResolvedBy,
                    resolvednote = @ResolvedNote,
                    resolvedat = CURRENT_TIMESTAMP
                WHERE id = @Id";

            var rowsAffected = await connection.ExecuteAsync(sql, new
            {
                Id = id,
                ResolvedBy = resolvedBy,
                ResolvedNote = resolvedNote
            });

            return rowsAffected > 0;
        }

        public async Task<bool> DeleteErrorLogAsync(Guid id)
        {
            using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();

            var sql = "DELETE FROM errorlogs WHERE id = @Id";
            var rowsAffected = await connection.ExecuteAsync(sql, new { Id = id });

            return rowsAffected > 0;
        }

        public async Task<int> ClearOldLogsAsync(int daysToKeep)
        {
            using var connection = new NpgsqlConnection(_connectionString);
            await connection.OpenAsync();

            var sql = "DELETE FROM errorlogs WHERE createdat < CURRENT_DATE - @Days::integer";
            return await connection.ExecuteAsync(sql, new { Days = daysToKeep });
        }
    }
}
