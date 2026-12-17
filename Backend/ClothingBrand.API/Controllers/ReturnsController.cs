using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.Services;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class ReturnsController : ApiControllerBase
    {
        private readonly IReturn _returnService;
        private readonly INotification _notificationService;
        private readonly ILogger<ReturnsController> _logger;

        public ReturnsController(IReturn returnService, INotification notificationService, ILogger<ReturnsController> logger)
        {
            _returnService = returnService;
            _notificationService = notificationService;
            _logger = logger;
        }

        // ==============================================================
        // CUSTOMER
        // ==============================================================

        /// <summary>
        /// Whether the current customer can return items from the given order,
        /// and which items/quantities are still returnable.
        /// </summary>
        [HttpGet("eligibility/{orderId}")]
        [RoleAuthorization("Customer")]
        public async Task<IActionResult> GetEligibility(Guid orderId)
        {
            try
            {
                var userId = (Guid)HttpContext.Items["UserId"]!;
                var eligibility = await _returnService.GetEligibilityAsync(orderId, userId);
                return Ok(new { success = true, data = eligibility });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error checking return eligibility for order {OrderId}", orderId);
                return await LogErrorAndReturn(ex, "Error checking return eligibility");
            }
        }

        /// <summary>
        /// Create a return request for selected items (Customer only).
        /// </summary>
        [HttpPost]
        [RoleAuthorization("Customer")]
        public async Task<IActionResult> CreateReturn([FromBody] ReturnCreateDto dto)
        {
            try
            {
                var userId = (Guid)HttpContext.Items["UserId"]!;
                var (id, error) = await _returnService.CreateReturnAsync(userId, dto);

                if (id == null)
                    return BadRequest(new { success = false, message = error ?? "Could not create return request" });

                await _notificationService.CreateNotificationAsync(new NotificationCreateDto
                {
                    UserId = userId,
                    Title = "Return Requested",
                    Message = "Your return request has been submitted and is pending review.",
                    Type = "Info",
                    RelatedEntityType = "Return",
                    RelatedEntityId = id
                });

                return Ok(new { success = true, message = "Return request submitted", data = new { id } });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating return request");
                return await LogErrorAndReturn(ex, "Error creating return request");
            }
        }

        /// <summary>
        /// Current customer's return requests.
        /// </summary>
        [HttpGet("my-returns")]
        [RoleAuthorization("Customer")]
        public async Task<IActionResult> GetMyReturns()
        {
            try
            {
                var userId = (Guid)HttpContext.Items["UserId"]!;
                var returns = await _returnService.GetReturnsByCustomerAsync(userId);
                var list = returns.ToList();
                return Ok(new { success = true, data = list, count = list.Count });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching customer returns");
                return await LogErrorAndReturn(ex, "Error fetching returns");
            }
        }

        // ==============================================================
        // GUEST (no login; verified by order number + email + emailed OTP)
        // ==============================================================

        /// <summary>
        /// Returnable items for a guest order, verified by order number + email.
        /// </summary>
        [HttpPost("guest/eligibility")]
        [EnableRateLimiting(RateLimits.SignIn)]
        public async Task<IActionResult> GetGuestEligibility([FromBody] GuestReturnOtpRequestDto dto)
        {
            try
            {
                var eligibility = await _returnService.GetGuestEligibilityAsync(dto.OrderNumber, dto.Email);
                return Ok(new { success = true, data = eligibility });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error checking guest return eligibility");
                return await LogErrorAndReturn(ex, "Error checking return eligibility");
            }
        }

        /// <summary>
        /// Email a one-time code to the guest so they can confirm a return.
        /// </summary>
        [HttpPost("guest/request-otp")]
        [EnableRateLimiting(RateLimits.SignIn)]
        public async Task<IActionResult> RequestGuestOtp([FromBody] GuestReturnOtpRequestDto dto)
        {
            try
            {
                var (ok, error) = await _returnService.RequestGuestOtpAsync(dto.OrderNumber, dto.Email);
                if (!ok)
                    return BadRequest(new { success = false, message = error ?? "Could not send verification code" });
                return Ok(new { success = true, message = "A verification code has been sent to your email." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error requesting guest return OTP");
                return await LogErrorAndReturn(ex, "Error sending verification code");
            }
        }

        /// <summary>
        /// Create a guest return after verifying the emailed OTP.
        /// </summary>
        [HttpPost("guest")]
        [EnableRateLimiting(RateLimits.SignIn)]
        public async Task<IActionResult> CreateGuestReturn([FromBody] GuestReturnCreateDto dto)
        {
            try
            {
                var (id, error) = await _returnService.CreateGuestReturnAsync(dto);
                if (id == null)
                    return BadRequest(new { success = false, message = error ?? "Could not create return request" });
                return Ok(new { success = true, message = "Return request submitted", data = new { id } });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating guest return request");
                return await LogErrorAndReturn(ex, "Error creating return request");
            }
        }

        // ==============================================================
        // ADMIN
        // ==============================================================

        /// <summary>
        /// All return requests (Admin only). Optional ?status= filter.
        /// </summary>
        [HttpGet]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> GetAllReturns([FromQuery] string? status)
        {
            try
            {
                var returns = string.IsNullOrWhiteSpace(status)
                    ? await _returnService.GetAllReturnsAsync()
                    : await _returnService.GetReturnsByStatusAsync(status);
                var list = returns.ToList();
                return Ok(new { success = true, data = new { returns = list, totalCount = list.Count } });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching returns");
                return await LogErrorAndReturn(ex, "Error fetching returns");
            }
        }

        /// <summary>
        /// Single return request by id (Admin only).
        /// </summary>
        [HttpGet("{id}")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> GetReturnById(Guid id)
        {
            try
            {
                var ret = await _returnService.GetReturnByIdAsync(id);
                if (ret == null)
                    return NotFound(new { success = false, message = "Return request not found" });
                return Ok(new { success = true, data = ret });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching return {ReturnId}", id);
                return await LogErrorAndReturn(ex, "Error fetching return");
            }
        }

        /// <summary>
        /// Approve / reject / mark-refunded a return request (Admin only).
        /// </summary>
        [HttpPut("{id}/status")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> UpdateStatus(Guid id, [FromBody] ReturnStatusUpdateDto dto)
        {
            try
            {
                var adminId = (Guid)HttpContext.Items["UserId"]!;
                var ok = await _returnService.UpdateStatusAsync(id, adminId, dto);
                if (!ok)
                    return BadRequest(new { success = false, message = "Invalid status change or return not found" });

                // Notify the customer of the new status.
                var ret = await _returnService.GetReturnByIdAsync(id);
                if (ret != null)
                {
                    var (title, message, type) = dto.Status switch
                    {
                        "Approved" => ("Return Approved", $"Your return {ret.ReturnNumber} has been approved. We'll arrange a pickup.", "Success"),
                        "Rejected" => ("Return Rejected", $"Your return {ret.ReturnNumber} was rejected." + (string.IsNullOrWhiteSpace(ret.AdminNotes) ? "" : $" Note: {ret.AdminNotes}"), "Warning"),
                        "PickupScheduled" => ("Pickup Scheduled", $"A pickup for return {ret.ReturnNumber} has been scheduled" + (ret.PickupScheduledDate.HasValue ? $" for {ret.PickupScheduledDate.Value:MMM d, yyyy}." : "."), "Info"),
                        "PickedUp" => ("Items Picked Up", $"Your items for return {ret.ReturnNumber} have been picked up.", "Info"),
                        "Received" => ("Return Received", $"We've received your returned items for {ret.ReturnNumber}. Your refund will be processed shortly.", "Info"),
                        "Refunded" => ("Refund Processed", $"A refund for return {ret.ReturnNumber} has been processed.", "Success"),
                        _ => ("Return Updated", $"Your return {ret.ReturnNumber} was updated.", "Info")
                    };

                    await _notificationService.CreateNotificationAsync(new NotificationCreateDto
                    {
                        UserId = ret.CustomerId,
                        Title = title,
                        Message = message,
                        Type = type,
                        RelatedEntityType = "Return",
                        RelatedEntityId = id
                    });
                }

                return Ok(new { success = true, message = "Return status updated" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating return {ReturnId}", id);
                return await LogErrorAndReturn(ex, "Error updating return");
            }
        }
    }
}
