using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface IMenuAccess
    {
        Task<IEnumerable<MenuDefinitionDto>> GetAllMenuDefinitionsAsync();
        Task<IEnumerable<MenuAccessItemDto>> GetUserMenuAccessAsync(Guid userId);
        Task<IEnumerable<UserMenuAccessDto>> GetAllUsersMenuAccessAsync();
        Task<bool> UpdateUserMenuAccessAsync(Guid userId, List<MenuAccessUpdateItem> menuAccess);
        Task<bool> InitializeUserMenuAccessAsync(Guid userId);
    }
}
