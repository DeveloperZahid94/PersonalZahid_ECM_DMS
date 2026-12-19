using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    /// <summary>Cost prices, and the profit worked out from them.</summary>
    public interface IProfit
    {
        Task<List<ProductCostRowDto>> GetCostsAsync(Guid? productId);
        Task<int> SaveCostsAsync(List<ProductCostSaveDto> costs, Guid userId);
        Task SaveProductCostsAsync(Guid productId, ProductCostsDto costs, Guid userId);
        /// <summary>Gives sold lines that have no cost today's cost of their product or pack.</summary>
        Task<int> FillMissingCostsAsync();
        Task SetStockCategoriesAsync(List<StockCategoryDto> categories);

        Task<ProfitLossDto> GetProfitLossAsync(string? from, string? to, string? basis);
        Task<ProductProfitReportDto> GetProductProfitAsync(string? from, string? to);
        Task<OrderProfitPageDto> GetOrderProfitAsync(string? from, string? to, string? source, string? sort, int page, int pageSize);
        Task<OrderProfitDetailDto?> GetOrderProfitAsync(Guid orderId);
    }

    /// <summary>Something the person asked for that cannot be done, and why.</summary>
    public class ProfitProblem : Exception
    {
        public int Status { get; }
        public ProfitProblem(string message, int status = 400) : base(message) => Status = status;
    }
}
