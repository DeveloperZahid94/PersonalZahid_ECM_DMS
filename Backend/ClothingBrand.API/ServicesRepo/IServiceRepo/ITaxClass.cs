using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface ITaxClass
    {
        Task<IEnumerable<TaxClassDto>> GetAllAsync(bool includeInactive = false);
        Task<TaxClassDto?> GetByIdAsync(Guid id);
        Task<Guid> CreateAsync(TaxClassSaveDto dto);
        Task<bool> UpdateAsync(Guid id, TaxClassSaveDto dto);
        Task<DeleteResultDto> DeleteAsync(Guid id);
        Task<bool> ToggleActiveAsync(Guid id);
    }
}
