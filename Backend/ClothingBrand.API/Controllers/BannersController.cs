using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class BannersController : ApiControllerBase
    {
        private readonly IBanner _bannerService;
        private readonly ILogger<BannersController> _logger;

        public BannersController(IBanner bannerService, ILogger<BannersController> logger)
        {
            _bannerService = bannerService;
            _logger = logger;
        }

        /// <summary>
        /// Get all banners (Admin)
        /// </summary>
        [HttpGet]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> GetAllBanners()
        {
            try
            {
                var banners = await _bannerService.GetAllBannersAsync();
                return Ok(new { success = true, data = banners, count = banners.Count() });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching banners");
                return await LogErrorAndReturn(ex, "Error fetching banners");
            }
        }

        /// <summary>
        /// Get active banners for homepage (Public)
        /// </summary>
        [HttpGet("active")]
        public async Task<IActionResult> GetActiveBanners()
        {
            try
            {
                var banners = await _bannerService.GetActiveBannersAsync();
                return Ok(new { success = true, data = banners, count = banners.Count() });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching active banners");
                return await LogErrorAndReturn(ex, "Error fetching banners");
            }
        }

        /// <summary>
        /// Get banner page data with settings (Public - for homepage)
        /// </summary>
        [HttpGet("page")]
        public async Task<IActionResult> GetBannerPageData()
        {
            try
            {
                var pageData = await _bannerService.GetBannerPageDataAsync();
                return Ok(new { success = true, data = pageData });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching banner page data");
                return await LogErrorAndReturn(ex, "Error fetching banner data");
            }
        }

        /// <summary>
        /// Get banner by ID
        /// </summary>
        [HttpGet("{id}")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> GetBannerById(Guid id)
        {
            try
            {
                var banner = await _bannerService.GetBannerByIdAsync(id);
                if (banner == null)
                    return NotFound(new { success = false, message = "Banner not found" });

                return Ok(new { success = true, data = banner });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching banner {Id}", id);
                return await LogErrorAndReturn(ex, "Error fetching banner");
            }
        }

        /// <summary>
        /// Create a new banner
        /// </summary>
        [HttpPost]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> CreateBanner([FromBody] BannerSaveDto bannerDto)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(bannerDto.Title))
                    return BadRequest(new { success = false, message = "Title is required" });

                if (string.IsNullOrWhiteSpace(bannerDto.ImageUrl))
                    return BadRequest(new { success = false, message = "Image URL is required" });

                var id = await _bannerService.CreateBannerAsync(bannerDto);
                return CreatedAtAction(nameof(GetBannerById), new { id },
                    new { success = true, message = "Banner created successfully", data = new { id } });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating banner");
                return await LogErrorAndReturn(ex, "Error creating banner");
            }
        }

        /// <summary>
        /// Update an existing banner
        /// </summary>
        [HttpPut("{id}")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> UpdateBanner(Guid id, [FromBody] BannerSaveDto bannerDto)
        {
            try
            {
                var existing = await _bannerService.GetBannerByIdAsync(id);
                if (existing == null)
                    return NotFound(new { success = false, message = "Banner not found" });

                var success = await _bannerService.UpdateBannerAsync(id, bannerDto);
                if (!success)
                    return StatusCode(500, new { success = false, message = "Failed to update banner" });

                return Ok(new { success = true, message = "Banner updated successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating banner {Id}", id);
                return await LogErrorAndReturn(ex, "Error updating banner");
            }
        }

        /// <summary>
        /// Delete a banner
        /// </summary>
        [HttpDelete("{id}")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> DeleteBanner(Guid id)
        {
            try
            {
                var existing = await _bannerService.GetBannerByIdAsync(id);
                if (existing == null)
                    return NotFound(new { success = false, message = "Banner not found" });

                var success = await _bannerService.DeleteBannerAsync(id);
                if (!success)
                    return StatusCode(500, new { success = false, message = "Failed to delete banner" });

                return Ok(new { success = true, message = "Banner deleted successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting banner {Id}", id);
                return await LogErrorAndReturn(ex, "Error deleting banner");
            }
        }

        /// <summary>
        /// Update banner display order
        /// </summary>
        [HttpPatch("{id}/order")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> UpdateBannerOrder(Guid id, [FromBody] int newOrder)
        {
            try
            {
                var success = await _bannerService.UpdateBannerOrderAsync(id, newOrder);
                if (!success)
                    return NotFound(new { success = false, message = "Banner not found" });

                return Ok(new { success = true, message = "Banner order updated successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating banner order {Id}", id);
                return await LogErrorAndReturn(ex, "Error updating banner order");
            }
        }

        /// <summary>
        /// Get banner settings
        /// </summary>
        [HttpGet("settings")]
        public async Task<IActionResult> GetBannerSettings()
        {
            try
            {
                var settings = await _bannerService.GetBannerSettingsAsync();
                return Ok(new { success = true, data = settings });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching banner settings");
                return await LogErrorAndReturn(ex, "Error fetching settings");
            }
        }

        /// <summary>
        /// Update banner settings
        /// </summary>
        [HttpPut("settings")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> UpdateBannerSettings([FromBody] BannerSettingsSaveDto settingsDto)
        {
            try
            {
                var success = await _bannerService.UpdateBannerSettingsAsync(settingsDto);
                if (!success)
                    return StatusCode(500, new { success = false, message = "Failed to update settings" });

                return Ok(new { success = true, message = "Banner settings updated successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating banner settings");
                return await LogErrorAndReturn(ex, "Error updating settings");
            }
        }
    }
}
