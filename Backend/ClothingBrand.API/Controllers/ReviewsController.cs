using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class ReviewsController : ApiControllerBase
    {
        private readonly IReview _reviewService;
        private readonly INotification _notificationService;
        private readonly ILogger<ReviewsController> _logger;

        public ReviewsController(IReview reviewService, INotification notificationService, ILogger<ReviewsController> logger)
        {
            _reviewService = reviewService;
            _notificationService = notificationService;
            _logger = logger;
        }

        /// <summary>
        /// Get reviews for a product (public)
        /// </summary>
        [HttpGet("product/{productId}")]
        public async Task<IActionResult> GetProductReviews(Guid productId)
        {
            try
            {
                _logger.LogInformation("Fetching reviews for product: {ProductId}", productId);

                var reviews = await _reviewService.GetReviewsByProductIdAsync(productId);
                return Ok(new { success = true, data = reviews, count = reviews.Count() });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching product reviews");
                return await LogErrorAndReturn(ex, "Error fetching reviews");
            }
        }

        /// <summary>
        /// Get current user's reviews
        /// </summary>
        [HttpGet("my-reviews")]
        [RoleAuthorization("Customer")]
        public async Task<IActionResult> GetMyReviews()
        {
            try
            {
                var userId = (Guid)HttpContext.Items["UserId"]!;
                _logger.LogInformation("Fetching reviews for user: {UserId}", userId);

                var reviews = await _reviewService.GetReviewsByUserIdAsync(userId);
                return Ok(new { success = true, data = reviews, count = reviews.Count() });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching user reviews");
                return await LogErrorAndReturn(ex, "Error fetching reviews");
            }
        }

        /// <summary>
        /// Create a review (Customer only)
        /// </summary>
        [HttpPost]
        [RoleAuthorization("Customer")]
        public async Task<IActionResult> CreateReview([FromBody] ReviewCreateDto reviewDto)
        {
            try
            {
                var userId = (Guid)HttpContext.Items["UserId"]!;
                _logger.LogInformation("Creating review for product {ProductId} by user {UserId}", reviewDto.ProductId, userId);

                var reviewId = await _reviewService.CreateReviewAsync(userId, reviewDto);

                // Send notification to user
                await _notificationService.CreateNotificationAsync(new NotificationCreateDto
                {
                    UserId = userId,
                    Title = "Review Submitted",
                    Message = "Your review has been submitted and is pending approval.",
                    Type = "Info",
                    RelatedEntityType = "Review",
                    RelatedEntityId = reviewId
                });

                return Ok(new { success = true, message = "Review submitted for approval", data = new { id = reviewId } });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating review");
                return await LogErrorAndReturn(ex, "Error creating review");
            }
        }

        /// <summary>
        /// Get all reviews (Admin only)
        /// </summary>
        [HttpGet]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> GetAllReviews()
        {
            try
            {
                _logger.LogInformation("Fetching all reviews");

                var reviews = await _reviewService.GetAllReviewsAsync();
                var reviewsList = reviews.ToList();
                return Ok(new { success = true, data = new { reviews = reviewsList, totalCount = reviewsList.Count } });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching all reviews");
                return await LogErrorAndReturn(ex, "Error fetching reviews");
            }
        }

        /// <summary>
        /// Get pending reviews (Admin only)
        /// </summary>
        [HttpGet("pending")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> GetPendingReviews()
        {
            try
            {
                _logger.LogInformation("Fetching pending reviews");

                var reviews = await _reviewService.GetPendingReviewsAsync();
                var reviewsList = reviews.ToList();
                return Ok(new { success = true, data = new { reviews = reviewsList, totalCount = reviewsList.Count } });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching pending reviews");
                return await LogErrorAndReturn(ex, "Error fetching reviews");
            }
        }

        /// <summary>
        /// Approve or reject a review (Admin only)
        /// </summary>
        [HttpPut("{id}/approve")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> ApproveReview(Guid id, [FromBody] ReviewApprovalDto approvalDto)
        {
            try
            {
                _logger.LogInformation("Approving review {ReviewId}", id);

                var success = await _reviewService.ApproveReviewAsync(id, approvalDto);
                if (!success)
                    return NotFound(new { success = false, message = "Review not found" });

                // TODO: Send notification to user about review status

                return Ok(new { success = true, message = "Review approval status updated" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error approving review");
                return await LogErrorAndReturn(ex, "Error updating review");
            }
        }

        /// <summary>
        /// Delete a review (Admin only)
        /// </summary>
        [HttpDelete("{id}")]
        [RoleAuthorization("Admin")]
        public async Task<IActionResult> DeleteReview(Guid id)
        {
            try
            {
                _logger.LogInformation("Deleting review {ReviewId}", id);

                var success = await _reviewService.DeleteReviewAsync(id);
                if (!success)
                    return NotFound(new { success = false, message = "Review not found" });

                return Ok(new { success = true, message = "Review deleted successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting review");
                return await LogErrorAndReturn(ex, "Error deleting review");
            }
        }
    }
}
