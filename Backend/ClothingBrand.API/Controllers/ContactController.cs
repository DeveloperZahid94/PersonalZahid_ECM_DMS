using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.Services;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ClothingBrand.API.Controllers
{
    /// <summary>
    /// Contact form submissions from /shop/contact, plus the admin inbox to manage them.
    /// </summary>
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class ContactController : ApiControllerBase
    {
        private readonly IContactMessage _contact;
        private readonly IBrandSettings _brandSettings;
        private readonly ILogger<ContactController> _logger;

        public ContactController(IContactMessage contact, IBrandSettings brandSettings, ILogger<ContactController> logger)
        {
            _contact = contact;
            _brandSettings = brandSettings;
            _logger = logger;
        }

        // ----- Customer (anonymous) -----

        /// <summary>Public endpoint — anonymous customers submit the "Send Us a Message" form.</summary>
        [HttpPost]
        [EnableRateLimiting(RateLimits.Visitor)]
        public async Task<IActionResult> Submit([FromBody] ContactMessageSubmitDto dto)
        {
            try
            {
                if (!ModelState.IsValid)
                    return BadRequest(new { success = false, message = "Please fill all required fields correctly." });

                var ip = HttpContext.Connection.RemoteIpAddress?.ToString();
                var ua = Request.Headers.UserAgent.ToString();

                var saved = await _contact.SubmitAsync(dto, ip, ua);
                _logger.LogInformation("Contact message {Id} received from {Email}", saved.Id, saved.Email);

                return Ok(new { success = true, message = "Thanks for reaching out — we'll get back to you shortly." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error submitting contact message");
                return await LogErrorAndReturn(ex, "Error submitting message");
            }
        }

        // ----- Admin inbox -----

        /// <summary>
        /// List contact messages (newest first). Supports paging, unread filter,
        /// and a case-insensitive search across name / email / subject / message.
        /// </summary>
        [HttpGet("messages")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> List(
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20,
            [FromQuery] bool unreadOnly = false,
            [FromQuery] string? search = null)
        {
            try
            {
                var data = await _contact.ListAsync(page, pageSize, unreadOnly, search);
                return Ok(new { success = true, data });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error listing contact messages");
                return await LogErrorAndReturn(ex, "Error listing messages");
            }
        }

        /// <summary>Get one message. Reading via this endpoint does NOT auto-mark read.</summary>
        [HttpGet("messages/{id:guid}")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> Get(Guid id)
        {
            try
            {
                var msg = await _contact.GetByIdAsync(id);
                if (msg == null)
                    return NotFound(new { success = false, message = "Message not found." });
                return Ok(new { success = true, data = msg });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching contact message {Id}", id);
                return await LogErrorAndReturn(ex, "Error fetching message");
            }
        }

        /// <summary>Toggle read state. Body: { "isRead": true|false }.</summary>
        [HttpPost("messages/{id:guid}/read")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> SetRead(Guid id, [FromBody] SetReadBody body)
        {
            try
            {
                var ok = await _contact.SetReadAsync(id, body?.IsRead ?? true);
                if (!ok) return NotFound(new { success = false, message = "Message not found." });
                return Ok(new { success = true });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error toggling read for {Id}", id);
                return await LogErrorAndReturn(ex, "Error updating message");
            }
        }

        /// <summary>
        /// Send an email reply through the configured email service (Brevo / Resend)
        /// and persist the reply on the contact message for audit.
        /// </summary>
        [HttpPost("messages/{id:guid}/reply")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> Reply(Guid id, [FromBody] ContactMessageReplyDto body)
        {
            try
            {
                if (!ModelState.IsValid || string.IsNullOrWhiteSpace(body?.Message))
                    return BadRequest(new { success = false, message = "Reply message is required." });

                // Brand name is used in the email signature; fall back to a generic
                // label if no brand settings row exists.
                var theme = await _brandSettings.GetActiveThemeAsync();
                var brandName = !string.IsNullOrWhiteSpace(theme?.BrandName) ? theme!.BrandName : "Support";

                var result = await _contact.SendReplyAsync(id, body.Message.Trim(), brandName);
                if (!result.Success)
                {
                    var status = result.Message == null && result.ErrorMessage?.Contains("no longer exists", StringComparison.OrdinalIgnoreCase) == true
                        ? 404
                        : 502;
                    return StatusCode(status, new { success = false, message = result.ErrorMessage ?? "Failed to send reply." });
                }

                return Ok(new { success = true, data = result.Message, message = "Reply sent." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error sending reply for contact message {Id}", id);
                return await LogErrorAndReturn(ex, "Error sending reply");
            }
        }

        [HttpDelete("messages/{id:guid}")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> Delete(Guid id)
        {
            try
            {
                var ok = await _contact.DeleteAsync(id);
                if (!ok) return NotFound(new { success = false, message = "Message not found." });
                return Ok(new { success = true });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting contact message {Id}", id);
                return await LogErrorAndReturn(ex, "Error deleting message");
            }
        }

        public class SetReadBody
        {
            public bool IsRead { get; set; }
        }
    }
}
