using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class TaxClassesController : ApiControllerBase
    {
        private readonly ITaxClass _taxClassService;
        private readonly ILogger<TaxClassesController> _logger;

        public TaxClassesController(ITaxClass taxClassService, ILogger<TaxClassesController> logger)
        {
            _taxClassService = taxClassService;
            _logger = logger;
        }

        [HttpGet]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status500InternalServerError)]
        public async Task<IActionResult> GetTaxClasses([FromQuery] bool includeInactive = false)
        {
            try
            {
                var classes = await _taxClassService.GetAllAsync(includeInactive);
                return Ok(new { success = true, data = classes, count = classes.Count() });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching tax classes");
                return await LogErrorAndReturn(ex, "An error occurred while fetching tax classes");
            }
        }

        [HttpGet("{id}")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status500InternalServerError)]
        public async Task<IActionResult> GetTaxClassById(Guid id)
        {
            try
            {
                var taxClass = await _taxClassService.GetByIdAsync(id);
                if (taxClass == null)
                {
                    return NotFound(new { success = false, message = $"Tax class {id} not found" });
                }
                return Ok(new { success = true, data = taxClass });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching tax class {Id}", id);
                return await LogErrorAndReturn(ex, "An error occurred while fetching the tax class");
            }
        }

        [HttpPost]
        [RoleAuthorization("Admin")]
        [ProducesResponseType(StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status500InternalServerError)]
        public async Task<IActionResult> CreateTaxClass([FromBody] TaxClassSaveDto dto)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(dto.Name))
                {
                    return BadRequest(new { success = false, message = "Name is required" });
                }
                if (dto.RatePercent < 0 || dto.RatePercent > 100)
                {
                    return BadRequest(new { success = false, message = "RatePercent must be between 0 and 100" });
                }

                var id = await _taxClassService.CreateAsync(dto);
                return CreatedAtAction(nameof(GetTaxClassById), new { id }, new
                {
                    success = true,
                    message = "Tax class created successfully",
                    data = new { id }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating tax class");
                return await LogErrorAndReturn(ex, "An error occurred while creating the tax class");
            }
        }

        [HttpPut("{id}")]
        [RoleAuthorization("Admin")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status500InternalServerError)]
        public async Task<IActionResult> UpdateTaxClass(Guid id, [FromBody] TaxClassSaveDto dto)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(dto.Name))
                {
                    return BadRequest(new { success = false, message = "Name is required" });
                }
                if (dto.RatePercent < 0 || dto.RatePercent > 100)
                {
                    return BadRequest(new { success = false, message = "RatePercent must be between 0 and 100" });
                }

                var success = await _taxClassService.UpdateAsync(id, dto);
                if (!success)
                {
                    return NotFound(new { success = false, message = $"Tax class {id} not found" });
                }
                return Ok(new { success = true, message = "Tax class updated successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating tax class {Id}", id);
                return await LogErrorAndReturn(ex, "An error occurred while updating the tax class");
            }
        }

        [HttpPatch("{id}/toggle-active")]
        [RoleAuthorization("Admin")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status500InternalServerError)]
        public async Task<IActionResult> ToggleActive(Guid id)
        {
            try
            {
                var success = await _taxClassService.ToggleActiveAsync(id);
                if (!success)
                {
                    return NotFound(new { success = false, message = $"Tax class {id} not found" });
                }
                return Ok(new { success = true, message = "Tax class status toggled" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error toggling tax class {Id}", id);
                return await LogErrorAndReturn(ex, "An error occurred while toggling the tax class");
            }
        }

        [HttpDelete("{id}")]
        [RoleAuthorization("Admin")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status500InternalServerError)]
        public async Task<IActionResult> DeleteTaxClass(Guid id)
        {
            try
            {
                var result = await _taxClassService.DeleteAsync(id);
                if (!result.Success)
                {
                    if (result.Message.Contains("not found"))
                    {
                        return NotFound(new { success = false, message = result.Message });
                    }
                    return BadRequest(new { success = false, message = result.Message, linkedItemsCount = result.LinkedItemsCount });
                }
                return Ok(new
                {
                    success = true,
                    message = result.Message,
                    actionTaken = result.ActionTaken.ToString(),
                    linkedItemsCount = result.LinkedItemsCount
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting tax class {Id}", id);
                return await LogErrorAndReturn(ex, "An error occurred while deleting the tax class");
            }
        }
    }
}
