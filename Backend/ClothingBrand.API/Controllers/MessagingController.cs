using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    /// <summary>WhatsApp and SMS, set up by the Super Admin. Only <see cref="GetStatus"/> is public.</summary>
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class MessagingController : ApiControllerBase
    {
        private const string ScriptMissing = "Run the script 2026-12-17_AddMessaging.sql on your database first, then open this page again.";

        private readonly IMessaging _messaging;
        private readonly IBrandSettings _brand;
        private readonly ILogger<MessagingController> _logger;

        public MessagingController(IMessaging messaging, IBrandSettings brand, ILogger<MessagingController> logger)
        {
            _messaging = messaging;
            _brand = brand;
            _logger = logger;
        }

        /// <summary>Whether customers are messaged about new orders, so checkout can say so.</summary>
        [HttpGet("status")]
        public async Task<IActionResult> GetStatus()
        {
            var (whatsApp, sms) = await _messaging.GetCustomerChannelsAsync();
            return Ok(new { success = true, data = new { whatsApp, sms } });
        }

        [HttpGet]
        [SuperAdminAuthorization]
        public Task<IActionResult> Get() => Run("opening WhatsApp and SMS", async () =>
            Ok(new { success = true, data = new { settings = await _messaging.GetSettingsAsync(), templates = await _messaging.GetTemplatesAsync() } }));

        [HttpPut("settings")]
        [SuperAdminAuthorization]
        public Task<IActionResult> SaveSettings([FromBody] MessagingSettingsSaveDto settings) => Run("saving WhatsApp and SMS", async () =>
            Answer(await _messaging.SaveSettingsAsync(settings)));

        [HttpPut("templates")]
        [SuperAdminAuthorization]
        public Task<IActionResult> SaveTemplate([FromBody] MessageTemplateDto template) => Run("saving a message", async () =>
            Answer(await _messaging.SaveTemplateAsync(template)));

        [HttpPost("test")]
        [SuperAdminAuthorization]
        public Task<IActionResult> Test([FromBody] MessageTestDto test) => Run("sending a test message", async () =>
        {
            var (ok, message) = await _messaging.SendTestAsync(test);
            return Ok(new { success = ok, message });
        });

        [HttpGet("logs")]
        [SuperAdminAuthorization]
        public Task<IActionResult> GetLogs([FromQuery] string? status, [FromQuery] string? search, [FromQuery] int page = 1, [FromQuery] int pageSize = 25) => Run("opening the message history", async () =>
            Ok(new { success = true, data = await _messaging.GetLogsAsync(status, search, Math.Max(page, 1), Math.Clamp(pageSize, 1, 100)) }));

        [HttpPost("logs/{id:guid}/send-again")]
        [SuperAdminAuthorization]
        public Task<IActionResult> SendAgain(Guid id) => Run("sending a message again", async () =>
            Answer(await _messaging.SendAgainAsync(id) ? null : "Only a failed message about an order, to a complete phone number, can be sent again."));

        private IActionResult Answer(string? problem)
            => problem == null ? Ok(new { success = true }) : BadRequest(new { success = false, message = problem });

        private async Task<IActionResult> Run(string doing, Func<Task<IActionResult>> action)
        {
            try
            {
                if (HttpContext.Items["SuperAdminToken"]?.ToString() is not { Length: > 0 } token || !await _brand.ValidateSuperAdminTokenAsync(token))
                    return Unauthorized(new { success = false, message = "Invalid session" });
                if (await _messaging.GetSettingsAsync() == null)
                    return Conflict(new { success = false, message = ScriptMissing });
                return await action();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error {Doing}", doing);
                return await LogErrorAndReturn(ex, $"Something went wrong while {doing}.");
            }
        }
    }
}
