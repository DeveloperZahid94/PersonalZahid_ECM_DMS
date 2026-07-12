using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface IReports
    {
        Task<IEnumerable<SalesReportDto>> GetDailySalesReportAsync(DateTime startDate, DateTime endDate);
        Task<IEnumerable<ProductSalesReportDto>> GetProductSalesReportAsync(DateTime? startDate, DateTime? endDate);
        Task<IEnumerable<CategorySalesReportDto>> GetCategorySalesReportAsync(DateTime? startDate, DateTime? endDate);
        Task<IEnumerable<CustomerReportDto>> GetCustomerReportAsync();
        Task<IEnumerable<TopCustomersReportDto>> GetTopCustomersReportAsync(int topCount);
        Task<IEnumerable<OrderStatusReportDto>> GetOrderStatusReportAsync();
        Task<IEnumerable<MonthlyRevenueReportDto>> GetMonthlyRevenueReportAsync(int year);
        Task<IEnumerable<StockLevelReportDto>> GetStockLevelReportAsync();
        Task<IEnumerable<RevenueByPaymentMethodDto>> GetRevenueByPaymentMethodAsync(DateTime? startDate, DateTime? endDate);
    }
}
