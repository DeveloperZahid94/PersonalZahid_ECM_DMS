using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class SizeChartsController : ApiControllerBase
    {
        private readonly ISizeChart _sizeCharts;
        private readonly ILogger<SizeChartsController> _logger;

        public SizeChartsController(ISizeChart sizeCharts, ILogger<SizeChartsController> logger)
        {
            _sizeCharts = sizeCharts;
            _logger = logger;
        }

        // ----- Admin -----

        /// <summary>List all charts. By default hides inactive; pass includeInactive=true to show them.</summary>
        [HttpGet]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> List([FromQuery] bool includeInactive = false)
        {
            try
            {
                var data = await _sizeCharts.ListSummariesAsync(includeInactive);
                return Ok(new { success = true, data });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error listing size charts");
                return await LogErrorAndReturn(ex, "Error listing size charts");
            }
        }

        /// <summary>Full chart with rows. Admin path.</summary>
        [HttpGet("{id:guid}")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> Get(Guid id)
        {
            try
            {
                var chart = await _sizeCharts.GetByIdAsync(id);
                if (chart == null) return NotFound(new { success = false, message = "Size chart not found." });
                return Ok(new { success = true, data = chart });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching size chart {Id}", id);
                return await LogErrorAndReturn(ex, "Error fetching size chart");
            }
        }

        [HttpPost]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> Create([FromBody] SizeChartSaveDto dto)
        {
            try
            {
                if (!ModelState.IsValid)
                    return BadRequest(new { success = false, message = "Please fill all required fields correctly." });

                var id = await _sizeCharts.CreateAsync(dto);
                var data = await _sizeCharts.GetByIdAsync(id);
                return Ok(new { success = true, data });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating size chart");
                return await LogErrorAndReturn(ex, "Error creating size chart");
            }
        }

        [HttpPut("{id:guid}")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> Update(Guid id, [FromBody] SizeChartSaveDto dto)
        {
            try
            {
                if (!ModelState.IsValid)
                    return BadRequest(new { success = false, message = "Please fill all required fields correctly." });

                var ok = await _sizeCharts.UpdateAsync(id, dto);
                if (!ok) return NotFound(new { success = false, message = "Size chart not found." });

                var data = await _sizeCharts.GetByIdAsync(id);
                return Ok(new { success = true, data });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating size chart {Id}", id);
                return await LogErrorAndReturn(ex, "Error updating size chart");
            }
        }

        [HttpDelete("{id:guid}")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> Delete(Guid id)
        {
            try
            {
                var ok = await _sizeCharts.DeleteAsync(id);
                if (!ok) return NotFound(new { success = false, message = "Size chart not found." });
                return Ok(new { success = true });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting size chart {Id}", id);
                return await LogErrorAndReturn(ex, "Error deleting size chart");
            }
        }

        // ----- Public (customer storefront) -----

        /// <summary>
        /// Anonymous endpoint used by the customer product detail page's
        /// "Size Guide" modal. Returns null shape when the product isn't
        /// linked to a chart.
        /// </summary>
        [HttpGet("by-product/{productId:guid}")]
        public async Task<IActionResult> GetForProduct(Guid productId)
        {
            try
            {
                var chart = await _sizeCharts.GetForProductAsync(productId);
                return Ok(new { success = true, data = chart });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching size chart for product {Id}", productId);
                return await LogErrorAndReturn(ex, "Error fetching size chart");
            }
        }
    }
}
