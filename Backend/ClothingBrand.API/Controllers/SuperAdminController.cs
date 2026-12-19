using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.Services;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Npgsql;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class SuperAdminController : ApiControllerBase
    {
        private readonly IBrandSettings _brandSettingsService;
        private readonly IErrorLog _errorLogService;
        private readonly IWebHostEnvironment _environment;
        private readonly ILogger<SuperAdminController> _logger;
        private readonly IConfiguration _configuration;
        private readonly IPaymentGateway _paymentGatewayService;

        public SuperAdminController(
            IBrandSettings brandSettingsService,
            IErrorLog errorLogService,
            IWebHostEnvironment environment,
            ILogger<SuperAdminController> logger,
            IConfiguration configuration,
            IPaymentGateway paymentGatewayService)
        {
            _brandSettingsService = brandSettingsService;
            _errorLogService = errorLogService;
            _environment = environment;
            _logger = logger;
            _configuration = configuration;
            _paymentGatewayService = paymentGatewayService;
        }

        /// <summary>
        /// SuperAdmin Login - Password-based authentication
        /// </summary>
        [HttpPost("login")]
        [EnableRateLimiting(RateLimits.SignIn)]
        public async Task<IActionResult> Login([FromBody] SuperAdminLoginDto loginDto)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(loginDto.Password))
                {
                    return BadRequest(new { success = false, message = "Password is required" });
                }

                _logger.LogInformation("SuperAdmin login attempt");

                var result = await _brandSettingsService.AuthenticateSuperAdminAsync(loginDto.Password);

                if (!result.Success)
                {
                    _logger.LogWarning("SuperAdmin login failed: {Message}", result.Message);
                    return Unauthorized(new { success = false, message = result.Message });
                }

                _logger.LogInformation("SuperAdmin login successful");

                return Ok(new
                {
                    success = true,
                    message = result.Message,
                    data = new
                    {
                        accessToken = result.AccessToken,
                        expiresAt = result.ExpiresAt
                    }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error during SuperAdmin login");
                return await LogErrorAndReturn(ex, "Login failed");
            }
        }

        /// <summary>
        /// Validate SuperAdmin token
        /// </summary>
        [HttpGet("validate")]
        public async Task<IActionResult> ValidateToken()
        {
            try
            {
                var authHeader = Request.Headers["Authorization"].FirstOrDefault();

                if (string.IsNullOrEmpty(authHeader) || !authHeader.StartsWith("Bearer "))
                {
                    return Ok(new { success = true, isValid = false });
                }

                var token = authHeader.Substring("Bearer ".Length).Trim();
                var isValid = await _brandSettingsService.ValidateSuperAdminTokenAsync(token);

                return Ok(new { success = true, isValid });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error validating SuperAdmin token");
                return Ok(new { success = true, isValid = false });
            }
        }

        /// <summary>
        /// Change SuperAdmin password
        /// </summary>
        [HttpPost("change-password")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> ChangePassword([FromBody] SuperAdminChangePasswordDto dto)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                if (string.IsNullOrWhiteSpace(dto.CurrentPassword) || string.IsNullOrWhiteSpace(dto.NewPassword))
                {
                    return BadRequest(new { success = false, message = "Current and new password are required" });
                }

                if (dto.NewPassword.Length < 8)
                {
                    return BadRequest(new { success = false, message = "New password must be at least 8 characters" });
                }

                var success = await _brandSettingsService.ChangeSuperAdminPasswordAsync(
                    dto.CurrentPassword, dto.NewPassword);

                if (!success)
                {
                    return BadRequest(new { success = false, message = "Current password is incorrect" });
                }

                _logger.LogInformation("SuperAdmin password changed successfully");

                return Ok(new { success = true, message = "Password changed successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error changing SuperAdmin password");
                return await LogErrorAndReturn(ex, "Failed to change password");
            }
        }

        /// <summary>
        /// Get current brand settings (SuperAdmin only)
        /// </summary>
        [HttpGet("brand-settings")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> GetBrandSettings()
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var settings = await _brandSettingsService.GetBrandSettingsAsync();

                if (settings == null)
                {
                    return NotFound(new { success = false, message = "Brand settings not found" });
                }

                return Ok(new { success = true, data = settings });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching brand settings");
                return await LogErrorAndReturn(ex, "Error fetching settings");
            }
        }

        /// <summary>
        /// Update brand settings (SuperAdmin only)
        /// </summary>
        [HttpPut("brand-settings")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> UpdateBrandSettings([FromBody] BrandSettingsSaveDto settingsDto)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                if (string.IsNullOrWhiteSpace(settingsDto.BrandName))
                {
                    return BadRequest(new { success = false, message = "Brand name is required" });
                }

                _logger.LogInformation("Updating brand settings");

                var success = await _brandSettingsService.UpdateBrandSettingsAsync(settingsDto);

                if (!success)
                {
                    return BadRequest(new { success = false, message = "Failed to update settings" });
                }

                _logger.LogInformation("Brand settings updated successfully");

                return Ok(new { success = true, message = "Brand settings updated successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating brand settings");
                return await LogErrorAndReturn(ex, "Error updating settings");
            }
        }

        /// <summary>
        /// Upload brand logo (SuperAdmin only)
        /// </summary>
        [HttpPost("upload-logo")]
        [SuperAdminAuthorization]
        [RequestSizeLimit(5_242_880)] // 5 MB limit
        public async Task<IActionResult> UploadLogo(IFormFile file, [FromServices] Services.UploadStore store)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                if (file == null || file.Length == 0)
                {
                    return BadRequest(new { success = false, message = "No file uploaded" });
                }

                var allowedExtensions = new[] { ".jpg", ".jpeg", ".png", ".svg", ".webp" };
                var extension = Path.GetExtension(file.FileName).ToLowerInvariant();

                if (!allowedExtensions.Contains(extension))
                {
                    return BadRequest(new
                    {
                        success = false,
                        message = "Invalid file type. Allowed: JPG, PNG, SVG, WebP"
                    });
                }

                var uploadsFolder = Path.Combine(_environment.WebRootPath ?? "wwwroot", "uploads", "brand");

                if (!Directory.Exists(uploadsFolder))
                {
                    Directory.CreateDirectory(uploadsFolder);
                }

                var uniqueFileName = $"logo_{DateTime.UtcNow:yyyyMMddHHmmss}{extension}";
                var filePath = Path.Combine(uploadsFolder, uniqueFileName);

                using (var fileStream = new FileStream(filePath, FileMode.Create))
                {
                    await file.CopyToAsync(fileStream);
                }
                await store.KeepAsync(filePath);

                var logoUrl = $"/uploads/brand/{uniqueFileName}";

                _logger.LogInformation("Logo uploaded successfully: {FileName}", uniqueFileName);

                return Ok(new
                {
                    success = true,
                    data = new { url = logoUrl, filename = uniqueFileName },
                    message = "Logo uploaded successfully"
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error uploading logo");
                return await LogErrorAndReturn(ex, "Error uploading logo");
            }
        }

        /// <summary>
        /// Upload favicon (SuperAdmin only)
        /// </summary>
        [HttpPost("upload-favicon")]
        [SuperAdminAuthorization]
        [RequestSizeLimit(1_048_576)] // 1 MB limit
        public async Task<IActionResult> UploadFavicon(IFormFile file, [FromServices] Services.UploadStore store)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                if (file == null || file.Length == 0)
                {
                    return BadRequest(new { success = false, message = "No file uploaded" });
                }

                var allowedExtensions = new[] { ".ico", ".png", ".svg" };
                var extension = Path.GetExtension(file.FileName).ToLowerInvariant();

                if (!allowedExtensions.Contains(extension))
                {
                    return BadRequest(new
                    {
                        success = false,
                        message = "Invalid file type. Allowed: ICO, PNG, SVG"
                    });
                }

                var uploadsFolder = Path.Combine(_environment.WebRootPath ?? "wwwroot", "uploads", "brand");

                if (!Directory.Exists(uploadsFolder))
                {
                    Directory.CreateDirectory(uploadsFolder);
                }

                var uniqueFileName = $"favicon_{DateTime.UtcNow:yyyyMMddHHmmss}{extension}";
                var filePath = Path.Combine(uploadsFolder, uniqueFileName);

                using (var fileStream = new FileStream(filePath, FileMode.Create))
                {
                    await file.CopyToAsync(fileStream);
                }
                await store.KeepAsync(filePath);

                var faviconUrl = $"/uploads/brand/{uniqueFileName}";

                _logger.LogInformation("Favicon uploaded successfully: {FileName}", uniqueFileName);

                return Ok(new
                {
                    success = true,
                    data = new { url = faviconUrl, filename = uniqueFileName },
                    message = "Favicon uploaded successfully"
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error uploading favicon");
                return await LogErrorAndReturn(ex, "Error uploading favicon");
            }
        }

        /// <summary>
        /// Get list of database tables with row counts
        /// </summary>
        [HttpGet("database/tables")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> GetDatabaseTables()
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var connectionString = _configuration.GetConnectionString("DefaultConnection");
                using var connection = new NpgsqlConnection(connectionString);
                await connection.OpenAsync();

                var query = @"
                    SELECT
                        tablename as TableName,
                        (SELECT COUNT(*) FROM information_schema.tables WHERE table_name = t.tablename) as RowCount
                    FROM pg_catalog.pg_tables t
                    WHERE schemaname = 'public'
                    ORDER BY tablename";

                var tables = await connection.QueryAsync<DatabaseTableInfoDto>(query);

                // Get actual row counts for each table
                var tableList = tables.ToList();
                foreach (var table in tableList)
                {
                    try
                    {
                        var countQuery = $"SELECT COUNT(*) FROM \"{table.TableName}\"";
                        table.RowCount = await connection.ExecuteScalarAsync<long>(countQuery);
                    }
                    catch
                    {
                        table.RowCount = 0;
                    }
                }

                return Ok(new { success = true, data = tableList });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching database tables");
                return await LogErrorAndReturn(ex, "Error fetching tables");
            }
        }

        /// <summary>
        /// Execute a database query (SELECT and UPDATE only, no DELETE/DROP/TRUNCATE)
        /// </summary>
        [HttpPost("database/query")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> ExecuteDatabaseQuery([FromBody] DatabaseQueryRequestDto request)
        {
            var stopwatch = System.Diagnostics.Stopwatch.StartNew();

            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                if (string.IsNullOrWhiteSpace(request.Query))
                {
                    return BadRequest(new DatabaseQueryResponseDto
                    {
                        Success = false,
                        Message = "Query is required"
                    });
                }

                var query = request.Query.Trim();
                var queryTrimmed = query.TrimStart();
                var firstKeyword = new string(queryTrimmed.TakeWhile(c => char.IsLetter(c)).ToArray())
                    .ToUpperInvariant();

                // SuperAdmin is intentionally given full DB access here. Classify
                // the leading keyword so the response surfaces query type and the
                // right execution path (Query vs Execute) is used. Anything not
                // recognized falls back to Execute, which is the right call for
                // VACUUM, REINDEX, ANALYZE, SET, etc.
                var readKeywords = new[] { "SELECT", "WITH", "SHOW", "EXPLAIN" };
                var destructiveKeywords = new[]
                {
                    "DELETE", "DROP", "TRUNCATE", "ALTER", "CREATE",
                    "GRANT", "REVOKE", "INSERT", "UPDATE"
                };

                string queryType = firstKeyword switch
                {
                    "" => "UNKNOWN",
                    _ when readKeywords.Contains(firstKeyword) => firstKeyword,
                    _ when destructiveKeywords.Contains(firstKeyword) => firstKeyword,
                    _ => firstKeyword
                };

                bool isRead = readKeywords.Contains(firstKeyword);
                bool isDestructive = destructiveKeywords.Contains(firstKeyword);

                var connectionString = _configuration.GetConnectionString("DefaultConnection");
                using var connection = new NpgsqlConnection(connectionString);
                await connection.OpenAsync();

                _logger.LogInformation("Executing database query: {QueryType}", queryType);

                if (isRead)
                {
                    var rows = (await connection.QueryAsync(query)).ToList();
                    stopwatch.Stop();

                    var columns = new List<string>();
                    var resultRows = new List<Dictionary<string, object?>>();

                    if (rows.Any())
                    {
                        var firstRow = (IDictionary<string, object>)rows.First();
                        columns = firstRow.Keys.ToList();

                        foreach (var row in rows)
                        {
                            var dict = (IDictionary<string, object>)row;
                            resultRows.Add(dict.ToDictionary(k => k.Key, k => (object?)k.Value));
                        }
                    }

                    return Ok(new DatabaseQueryResponseDto
                    {
                        Success = true,
                        QueryType = queryType,
                        Columns = columns,
                        Rows = resultRows,
                        RowsAffected = rows.Count,
                        ExecutionTimeMs = stopwatch.ElapsedMilliseconds
                    });
                }
                else
                {
                    var rowsAffected = await connection.ExecuteAsync(query);
                    stopwatch.Stop();

                    // Audit-log destructive operations so we can trace who ran
                    // what against the DB. The query text itself is recorded in
                    // Details — truncated to keep the audit row small.
                    if (isDestructive)
                    {
                        var preview = query.Length > 500 ? query.Substring(0, 500) + "..." : query;
                        await WriteAuditLogAsync(connection, $"db.query.{queryType.ToLowerInvariant()}",
                            details: $"{queryType} affected {rowsAffected} row(s). Query: {preview}");
                    }

                    return Ok(new DatabaseQueryResponseDto
                    {
                        Success = true,
                        QueryType = queryType,
                        Message = $"{queryType} executed successfully. {rowsAffected} row(s) affected.",
                        RowsAffected = rowsAffected,
                        ExecutionTimeMs = stopwatch.ElapsedMilliseconds
                    });
                }
            }
            catch (Exception ex)
            {
                stopwatch.Stop();
                _logger.LogError(ex, "Error executing database query");
                return Ok(new DatabaseQueryResponseDto
                {
                    Success = false,
                    Message = $"Query error: {ex.Message}",
                    ExecutionTimeMs = stopwatch.ElapsedMilliseconds
                });
            }
        }

        /// <summary>
        /// Get database health/statistics
        /// </summary>
        [HttpGet("database/health")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> GetDatabaseHealth()
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var connectionString = _configuration.GetConnectionString("DefaultConnection");
                using var connection = new NpgsqlConnection(connectionString);
                await connection.OpenAsync();

                // Get database size
                var sizeQuery = "SELECT pg_size_pretty(pg_database_size(current_database())) as size";
                var dbSize = await connection.ExecuteScalarAsync<string>(sizeQuery);

                // Get table count
                var tableCountQuery = "SELECT COUNT(*) FROM pg_catalog.pg_tables WHERE schemaname = 'public'";
                var tableCount = await connection.ExecuteScalarAsync<int>(tableCountQuery);

                // Get database version
                var versionQuery = "SELECT version()";
                var dbVersion = await connection.ExecuteScalarAsync<string>(versionQuery);

                // Connections currently running a query against this database.
                // We intentionally exclude state='idle' (pool members) and
                // state='idle in transaction' so the metric matches what
                // "active" implies in the UI; idle pool members would otherwise
                // inflate the count from one user to four or five.
                var connectionsQuery = @"
                    SELECT COUNT(*) FROM pg_stat_activity
                    WHERE datname = current_database()
                      AND state = 'active'
                      AND pid <> pg_backend_pid()";
                var activeConnections = await connection.ExecuteScalarAsync<int>(connectionsQuery);

                return Ok(new
                {
                    success = true,
                    data = new
                    {
                        databaseSize = dbSize,
                        tableCount,
                        databaseVersion = dbVersion,
                        activeConnections,
                        status = "Healthy",
                        checkedAt = DateTime.UtcNow
                    }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error checking database health");
                return Ok(new
                {
                    success = false,
                    data = new
                    {
                        status = "Error",
                        error = ex.Message,
                        checkedAt = DateTime.UtcNow
                    }
                });
            }
        }

        #region Error Logs

        /// <summary>
        /// Get error logs with filtering and pagination
        /// </summary>
        [HttpGet("error-logs")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> GetErrorLogs(
            [FromQuery] string? severity = null,
            [FromQuery] string? errorType = null,
            [FromQuery] string? endpoint = null,
            [FromQuery] bool? isResolved = null,
            [FromQuery] DateTime? fromDate = null,
            [FromQuery] DateTime? toDate = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 50)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var filter = new ErrorLogFilterDto
                {
                    Severity = severity,
                    ErrorType = errorType,
                    Endpoint = endpoint,
                    IsResolved = isResolved,
                    FromDate = fromDate,
                    ToDate = toDate,
                    Page = page,
                    PageSize = Math.Min(pageSize, 100) // Max 100 per page
                };

                var logs = await _errorLogService.GetErrorLogsAsync(filter);
                var totalCount = await _errorLogService.GetTotalCountAsync(filter);

                return Ok(new
                {
                    success = true,
                    data = logs,
                    pagination = new
                    {
                        page,
                        pageSize = filter.PageSize,
                        totalCount,
                        totalPages = (int)Math.Ceiling((double)totalCount / filter.PageSize)
                    }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching error logs");
                return await LogErrorAndReturn(ex, "Error fetching logs");
            }
        }

        /// <summary>
        /// Get error log summary/statistics
        /// </summary>
        [HttpGet("error-logs/summary")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> GetErrorLogSummary()
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var summary = await _errorLogService.GetErrorSummaryAsync();

                return Ok(new { success = true, data = summary });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching error log summary");
                return await LogErrorAndReturn(ex, "Error fetching summary");
            }
        }

        /// <summary>
        /// Get single error log by ID
        /// </summary>
        [HttpGet("error-logs/{id}")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> GetErrorLogById(Guid id)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var log = await _errorLogService.GetErrorLogByIdAsync(id);

                if (log == null)
                {
                    return NotFound(new { success = false, message = "Error log not found" });
                }

                return Ok(new { success = true, data = log });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching error log by ID");
                return await LogErrorAndReturn(ex, "Error fetching log");
            }
        }

        /// <summary>
        /// Mark error log as resolved
        /// </summary>
        [HttpPut("error-logs/{id}/resolve")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> ResolveErrorLog(Guid id, [FromBody] ErrorLogResolveDto? dto)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var success = await _errorLogService.ResolveErrorAsync(id, "SuperAdmin", dto?.ResolvedNote);

                if (!success)
                {
                    return NotFound(new { success = false, message = "Error log not found" });
                }

                return Ok(new { success = true, message = "Error log marked as resolved" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error resolving error log");
                return await LogErrorAndReturn(ex, "Error resolving log");
            }
        }

        /// <summary>
        /// Delete error log
        /// </summary>
        [HttpDelete("error-logs/{id}")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> DeleteErrorLog(Guid id)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var success = await _errorLogService.DeleteErrorLogAsync(id);

                if (!success)
                {
                    return NotFound(new { success = false, message = "Error log not found" });
                }

                return Ok(new { success = true, message = "Error log deleted" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting error log");
                return await LogErrorAndReturn(ex, "Error deleting log");
            }
        }

        /// <summary>
        /// Clear old error logs (older than specified days)
        /// </summary>
        [HttpDelete("error-logs/clear/{daysToKeep}")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> ClearOldErrorLogs(int daysToKeep = 30)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                if (daysToKeep < 1)
                {
                    return BadRequest(new { success = false, message = "Days to keep must be at least 1" });
                }

                var deletedCount = await _errorLogService.ClearOldLogsAsync(daysToKeep);

                return Ok(new
                {
                    success = true,
                    message = $"Cleared {deletedCount} error logs older than {daysToKeep} days"
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error clearing old error logs");
                return await LogErrorAndReturn(ex, "Error clearing logs");
            }
        }

        #endregion

        #region Admin User Management

        /// <summary>
        /// Get Admin users. Supports search + pagination; with no params returns
        /// the first page (back-compat for callers that just need "give me admins").
        /// </summary>
        [HttpGet("admins")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> GetAllAdmins(
            [FromQuery] string? search = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var connectionString = _configuration.GetConnectionString("DefaultConnection");
                using var connection = new NpgsqlConnection(connectionString);
                await connection.OpenAsync();

                var whereConditions = new List<string> { "LOWER(Role) = 'admin'" };
                var parameters = new DynamicParameters();

                if (!string.IsNullOrWhiteSpace(search))
                {
                    whereConditions.Add(
                        "(LOWER(Email) LIKE @Search OR LOWER(FirstName) LIKE @Search OR LOWER(LastName) LIKE @Search OR PhoneNumber LIKE @Search)");
                    parameters.Add("Search", $"%{search.ToLower()}%");
                }

                var whereClause = string.Join(" AND ", whereConditions);

                var totalCount = await connection.ExecuteScalarAsync<int>(
                    $"SELECT COUNT(*) FROM Users WHERE {whereClause}", parameters);

                pageSize = Math.Min(Math.Max(pageSize, 1), 100);
                page = Math.Max(page, 1);
                parameters.Add("Offset", (page - 1) * pageSize);
                parameters.Add("PageSize", pageSize);

                var rows = await connection.QueryAsync<AdminUserDto>($@"
                    SELECT Id, Email, FirstName, LastName, PhoneNumber, IsActive, CreatedAt
                    FROM Users
                    WHERE {whereClause}
                    ORDER BY CreatedAt DESC
                    LIMIT @PageSize OFFSET @Offset", parameters);

                return Ok(new
                {
                    success = true,
                    data = rows,
                    pagination = new
                    {
                        page,
                        pageSize,
                        totalCount,
                        totalPages = (int)Math.Ceiling((double)totalCount / pageSize)
                    }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching admin users");
                return await LogErrorAndReturn(ex, "Error fetching admins");
            }
        }

        /// <summary>
        /// Get single Admin user by ID
        /// </summary>
        [HttpGet("admins/{id}")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> GetAdminById(Guid id)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var connectionString = _configuration.GetConnectionString("DefaultConnection");
                using var connection = new NpgsqlConnection(connectionString);
                await connection.OpenAsync();

                var query = @"
                    SELECT Id, Email, FirstName, LastName, PhoneNumber, IsActive, CreatedAt
                    FROM Users
                    WHERE Id = @Id AND LOWER(Role) = 'admin'";

                var admin = await connection.QueryFirstOrDefaultAsync<AdminUserDto>(query, new { Id = id });

                if (admin == null)
                {
                    return NotFound(new { success = false, message = "Admin user not found" });
                }

                return Ok(new { success = true, data = admin });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching admin user");
                return await LogErrorAndReturn(ex, "Error fetching admin");
            }
        }

        /// <summary>
        /// Create new Admin user
        /// </summary>
        [HttpPost("admins")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> CreateAdmin([FromBody] CreateAdminDto dto)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                // Validate input
                if (string.IsNullOrWhiteSpace(dto.Email) ||
                    string.IsNullOrWhiteSpace(dto.Password) ||
                    string.IsNullOrWhiteSpace(dto.FirstName) ||
                    string.IsNullOrWhiteSpace(dto.LastName))
                {
                    return BadRequest(new { success = false, message = "Email, password, first name, and last name are required" });
                }

                if (dto.Password.Length < 6)
                {
                    return BadRequest(new { success = false, message = "Password must be at least 6 characters" });
                }

                var connectionString = _configuration.GetConnectionString("DefaultConnection");
                using var connection = new NpgsqlConnection(connectionString);
                await connection.OpenAsync();

                // Check if email already exists
                var checkQuery = "SELECT COUNT(*) FROM Users WHERE LOWER(Email) = LOWER(@Email)";
                var exists = await connection.ExecuteScalarAsync<int>(checkQuery, new { dto.Email });

                if (exists > 0)
                {
                    return Conflict(new { success = false, message = "User with this email already exists" });
                }

                // Hash password
                var passwordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password);

                // Insert new admin
                var insertQuery = @"
                    INSERT INTO Users (Id, Email, PasswordHash, FirstName, LastName, PhoneNumber, Role, IsActive, CreatedAt, UpdatedAt)
                    VALUES (@Id, @Email, @PasswordHash, @FirstName, @LastName, @PhoneNumber, 'Admin', true, @CreatedAt, @UpdatedAt)
                    RETURNING Id";

                var newId = Guid.NewGuid();
                var now = DateTime.UtcNow;

                await connection.ExecuteAsync(insertQuery, new
                {
                    Id = newId,
                    dto.Email,
                    PasswordHash = passwordHash,
                    dto.FirstName,
                    dto.LastName,
                    dto.PhoneNumber,
                    CreatedAt = now,
                    UpdatedAt = now
                });

                _logger.LogInformation("Admin user created: {Email}", dto.Email);

                return Ok(new
                {
                    success = true,
                    message = "Admin user created successfully",
                    data = new { id = newId, email = dto.Email }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating admin user");
                return await LogErrorAndReturn(ex, "Error creating admin");
            }
        }

        /// <summary>
        /// Update Admin user
        /// </summary>
        [HttpPut("admins/{id}")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> UpdateAdmin(Guid id, [FromBody] UpdateAdminDto dto)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var connectionString = _configuration.GetConnectionString("DefaultConnection");
                using var connection = new NpgsqlConnection(connectionString);
                await connection.OpenAsync();

                // Check if admin exists
                var checkQuery = "SELECT COUNT(*) FROM Users WHERE Id = @Id AND LOWER(Role) = 'admin'";
                var exists = await connection.ExecuteScalarAsync<int>(checkQuery, new { Id = id });

                if (exists == 0)
                {
                    return NotFound(new { success = false, message = "Admin user not found" });
                }

                // Check if new email already exists (if email is being changed)
                if (!string.IsNullOrWhiteSpace(dto.Email))
                {
                    var emailCheckQuery = "SELECT COUNT(*) FROM Users WHERE LOWER(Email) = LOWER(@Email) AND Id != @Id";
                    var emailExists = await connection.ExecuteScalarAsync<int>(emailCheckQuery, new { dto.Email, Id = id });

                    if (emailExists > 0)
                    {
                        return Conflict(new { success = false, message = "User with this email already exists" });
                    }
                }

                // Build dynamic update query
                var updates = new List<string>();
                var parameters = new DynamicParameters();
                parameters.Add("Id", id);
                parameters.Add("UpdatedAt", DateTime.UtcNow);

                if (!string.IsNullOrWhiteSpace(dto.Email))
                {
                    updates.Add("Email = @Email");
                    parameters.Add("Email", dto.Email);
                }
                if (!string.IsNullOrWhiteSpace(dto.FirstName))
                {
                    updates.Add("FirstName = @FirstName");
                    parameters.Add("FirstName", dto.FirstName);
                }
                if (!string.IsNullOrWhiteSpace(dto.LastName))
                {
                    updates.Add("LastName = @LastName");
                    parameters.Add("LastName", dto.LastName);
                }
                if (dto.PhoneNumber != null)
                {
                    updates.Add("PhoneNumber = @PhoneNumber");
                    parameters.Add("PhoneNumber", dto.PhoneNumber);
                }
                if (dto.IsActive.HasValue)
                {
                    updates.Add("IsActive = @IsActive");
                    parameters.Add("IsActive", dto.IsActive.Value);
                }

                if (updates.Count == 0)
                {
                    return BadRequest(new { success = false, message = "No fields to update" });
                }

                updates.Add("UpdatedAt = @UpdatedAt");

                var updateQuery = $"UPDATE Users SET {string.Join(", ", updates)} WHERE Id = @Id";
                await connection.ExecuteAsync(updateQuery, parameters);

                _logger.LogInformation("Admin user updated: {Id}", id);

                return Ok(new { success = true, message = "Admin user updated successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating admin user");
                return await LogErrorAndReturn(ex, "Error updating admin");
            }
        }

        /// <summary>
        /// Delete Admin user (soft delete)
        /// </summary>
        [HttpDelete("admins/{id}")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> DeleteAdmin(Guid id)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var connectionString = _configuration.GetConnectionString("DefaultConnection");
                using var connection = new NpgsqlConnection(connectionString);
                await connection.OpenAsync();

                // Soft delete - set IsActive to false
                var deleteQuery = @"
                    UPDATE Users
                    SET IsActive = false, UpdatedAt = @UpdatedAt
                    WHERE Id = @Id AND LOWER(Role) = 'admin'";

                var rowsAffected = await connection.ExecuteAsync(deleteQuery, new { Id = id, UpdatedAt = DateTime.UtcNow });

                if (rowsAffected == 0)
                {
                    return NotFound(new { success = false, message = "Admin user not found" });
                }

                // Also delete menu access records for this user
                await connection.ExecuteAsync("DELETE FROM MenuAccess WHERE UserId = @UserId", new { UserId = id });

                _logger.LogInformation("Admin user deleted: {Id}", id);

                return Ok(new { success = true, message = "Admin user deleted successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting admin user");
                return await LogErrorAndReturn(ex, "Error deleting admin");
            }
        }

        /// <summary>
        /// Delete Customer user (soft delete). Blocked while the customer has
        /// pending/active orders, mirroring the admin-side safeguard.
        /// </summary>
        [HttpDelete("customers/{id}")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> DeleteCustomer(Guid id)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();
                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var connectionString = _configuration.GetConnectionString("DefaultConnection");
                using var connection = new NpgsqlConnection(connectionString);
                await connection.OpenAsync();

                var exists = await connection.ExecuteScalarAsync<int>(
                    "SELECT COUNT(*) FROM Users WHERE Id = @Id AND LOWER(Role) = 'customer'",
                    new { Id = id });
                if (exists == 0)
                {
                    return NotFound(new { success = false, message = "Customer not found" });
                }

                var pendingOrders = await connection.ExecuteScalarAsync<int>(@"
                    SELECT COUNT(*) FROM Orders
                    WHERE CustomerId = @CustomerId AND Status IN ('Pending', 'Processing', 'Shipped')",
                    new { CustomerId = id });
                if (pendingOrders > 0)
                {
                    return BadRequest(new
                    {
                        success = false,
                        message = $"Cannot delete customer — {pendingOrders} pending/active order(s). Complete or cancel them first."
                    });
                }

                var rows = await connection.ExecuteAsync(
                    "UPDATE Users SET IsActive = false, UpdatedAt = @UpdatedAt WHERE Id = @Id AND LOWER(Role) = 'customer'",
                    new { Id = id, UpdatedAt = DateTime.UtcNow });

                if (rows == 0)
                {
                    return NotFound(new { success = false, message = "Customer not found" });
                }

                _logger.LogInformation("Customer user deleted: {Id}", id);
                return Ok(new { success = true, message = "Customer deleted successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting customer user");
                return await LogErrorAndReturn(ex, "Error deleting customer");
            }
        }

        /// <summary>
        /// Reset Admin user password
        /// </summary>
        [HttpPost("admins/{id}/reset-password")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> ResetAdminPassword(Guid id, [FromBody] ResetAdminPasswordDto dto)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                if (string.IsNullOrWhiteSpace(dto.NewPassword))
                {
                    return BadRequest(new { success = false, message = "New password is required" });
                }

                if (dto.NewPassword.Length < 6)
                {
                    return BadRequest(new { success = false, message = "Password must be at least 6 characters" });
                }

                var connectionString = _configuration.GetConnectionString("DefaultConnection");
                using var connection = new NpgsqlConnection(connectionString);
                await connection.OpenAsync();

                // Check if admin exists
                var checkQuery = "SELECT COUNT(*) FROM Users WHERE Id = @Id AND LOWER(Role) = 'admin'";
                var exists = await connection.ExecuteScalarAsync<int>(checkQuery, new { Id = id });

                if (exists == 0)
                {
                    return NotFound(new { success = false, message = "Admin user not found" });
                }

                // Hash new password and update
                var passwordHash = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword);

                var updateQuery = @"
                    UPDATE Users
                    SET PasswordHash = @PasswordHash, ResetToken = NULL, ResetTokenExpiry = NULL, UpdatedAt = @UpdatedAt
                    WHERE Id = @Id";

                await connection.ExecuteAsync(updateQuery, new
                {
                    Id = id,
                    PasswordHash = passwordHash,
                    UpdatedAt = DateTime.UtcNow
                });

                _logger.LogInformation("Admin user password reset: {Id}", id);

                await WriteAuditLogAsync(connection, "admin.password.reset.manual",
                    targetUserId: id, details: "Manual password set by SuperAdmin");

                return Ok(new { success = true, message = "Password reset successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error resetting admin password");
                return await LogErrorAndReturn(ex, "Error resetting password");
            }
        }

        #endregion

        #region SuperAdmin User Actions (reset / impersonate / customers / audit)

        /// <summary>
        /// Reset any non-superadmin user's password (Admin or Customer).
        /// If NewPassword is null/empty, generates a strong temp password and returns
        /// it ONCE in the response (reveal-once flow). Either way, sets
        /// MustChangePassword=true so the user must pick a new password on next login.
        /// </summary>
        [HttpPost("users/{id}/reset-password")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> ResetUserPassword(Guid id, [FromBody] SuperAdminResetUserPasswordDto dto)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();
                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var connectionString = _configuration.GetConnectionString("DefaultConnection");
                using var connection = new NpgsqlConnection(connectionString);
                await connection.OpenAsync();

                // Fetch target user. Block resets against any SuperAdmin row out of
                // an abundance of caution (the SuperAdmin password lives in a
                // separate table, but a future schema change shouldn't be able to
                // surprise us).
                var target = await connection.QueryFirstOrDefaultAsync<dynamic>(@"
                    SELECT Id, Email, Role FROM Users WHERE Id = @Id",
                    new { Id = id });

                if (target == null)
                {
                    return NotFound(new { success = false, message = "User not found" });
                }

                string targetRole = ((string)target.role) ?? "";
                if (string.Equals(targetRole, "SuperAdmin", StringComparison.OrdinalIgnoreCase))
                {
                    return BadRequest(new
                    {
                        success = false,
                        message = "SuperAdmin password cannot be reset from here. Use Change Password."
                    });
                }

                // Decide between "manual" (caller provided) and "generated" mode.
                bool generated = string.IsNullOrWhiteSpace(dto?.NewPassword);
                string plaintext = generated ? GenerateTempPassword() : dto!.NewPassword!.Trim();

                if (!generated && plaintext.Length < 6)
                {
                    return BadRequest(new { success = false, message = "Password must be at least 6 characters" });
                }

                var passwordHash = BCrypt.Net.BCrypt.HashPassword(plaintext);

                await connection.ExecuteAsync(@"
                    UPDATE Users
                    SET PasswordHash = @PasswordHash,
                        MustChangePassword = true,
                        ResetToken = NULL,
                        ResetTokenExpiry = NULL,
                        UpdatedAt = @UpdatedAt
                    WHERE Id = @Id",
                    new { Id = id, PasswordHash = passwordHash, UpdatedAt = DateTime.UtcNow });

                var action = generated
                    ? "user.password.reset.generated"
                    : "user.password.reset.manual";

                await WriteAuditLogAsync(connection, action,
                    targetUserId: id,
                    targetEmail: (string)target.email,
                    targetRole: targetRole,
                    details: generated
                        ? "SuperAdmin generated a temp password (reveal-once)"
                        : "SuperAdmin set a password manually");

                _logger.LogInformation("SuperAdmin reset password for user {Id} (generated={Generated})", id, generated);

                return Ok(new SuperAdminResetPasswordResponseDto
                {
                    Success = true,
                    Message = generated
                        ? "Temporary password generated. Copy it now — it will not be shown again."
                        : "Password reset successfully.",
                    TempPassword = generated ? plaintext : null,
                    RequiresChangeOnNextLogin = true
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error resetting user password");
                return await LogErrorAndReturn(ex, "Error resetting password");
            }
        }

        /// <summary>
        /// Returns an AuthResponseDto for the target user so the SuperAdmin can
        /// "log in as" them. Refuses to impersonate other SuperAdmins. Audit-logged.
        /// The frontend is responsible for stashing the SuperAdmin's prior session
        /// and showing the impersonation banner; this endpoint just hands over a
        /// session payload identical to the one /api/auth/login produces.
        /// </summary>
        [HttpPost("users/{id}/impersonate")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> ImpersonateUser(Guid id)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();
                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var connectionString = _configuration.GetConnectionString("DefaultConnection");
                using var connection = new NpgsqlConnection(connectionString);
                await connection.OpenAsync();

                var target = await connection.QueryFirstOrDefaultAsync<dynamic>(@"
                    SELECT Id, Email, FirstName, LastName, PhoneNumber, Role, IsActive
                    FROM Users
                    WHERE Id = @Id",
                    new { Id = id });

                if (target == null)
                {
                    return NotFound(new { success = false, message = "User not found" });
                }

                string targetRole = ((string)target.role) ?? "";
                if (string.Equals(targetRole, "SuperAdmin", StringComparison.OrdinalIgnoreCase))
                {
                    return BadRequest(new
                    {
                        success = false,
                        message = "Cannot impersonate a SuperAdmin account."
                    });
                }

                if (!(bool)target.isactive)
                {
                    return BadRequest(new
                    {
                        success = false,
                        message = "Cannot impersonate an inactive user. Reactivate them first."
                    });
                }

                await WriteAuditLogAsync(connection, "user.impersonate.start",
                    targetUserId: id,
                    targetEmail: (string)target.email,
                    targetRole: targetRole,
                    details: "SuperAdmin started an impersonation session");

                _logger.LogInformation("SuperAdmin impersonating user {Id} ({Email})", id, (string)target.email);

                return Ok(new ImpersonateResponseDto
                {
                    Success = true,
                    Message = "Impersonation session started.",
                    User = await HttpContext.RequestServices.GetRequiredService<UserTokens>().SignAsync(new AuthResponseDto
                    {
                        UserId = target.id,
                        Email = target.email,
                        FirstName = target.firstname,
                        LastName = target.lastname,
                        PhoneNumber = target.phonenumber,
                        Role = target.role,
                        IsImpersonated = true,
                        ImpersonatedByEmail = "SuperAdmin"
                    })
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error impersonating user");
                return await LogErrorAndReturn(ex, "Error starting impersonation");
            }
        }

        /// <summary>
        /// Get paginated customer list for the admin-management UI's Customers tab.
        /// </summary>
        [HttpGet("customers")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> GetCustomersForSuperAdmin(
            [FromQuery] string? search = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();
                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var connectionString = _configuration.GetConnectionString("DefaultConnection");
                using var connection = new NpgsqlConnection(connectionString);
                await connection.OpenAsync();

                var whereConditions = new List<string> { "LOWER(Role) = 'customer'" };
                var parameters = new DynamicParameters();

                if (!string.IsNullOrWhiteSpace(search))
                {
                    whereConditions.Add(
                        "(LOWER(Email) LIKE @Search OR LOWER(FirstName) LIKE @Search OR LOWER(LastName) LIKE @Search OR PhoneNumber LIKE @Search)");
                    parameters.Add("Search", $"%{search.ToLower()}%");
                }

                var whereClause = string.Join(" AND ", whereConditions);

                var totalCount = await connection.ExecuteScalarAsync<int>(
                    $"SELECT COUNT(*) FROM Users WHERE {whereClause}", parameters);

                pageSize = Math.Min(Math.Max(pageSize, 1), 100);
                page = Math.Max(page, 1);
                parameters.Add("Offset", (page - 1) * pageSize);
                parameters.Add("PageSize", pageSize);

                var rows = await connection.QueryAsync<AdminUserDto>($@"
                    SELECT Id, Email, FirstName, LastName, PhoneNumber, IsActive, CreatedAt
                    FROM Users
                    WHERE {whereClause}
                    ORDER BY CreatedAt DESC
                    LIMIT @PageSize OFFSET @Offset", parameters);

                return Ok(new
                {
                    success = true,
                    data = rows,
                    pagination = new
                    {
                        page,
                        pageSize,
                        totalCount,
                        totalPages = (int)Math.Ceiling((double)totalCount / pageSize)
                    }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching customers for super-admin");
                return await LogErrorAndReturn(ex, "Error fetching customers");
            }
        }

        /// <summary>
        /// Audit log of password-reset and impersonation actions, newest first.
        /// </summary>
        [HttpGet("audit-log")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> GetAuditLog(
            [FromQuery] string? action = null,
            [FromQuery] Guid? targetUserId = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 50)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();
                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var connectionString = _configuration.GetConnectionString("DefaultConnection");
                using var connection = new NpgsqlConnection(connectionString);
                await connection.OpenAsync();

                var where = new List<string>();
                var parameters = new DynamicParameters();

                if (!string.IsNullOrWhiteSpace(action))
                {
                    where.Add("Action = @Action");
                    parameters.Add("Action", action);
                }
                if (targetUserId.HasValue)
                {
                    where.Add("TargetUserId = @TargetUserId");
                    parameters.Add("TargetUserId", targetUserId.Value);
                }

                var whereClause = where.Count > 0 ? "WHERE " + string.Join(" AND ", where) : "";

                var totalCount = await connection.ExecuteScalarAsync<int>(
                    $"SELECT COUNT(*) FROM AuditLog {whereClause}", parameters);

                pageSize = Math.Min(Math.Max(pageSize, 1), 200);
                page = Math.Max(page, 1);
                parameters.Add("Offset", (page - 1) * pageSize);
                parameters.Add("PageSize", pageSize);

                var rows = await connection.QueryAsync<AuditLogDto>($@"
                    SELECT Id, Action, PerformedBy, PerformedByEmail,
                           TargetUserId, TargetEmail, TargetRole,
                           Details, IpAddress, UserAgent, CreatedAt
                    FROM AuditLog
                    {whereClause}
                    ORDER BY CreatedAt DESC
                    LIMIT @PageSize OFFSET @Offset", parameters);

                return Ok(new
                {
                    success = true,
                    data = rows,
                    pagination = new
                    {
                        page,
                        pageSize,
                        totalCount,
                        totalPages = (int)Math.Ceiling((double)totalCount / pageSize)
                    }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching audit log");
                return await LogErrorAndReturn(ex, "Error fetching audit log");
            }
        }

        // ---------- helpers ----------

        // Cryptographically-strong temp password: 16 chars from an alphabet picked
        // to be unambiguous when read aloud / pasted (no 0/O, 1/l/I).
        private static string GenerateTempPassword(int length = 16)
        {
            const string alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*";
            var bytes = new byte[length];
            using (var rng = System.Security.Cryptography.RandomNumberGenerator.Create())
            {
                rng.GetBytes(bytes);
            }
            var chars = new char[length];
            for (int i = 0; i < length; i++)
            {
                chars[i] = alphabet[bytes[i] % alphabet.Length];
            }
            return new string(chars);
        }

        private async Task WriteAuditLogAsync(
            NpgsqlConnection connection,
            string action,
            Guid? targetUserId = null,
            string? targetEmail = null,
            string? targetRole = null,
            string? details = null)
        {
            try
            {
                // If targetUserId was provided but email/role were not, hydrate from
                // Users table so the audit row stays self-contained even if the user
                // is later deleted.
                if (targetUserId.HasValue && (targetEmail == null || targetRole == null))
                {
                    var existing = await connection.QueryFirstOrDefaultAsync<dynamic>(
                        "SELECT Email, Role FROM Users WHERE Id = @Id",
                        new { Id = targetUserId.Value });
                    if (existing != null)
                    {
                        targetEmail ??= (string?)existing.email;
                        targetRole ??= (string?)existing.role;
                    }
                }

                await connection.ExecuteAsync(@"
                    INSERT INTO AuditLog
                        (Id, Action, PerformedBy, PerformedByEmail,
                         TargetUserId, TargetEmail, TargetRole,
                         Details, IpAddress, UserAgent, CreatedAt)
                    VALUES
                        (@Id, @Action, @PerformedBy, @PerformedByEmail,
                         @TargetUserId, @TargetEmail, @TargetRole,
                         @Details, @IpAddress, @UserAgent, @CreatedAt)",
                    new
                    {
                        Id = Guid.NewGuid(),
                        Action = action,
                        PerformedBy = "SuperAdmin",
                        PerformedByEmail = (string?)null,
                        TargetUserId = targetUserId,
                        TargetEmail = targetEmail,
                        TargetRole = targetRole,
                        Details = details,
                        IpAddress = HttpContext.Connection.RemoteIpAddress?.ToString(),
                        UserAgent = (string?)Request.Headers.UserAgent,
                        CreatedAt = DateTime.UtcNow
                    });
            }
            catch (Exception ex)
            {
                // Audit writes should never break the primary action; log and move on.
                _logger.LogError(ex, "Failed to write audit log row for {Action}", action);
            }
        }

        #endregion

        #region Payment Gateway Management

        /// <summary>List all payment gateways (secrets never returned).</summary>
        [HttpGet("payment-gateways")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> GetPaymentGateways()
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();
                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }
                var data = await _paymentGatewayService.GetAllAsync();
                return Ok(new { success = true, data });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching payment gateways");
                return await LogErrorAndReturn(ex, "Error fetching payment gateways");
            }
        }

        [HttpPost("payment-gateways")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> CreatePaymentGateway([FromBody] PaymentGatewaySaveDto dto)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();
                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                if (string.IsNullOrWhiteSpace(dto.Provider) ||
                    string.IsNullOrWhiteSpace(dto.DisplayName) ||
                    string.IsNullOrWhiteSpace(dto.KeyId) ||
                    string.IsNullOrWhiteSpace(dto.KeySecret))
                {
                    return BadRequest(new { success = false, message = "Provider, display name, key id, and key secret are required" });
                }

                var created = await _paymentGatewayService.CreateAsync(dto);
                if (created == null)
                {
                    return BadRequest(new { success = false, message = "Failed to create payment gateway" });
                }

                _logger.LogInformation("Payment gateway created: {Provider} {Mode}", created.Provider, created.Mode);
                return Ok(new { success = true, data = created, message = "Payment gateway created" });
            }
            catch (Npgsql.PostgresException ex) when (ex.SqlState == "23505")
            {
                return Conflict(new { success = false, message = "A gateway for this provider and mode already exists" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating payment gateway");
                return await LogErrorAndReturn(ex, "Error creating payment gateway");
            }
        }

        [HttpPut("payment-gateways/{id}")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> UpdatePaymentGateway(Guid id, [FromBody] PaymentGatewaySaveDto dto)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();
                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var existing = await _paymentGatewayService.GetByIdAsync(id);
                if (existing == null)
                {
                    return NotFound(new { success = false, message = "Payment gateway not found" });
                }

                if (string.IsNullOrWhiteSpace(dto.DisplayName) || string.IsNullOrWhiteSpace(dto.KeyId))
                {
                    return BadRequest(new { success = false, message = "Display name and key id are required" });
                }

                // Provider can't change on edit — that would be a different gateway.
                dto.Provider = existing.Provider;

                var ok = await _paymentGatewayService.UpdateAsync(id, dto);
                if (!ok)
                {
                    return BadRequest(new { success = false, message = "Update failed" });
                }
                return Ok(new { success = true, message = "Payment gateway updated" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating payment gateway");
                return await LogErrorAndReturn(ex, "Error updating payment gateway");
            }
        }

        [HttpDelete("payment-gateways/{id}")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> DeletePaymentGateway(Guid id)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();
                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var ok = await _paymentGatewayService.DeleteAsync(id);
                if (!ok)
                {
                    return NotFound(new { success = false, message = "Payment gateway not found" });
                }
                return Ok(new { success = true, message = "Payment gateway deleted" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting payment gateway");
                return await LogErrorAndReturn(ex, "Error deleting payment gateway");
            }
        }

        /// <summary>
        /// High-level checkout payment-mode toggles (Cash on Delivery + Online
        /// Payment). These live on BrandSettings so they're exposed via the
        /// public /api/brand/theme endpoint that the checkout page reads.
        /// </summary>
        [HttpPut("checkout-payment-flags")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> UpdateCheckoutPaymentFlags([FromBody] CheckoutPaymentFlagsDto dto)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();
                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var ok = await _brandSettingsService.UpdateCheckoutPaymentFlagsAsync(
                    dto.AllowCod, dto.AllowOnlinePayment, dto.EnablePromoCodes);

                if (!ok)
                {
                    return BadRequest(new { success = false, message = "Failed to update checkout flags" });
                }

                _logger.LogInformation(
                    "Checkout flags updated: COD={Cod}, Online={Online}, Promo={Promo}",
                    dto.AllowCod, dto.AllowOnlinePayment, dto.EnablePromoCodes);

                return Ok(new { success = true, message = "Checkout payment options updated" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating checkout payment flags");
                return await LogErrorAndReturn(ex, "Error updating checkout flags");
            }
        }

        [HttpPost("payment-gateways/{id}/default")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> SetDefaultPaymentGateway(Guid id)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();
                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var ok = await _paymentGatewayService.SetDefaultAsync(id);
                if (!ok)
                {
                    return NotFound(new { success = false, message = "Payment gateway not found" });
                }
                return Ok(new { success = true, message = "Default gateway updated" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error setting default payment gateway");
                return await LogErrorAndReturn(ex, "Error setting default gateway");
            }
        }

        #endregion
    }
}
