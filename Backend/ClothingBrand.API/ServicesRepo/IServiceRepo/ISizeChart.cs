using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface ISizeChart
    {
        Task<List<SizeChartSummaryDto>> ListSummariesAsync(bool includeInactive = false);
        Task<SizeChartDto?> GetByIdAsync(Guid id);
        Task<SizeChartDto?> GetForProductAsync(Guid productId);
        Task<Guid> CreateAsync(SizeChartSaveDto dto);
        Task<bool> UpdateAsync(Guid id, SizeChartSaveDto dto);
        Task<bool> DeleteAsync(Guid id);
    }
}
