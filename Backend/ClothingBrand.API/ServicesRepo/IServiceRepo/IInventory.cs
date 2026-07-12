using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface IInventory
    {
        Task<IEnumerable<InventoryReportDto>> GetInventoryReportAsync();
        Task<IEnumerable<InventoryReportDto>> GetLowStockReportAsync();
        Task<bool> UpdateStockAsync(Guid productId, int quantity);
        Task<bool> AdjustStockAsync(Guid productId, int adjustment);
        Task<int> GetAvailableStockAsync(Guid productId);
    }
}
