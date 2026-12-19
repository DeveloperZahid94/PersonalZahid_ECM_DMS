using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class BrandController : ApiControllerBase
    {
        private readonly IBrandSettings _brandSettingsService;
        private readonly IWebHostEnvironment _environment;
        private readonly ILogger<BrandController> _logger;

        public BrandController(IBrandSettings brandSettingsService, IWebHostEnvironment environment, ILogger<BrandController> logger)
        {
            _brandSettingsService = brandSettingsService;
            _environment = environment;
            _logger = logger;
        }

        /// <summary>
        /// Get active brand theme (public endpoint for app initialization)
        /// </summary>
        [HttpGet("theme")]
        // No ResponseCache — these settings (idle timeout, brand colours, etc.)
        // are admin-editable from /admin/settings and must take effect immediately.
        // The endpoint is small and only hit on app init, so caching adds little
        // benefit and the 5-minute staleness caused saved settings to silently
        // not apply until the cache TTL expired.
        public async Task<IActionResult> GetTheme()
        {
            try
            {
                var theme = await _brandSettingsService.GetActiveThemeAsync();

                if (theme == null)
                {
                    // Return defaults if no settings exist
                    _logger.LogWarning("No brand settings found, returning defaults");

                    return Ok(new
                    {
                        success = true,
                        data = new BrandThemeDto
                        {
                            BrandName = "ARN-ME",
                            BrandTagline = "Your Fashion Destination",
                            PrimaryColor = "#53d22d",
                            PrimaryDark = "#3fa822",
                            PrimaryLight = "#7de55e",
                            SecondaryColor = "#152012",
                            AccentColor = "#ff9800",
                            ButtonPrimaryBg = "#53d22d",
                            ButtonPrimaryText = "#152012",
                            ButtonSecondaryBg = "#18181b",
                            ButtonSecondaryText = "#ffffff",
                            SuccessColor = "#28a745",
                            DangerColor = "#dc3545",
                            WarningColor = "#ffc107",
                            InfoColor = "#17a2b8",
                            SidebarBgColor = "#1e293b",
                            SidebarTextColor = "#94a3b8",
                            SidebarHoverColor = "#334155",
                            HeaderBgColor = "#ffffff",
                            BodyBgColor = "#f5f5f5",
                            FontFamily = "Manrope, Inter, Roboto, sans-serif",
                            ShowSocialLogin = true,
                            ShowPoweredBy = true
                        }
                    });
                }

                return Ok(new { success = true, data = theme });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching brand theme");
                return await LogErrorAndReturn(ex, "Error fetching theme");
            }
        }

        /// <summary>
        /// Get store info (public endpoint for About/Contact pages)
        /// </summary>
        [HttpGet("store-info")]
        // No ResponseCache — see /theme above. Return policy, social URLs, address,
        // and other public settings need to reflect admin saves immediately.
        public async Task<IActionResult> GetStoreInfo()
        {
            try
            {
                var storeInfo = await _brandSettingsService.GetStoreInfoAsync();

                if (storeInfo == null)
                {
                    // Return defaults if no settings exist
                    return Ok(new
                    {
                        success = true,
                        data = new StoreInfoDto
                        {
                            BrandName = "ARN-ME",
                            BrandTagline = "Your Fashion Destination"
                        }
                    });
                }

                return Ok(new { success = true, data = storeInfo });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching store info");
                return await LogErrorAndReturn(ex, "Error fetching store info");
            }
        }

        /// <summary>
        /// Get admin settings (for regular admin users)
        /// </summary>
        [HttpGet("admin-settings")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> GetAdminSettings()
        {
            try
            {
                var settings = await _brandSettingsService.GetAdminSettingsAsync();

                if (settings == null)
                {
                    return NotFound(new { success = false, message = "Settings not found" });
                }

                return Ok(new { success = true, data = settings });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching admin settings");
                return await LogErrorAndReturn(ex, "Error fetching settings");
            }
        }

        /// <summary>
        /// Update admin settings (for regular admin users)
        /// </summary>
        [HttpPut("admin-settings")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> UpdateAdminSettings([FromBody] AdminSettingsSaveDto settingsDto)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(settingsDto.BrandName))
                {
                    return BadRequest(new { success = false, message = "Brand name is required" });
                }

                _logger.LogInformation("Updating admin settings");

                var success = await _brandSettingsService.UpdateAdminSettingsAsync(settingsDto);

                if (!success)
                {
                    return BadRequest(new { success = false, message = "Failed to update settings" });
                }

                _logger.LogInformation("Admin settings updated successfully");

                return Ok(new { success = true, message = "Settings updated successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating admin settings");
                return await LogErrorAndReturn(ex, "Error updating settings");
            }
        }

        /// <summary>
        /// Upload brand logo (for regular admin users)
        /// </summary>
        [HttpPost("upload-logo")]
        [RoleAuthorization("Admin")]
        [RequestSizeLimit(5_242_880)] // 5 MB limit
        public async Task<IActionResult> UploadLogo(IFormFile file, [FromServices] Services.UploadStore store)
        {
            try
            {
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
    }
}
