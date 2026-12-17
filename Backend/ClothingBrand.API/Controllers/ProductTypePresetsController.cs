using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class ProductTypePresetsController : ApiControllerBase
    {
        private readonly IProductTypePreset _presets;
        private readonly ILogger<ProductTypePresetsController> _logger;

        public ProductTypePresetsController(IProductTypePreset presets, ILogger<ProductTypePresetsController> logger)
        {
            _presets = presets;
            _logger = logger;
        }

        // Read-only config consumed by both the admin category form and the SuperAdmin
        // page. Left unauthenticated to match Categories/TaxClasses GET (the admin app and
        // the SuperAdmin app authenticate via different schemes). Writes stay SuperAdmin-only.
        [HttpGet]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetPresets([FromQuery] bool includeInactive = false)
        {
            try
            {
                var presets = await _presets.GetAllAsync(includeInactive);
                return Ok(new { success = true, data = presets, count = presets.Count() });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching product-type presets");
                return await LogErrorAndReturn(ex, "An error occurred while fetching product-type presets");
            }
        }

        [HttpPost]
        [SuperAdminAuthorization]
        public async Task<IActionResult> CreatePreset([FromBody] ProductTypePresetSaveDto dto)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(dto.Title))
                    return BadRequest(new { success = false, message = "Title is required" });

                var id = await _presets.CreateAsync(dto);
                return Ok(new { success = true, message = "Preset created", data = new { id } });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating product-type preset");
                return await LogErrorAndReturn(ex, "An error occurred while creating the preset");
            }
        }

        [HttpPut("{id}")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> UpdatePreset(Guid id, [FromBody] ProductTypePresetSaveDto dto)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(dto.Title))
                    return BadRequest(new { success = false, message = "Title is required" });

                var ok = await _presets.UpdateAsync(id, dto);
                if (!ok)
                    return NotFound(new { success = false, message = "Preset not found" });

                return Ok(new { success = true, message = "Preset updated" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating product-type preset {Id}", id);
                return await LogErrorAndReturn(ex, "An error occurred while updating the preset");
            }
        }

        [HttpDelete("{id}")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> DeletePreset(Guid id)
        {
            try
            {
                var ok = await _presets.DeleteAsync(id);
                if (!ok)
                    return NotFound(new { success = false, message = "Preset not found" });

                return Ok(new { success = true, message = "Preset deleted" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting product-type preset {Id}", id);
                return await LogErrorAndReturn(ex, "An error occurred while deleting the preset");
            }
        }
    }
}
