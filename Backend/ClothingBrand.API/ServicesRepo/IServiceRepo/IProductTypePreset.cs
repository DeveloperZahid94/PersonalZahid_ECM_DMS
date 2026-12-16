using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface IProductTypePreset
    {
        Task<IEnumerable<ProductTypePresetDto>> GetAllAsync(bool includeInactive = false);
        Task<Guid> CreateAsync(ProductTypePresetSaveDto dto);
        Task<bool> UpdateAsync(Guid id, ProductTypePresetSaveDto dto);
        Task<bool> DeleteAsync(Guid id);
    }
}
