using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    /// <summary>
    /// SuperAdmin-only database tools: full backups, per-table backups/clones.
    /// All endpoints require a valid SuperAdmin Bearer token.
    /// </summary>
    [ApiController]
    [Route("api/superadmin/dbtools")]
    [Produces("application/json")]
    public class SuperAdminDatabaseController : ApiControllerBase
    {
        private readonly IDatabaseAdmin _dbAdmin;
        private readonly IBrandSettings _brandSettingsService;
        private readonly ILogger<SuperAdminDatabaseController> _logger;

        public SuperAdminDatabaseController(
            IDatabaseAdmin dbAdmin,
            IBrandSettings brandSettingsService,
            ILogger<SuperAdminDatabaseController> logger)
        {
            _dbAdmin = dbAdmin;
            _brandSettingsService = brandSettingsService;
            _logger = logger;
        }

        private async Task<bool> IsValidSessionAsync()
        {
            var token = HttpContext.Items["SuperAdminToken"]?.ToString();
            return !string.IsNullOrEmpty(token) && await _brandSettingsService.ValidateSuperAdminTokenAsync(token);
        }

        /// <summary>List all tables with approximate row counts.</summary>
        [HttpGet("tables")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> GetTables()
        {
            try
            {
                if (!await IsValidSessionAsync())
                    return Unauthorized(new { success = false, message = "Invalid session" });

                var tables = await _dbAdmin.GetTablesAsync();
                return Ok(new { success = true, data = tables });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error listing tables");
                return await LogErrorAndReturn(ex, "Error listing tables");
            }
        }

        /// <summary>Download a full pg_dump backup (schema + data) of the database.</summary>
        [HttpGet("backup")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> FullBackup()
        {
            try
            {
                if (!await IsValidSessionAsync())
                    return Unauthorized(new { success = false, message = "Invalid session" });

                var (ok, error, data, fileName) = await _dbAdmin.CreateFullBackupAsync();
                if (!ok || data == null)
                    return BadRequest(new { success = false, message = error ?? "Backup failed" });

                return File(data, "application/sql", fileName);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating full backup");
                return await LogErrorAndReturn(ex, "Error creating backup");
            }
        }

        /// <summary>Create an in-DB timestamped copy of a table.</summary>
        [HttpPost("tables/backup")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> BackupTable([FromBody] TableNameDto dto)
        {
            try
            {
                if (!await IsValidSessionAsync())
                    return Unauthorized(new { success = false, message = "Invalid session" });

                var (ok, error, newTable) = await _dbAdmin.BackupTableAsync(dto.TableName);
                if (!ok)
                    return BadRequest(new { success = false, message = error ?? "Backup failed" });

                return Ok(new { success = true, message = $"Table backed up as {newTable}", data = new { newTable } });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error backing up table");
                return await LogErrorAndReturn(ex, "Error backing up table");
            }
        }

        /// <summary>Clone a table (structure +/- data) into a brand-new name.</summary>
        [HttpPost("tables/clone")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> CloneTable([FromBody] CloneTableRequestDto dto)
        {
            try
            {
                if (!await IsValidSessionAsync())
                    return Unauthorized(new { success = false, message = "Invalid session" });

                var (ok, error) = await _dbAdmin.CloneTableAsync(dto);
                if (!ok)
                    return BadRequest(new { success = false, message = error ?? "Clone failed" });

                return Ok(new { success = true, message = $"Table cloned to {dto.NewTableName}" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error cloning table");
                return await LogErrorAndReturn(ex, "Error cloning table");
            }
        }

        /// <summary>Drop a tool-created table (core tables are protected).</summary>
        [HttpDelete("tables/{tableName}")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> DropTable(string tableName)
        {
            try
            {
                if (!await IsValidSessionAsync())
                    return Unauthorized(new { success = false, message = "Invalid session" });

                var (ok, error) = await _dbAdmin.DropTableAsync(tableName);
                if (!ok)
                    return BadRequest(new { success = false, message = error ?? "Drop failed" });

                return Ok(new { success = true, message = "Table dropped" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error dropping table");
                return await LogErrorAndReturn(ex, "Error dropping table");
            }
        }
    }
}
