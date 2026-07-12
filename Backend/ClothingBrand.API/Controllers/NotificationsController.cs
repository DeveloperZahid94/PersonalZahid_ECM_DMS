using ClothingBrand.API.Attributes;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    [RoleAuthorization("Admin", "SuperAdmin", "Customer", "DeliveryAgent")]
    public class NotificationsController : ApiControllerBase
    {
        private readonly INotification _notificationService;
        private readonly ILogger<NotificationsController> _logger;

        public NotificationsController(INotification notificationService, ILogger<NotificationsController> logger)
        {
            _notificationService = notificationService;
            _logger = logger;
        }

        /// <summary>
        /// Get all notifications for the current user
        /// </summary>
        [HttpGet("my-notifications")]
        public async Task<IActionResult> GetMyNotifications()
        {
            try
            {
                var userId = (Guid)HttpContext.Items["UserId"]!;
                _logger.LogInformation("Fetching notifications for user: {UserId}", userId);

                var notifications = await _notificationService.GetUserNotificationsAsync(userId);
                return Ok(new { success = true, data = notifications, count = notifications.Count() });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching notifications");
                return await LogErrorAndReturn(ex, "Error fetching notifications");
            }
        }

        /// <summary>
        /// Get unread notifications for the current user
        /// </summary>
        [HttpGet("unread")]
        public async Task<IActionResult> GetUnreadNotifications()
        {
            try
            {
                var userId = (Guid)HttpContext.Items["UserId"]!;
                _logger.LogInformation("Fetching unread notifications for user: {UserId}", userId);

                var notifications = await _notificationService.GetUnreadNotificationsAsync(userId);
                return Ok(new { success = true, data = notifications, count = notifications.Count() });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching unread notifications");
                return await LogErrorAndReturn(ex, "Error fetching notifications");
            }
        }

        /// <summary>
        /// Get unread notification count
        /// </summary>
        [HttpGet("unread-count")]
        public async Task<IActionResult> GetUnreadCount()
        {
            try
            {
                var userId = (Guid)HttpContext.Items["UserId"]!;
                var count = await _notificationService.GetUnreadCountAsync(userId);

                return Ok(new { success = true, count });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching unread count");
                return await LogErrorAndReturn(ex, "Error fetching count");
            }
        }

        /// <summary>
        /// Mark a notification as read
        /// </summary>
        [HttpPut("{id}/mark-read")]
        public async Task<IActionResult> MarkAsRead(Guid id)
        {
            try
            {
                var userId = (Guid)HttpContext.Items["UserId"]!;
                _logger.LogInformation("Marking notification {NotificationId} as read for user {UserId}", id, userId);

                var success = await _notificationService.MarkAsReadAsync(id);
                if (!success)
                    return NotFound(new { success = false, message = "Notification not found" });

                return Ok(new { success = true, message = "Notification marked as read" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error marking notification as read");
                return await LogErrorAndReturn(ex, "Error updating notification");
            }
        }

        /// <summary>
        /// Mark all notifications as read for current user
        /// </summary>
        [HttpPut("mark-all-read")]
        public async Task<IActionResult> MarkAllAsRead()
        {
            try
            {
                var userId = (Guid)HttpContext.Items["UserId"]!;
                _logger.LogInformation("Marking all notifications as read for user {UserId}", userId);

                await _notificationService.MarkAllAsReadAsync(userId);
                return Ok(new { success = true, message = "All notifications marked as read" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error marking all notifications as read");
                return await LogErrorAndReturn(ex, "Error updating notifications");
            }
        }

        /// <summary>
        /// Delete a notification
        /// </summary>
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteNotification(Guid id)
        {
            try
            {
                var userId = (Guid)HttpContext.Items["UserId"]!;
                _logger.LogInformation("Deleting notification {NotificationId} for user {UserId}", id, userId);

                var success = await _notificationService.DeleteNotificationAsync(id);
                if (!success)
                    return NotFound(new { success = false, message = "Notification not found" });

                return Ok(new { success = true, message = "Notification deleted" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting notification");
                return await LogErrorAndReturn(ex, "Error deleting notification");
            }
        }
    }
}
