using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface IStockNotification
    {
        // Customer
        /// <summary>
        /// Register an email for restock notification on a product. Idempotent:
        /// re-registering the same email for the same product while a request
        /// is still pending is a no-op.
        /// Returns false only when the product doesn't exist or is currently in stock.
        /// </summary>
        Task<StockNotificationRegisterResult> RegisterAsync(Guid productId, string email, Guid? userId);

        // Admin
        Task<List<StockNotificationGroupDto>> GetPendingGroupedAsync();
        Task<StockNotificationSendResultDto> SendNotificationsForProductAsync(Guid productId, string brandName);
    }

    public enum StockNotificationRegisterStatus
    {
        Registered,
        AlreadyRegistered,
        ProductInStock,
        ProductNotFound
    }

    public class StockNotificationRegisterResult
    {
        public StockNotificationRegisterStatus Status { get; set; }
        public string Message => Status switch
        {
            StockNotificationRegisterStatus.Registered =>
                "We'll email you when this product is back in stock.",
            StockNotificationRegisterStatus.AlreadyRegistered =>
                "You're already on the notification list for this product.",
            StockNotificationRegisterStatus.ProductInStock =>
                "This product is already in stock.",
            StockNotificationRegisterStatus.ProductNotFound =>
                "Product not found.",
            _ => string.Empty
        };
    }
}
