using ClothingBrand.API.Attributes;
using ClothingBrand.API.Demo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    /// <summary>Prepares the sample store used by the admin's demo mode.</summary>
    [ApiController]
    [Route("api/[controller]")]
    [RoleAuthorization("Admin")]
    public class DemoController : ApiControllerBase
    {
        private readonly DemoDatabase _demo;
        private readonly ILogger<DemoController> _logger;

        public DemoController(DemoDatabase demo, ILogger<DemoController> logger)
        {
            _demo = demo;
            _logger = logger;
        }

        /// <summary>Make the demo store ready, creating it the first time.</summary>
        [HttpPost("start")]
        public Task<IActionResult> Start() => PrepareAsync(reset: false);

        /// <summary>Throw away changes made in the demo store and fill it again.</summary>
        [HttpPost("reset")]
        public Task<IActionResult> Reset() => PrepareAsync(reset: true);

        private async Task<IActionResult> PrepareAsync(bool reset)
        {
            try
            {
                var adminId = (Guid)HttpContext.Items["UserId"]!;
                var ready = await _demo.PrepareAsync(adminId, $"{Request.Scheme}://{Request.Host}", reset);
                return ready
                    ? Ok(new { success = true, message = "Demo store is ready" })
                    : StatusCode(403, new { success = false, message = "Only an active admin can use demo mode" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Could not prepare the demo store");
                return await LogErrorAndReturn(ex, "The demo store could not be prepared");
            }
        }
    }
}
