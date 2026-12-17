using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class AdminAlertsController : ApiControllerBase
    {
        private readonly IAdminAlert _alerts;
        private readonly ILogger<AdminAlertsController> _logger;

        public AdminAlertsController(IAdminAlert alerts, ILogger<AdminAlertsController> logger)
        {
            _alerts = alerts;
            _logger = logger;
        }

        // Open read (like Categories) so the admin banner and the SuperAdmin list can
        // both fetch. Pass includeInactive=true for the SuperAdmin management view.
        [HttpGet]
        [RoleAuthorization("Admin", "SuperAdmin")]
        public async Task<IActionResult> GetAlerts([FromQuery] bool includeInactive = false)
        {
            try
            {
                var alerts = await _alerts.GetAllAsync(activeOnly: !includeInactive);
                return Ok(new { success = true, data = alerts, count = alerts.Count() });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching admin alerts");
                return await LogErrorAndReturn(ex, "An error occurred while fetching alerts");
            }
        }

        [HttpPost]
        [SuperAdminAuthorization]
        public async Task<IActionResult> CreateAlert([FromBody] AdminAlertSaveDto dto)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(dto.Message))
                    return BadRequest(new { success = false, message = "Message is required" });

                var id = await _alerts.CreateAsync(dto);
                return Ok(new { success = true, message = "Alert sent", data = new { id } });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating admin alert");
                return await LogErrorAndReturn(ex, "An error occurred while creating the alert");
            }
        }

        [HttpPut("{id}")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> UpdateAlert(Guid id, [FromBody] AdminAlertSaveDto dto)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(dto.Message))
                    return BadRequest(new { success = false, message = "Message is required" });

                var ok = await _alerts.UpdateAsync(id, dto);
                if (!ok) return NotFound(new { success = false, message = "Alert not found" });
                return Ok(new { success = true, message = "Alert updated" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating admin alert {Id}", id);
                return await LogErrorAndReturn(ex, "An error occurred while updating the alert");
            }
        }

        [HttpDelete("{id}")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> DeleteAlert(Guid id)
        {
            try
            {
                var ok = await _alerts.DeleteAsync(id);
                if (!ok) return NotFound(new { success = false, message = "Alert not found" });
                return Ok(new { success = true, message = "Alert deleted" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting admin alert {Id}", id);
                return await LogErrorAndReturn(ex, "An error occurred while deleting the alert");
            }
        }
    }
}
