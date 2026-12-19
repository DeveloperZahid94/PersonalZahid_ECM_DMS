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

        // Counter sales: billing a customer who came to the store. Problems the admin must fix are thrown as CounterSaleProblem.
        Task<CounterSaleStatusDto> GetCounterSaleStatusAsync(Guid userId);
        Task<List<CounterProductDto>> GetCounterProductsAsync();
        Task<CounterQuoteDto> QuoteCounterSaleAsync(CounterSaleDto sale);
        Task<CounterSaleResultDto> CreateCounterSaleAsync(CounterSaleDto sale, Guid userId);
        // Everything a printed bill needs, for any order.
        Task<OrderBillDto?> GetBillAsync(Guid orderId);
        /// <summary>Keeps the email a bill was sent to on a guest order that had none, so it is filled in next time.</summary>
        Task RememberGuestEmailAsync(Guid orderId, string email);
    }

    /// <summary>A counter sale that cannot be saved as it is, and why.</summary>
    public class CounterSaleProblem : Exception
    {
        public CounterSaleProblem(string message) : base(message) { }
    }
}
