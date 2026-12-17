using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.Services;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System.Security.Claims;

namespace ClothingBrand.API.Controllers
{
    /// <summary>
    /// Back-in-stock notification subscriptions. Customers register on the
    /// product detail page when stock is 0; admin reviews the grouped list
    /// and triggers email broadcasts once a product is restocked.
    /// </summary>
    [ApiController]
    [Route("api/stock-notifications")]
    [Produces("application/json")]
    public class StockNotificationsController : ApiControllerBase
    {
        private readonly IStockNotification _service;
        private readonly IBrandSettings _brandSettings;
        private readonly ILogger<StockNotificationsController> _logger;

        public StockNotificationsController(
            IStockNotification service,
            IBrandSettings brandSettings,
            ILogger<StockNotificationsController> logger)
        {
            _service = service;
            _brandSettings = brandSettings;
            _logger = logger;
        }

        // ----- Customer (anonymous OK) -----

        /// <summary>
        /// Register an email for restock notification. Anonymous-friendly:
        /// guests submit their own email, authenticated users get the same
        /// endpoint but we also attach their userId for the admin's reference.
        /// </summary>
        [HttpPost]
        [EnableRateLimiting(RateLimits.Visitor)]
        public async Task<IActionResult> Register([FromBody] StockNotificationCreateDto dto)
        {
            try
            {
                if (!ModelState.IsValid)
                    return BadRequest(new { success = false, message = "Please provide a valid email." });

                Guid? userId = null;
                if (User?.Identity?.IsAuthenticated == true)
                {
                    var idClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                    if (Guid.TryParse(idClaim, out var parsedId)) userId = parsedId;
                }

                var result = await _service.RegisterAsync(dto.ProductId, dto.Email, userId);

                // 404 only when the product genuinely doesn't exist. The other states
                // (already registered, in stock) are intentional 200s so the client can
                // surface a friendly message without treating it as an error.
                if (result.Status == StockNotificationRegisterStatus.ProductNotFound)
                    return NotFound(new { success = false, message = result.Message });

                return Ok(new
                {
                    success = result.Status == StockNotificationRegisterStatus.Registered,
                    status = result.Status.ToString(),
                    message = result.Message
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error registering stock notification");
                return await LogErrorAndReturn(ex, "Error registering notification");
            }
        }

        // ----- Admin -----

        /// <summary>Pending notifications, grouped per product, oldest request first.</summary>
        [HttpGet("grouped")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> ListGrouped()
        {
            try
            {
                var data = await _service.GetPendingGroupedAsync();
                return Ok(new { success = true, data });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error listing stock notifications");
                return await LogErrorAndReturn(ex, "Error listing notifications");
            }
        }

        /// <summary>
        /// Send "back in stock" emails to everyone pending on this product.
        /// Only successfully-sent rows are marked notified, so failures can be retried.
        /// </summary>
        [HttpPost("products/{productId:guid}/send")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> Send(Guid productId)
        {
            try
            {
                var theme = await _brandSettings.GetActiveThemeAsync();
                var brandName = !string.IsNullOrWhiteSpace(theme?.BrandName) ? theme!.BrandName : "Our store";

                var result = await _service.SendNotificationsForProductAsync(productId, brandName);

                var message = result.SentCount == 0 && result.FailedCount == 0
                    ? "No pending notifications for this product."
                    : $"Sent {result.SentCount} email(s). {(result.FailedCount > 0 ? $"{result.FailedCount} failed." : "")}";

                return Ok(new { success = true, data = result, message = message.Trim() });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error sending stock notifications for product {ProductId}", productId);
                return await LogErrorAndReturn(ex, "Error sending notifications");
            }
        }
    }
}
