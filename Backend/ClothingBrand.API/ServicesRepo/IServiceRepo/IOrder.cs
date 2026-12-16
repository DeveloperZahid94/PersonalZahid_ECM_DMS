using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface IOrder
    {
        Task<IEnumerable<OrderDto>> GetAllOrdersAsync();
        Task<OrderDto?> GetOrderByIdAsync(Guid id);
        Task<OrderDto?> GetOrderByOrderNumberAsync(string orderNumber);
        Task<IEnumerable<OrderDto>> GetOrdersByUserIdAsync(Guid userId);
        Task<IEnumerable<OrderDto>> GetOrdersByStatusAsync(string status);
        Task<Guid> CreateOrderAsync(OrderCreateDto order);
        Task<CheckoutResponse> ProcessCheckoutAsync(CheckoutDto checkout);
        Task<CheckoutResponse> ProcessGuestCheckoutAsync(GuestCheckoutDto guestCheckout);
        Task<OrderDto?> GetGuestOrderAsync(string? email, string? orderNumber);
        Task<bool> UpdateOrderStatusAsync(Guid id, OrderUpdateStatusDto statusDto);
        Task<bool> UpdatePaymentStatusAsync(Guid orderId, string paymentStatus, string? paymentId);
        // Marks payment as received (Paid) for a Delivered order, e.g. COD collected on delivery.
        Task<(bool Ok, string? Error)> MarkPaymentReceivedAsync(Guid orderId);
        Task<bool> CancelOrderAsync(Guid id);
        // Permanently delete one or more orders (and their dependent rows).
        Task<int> DeleteOrdersAsync(IEnumerable<Guid> ids);
        Task<DashboardStatsDto> GetDashboardStatsAsync();
    }
}
