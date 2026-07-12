using System.ComponentModel.DataAnnotations;

namespace ClothingBrand.API.DTO
{
    /// <summary>
    /// Body of POST /api/stock-notifications — customer registers to be emailed
    /// when an out-of-stock product is restocked.
    /// </summary>
    public class StockNotificationCreateDto
    {
        [Required]
        public Guid ProductId { get; set; }

        [Required, EmailAddress, StringLength(255)]
        public string Email { get; set; } = string.Empty;
    }

    /// <summary>
    /// Per-product roll-up shown on the admin /stock-notifications page.
    /// One row per product that still has pending notification requests.
    /// </summary>
    public class StockNotificationGroupDto
    {
        public Guid ProductId { get; set; }
        public string ProductName { get; set; } = string.Empty;
        public string ProductSlug { get; set; } = string.Empty;
        public string? ProductImage { get; set; }
        public int StockQuantity { get; set; }
        public int PendingCount { get; set; }
        public DateTime OldestRequestAt { get; set; }
        public DateTime NewestRequestAt { get; set; }
    }

    /// <summary>
    /// Result of the admin "Send Notifications" action — how many emails went
    /// out and how many failed (e.g. email service rejected).
    /// </summary>
    public class StockNotificationSendResultDto
    {
        public int SentCount { get; set; }
        public int FailedCount { get; set; }
        public bool ProductStillOutOfStock { get; set; }
    }
}
