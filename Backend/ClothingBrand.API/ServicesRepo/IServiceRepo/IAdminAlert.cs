using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface IAdminAlert
    {
        Task<IEnumerable<AdminAlertDto>> GetAllAsync(bool activeOnly = true);
        Task<Guid> CreateAsync(AdminAlertSaveDto dto);
        Task<bool> UpdateAsync(Guid id, AdminAlertSaveDto dto);
        Task<bool> DeleteAsync(Guid id);
    }
}
