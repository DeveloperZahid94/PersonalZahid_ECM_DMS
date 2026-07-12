using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface ICategory
    {
        Task<IEnumerable<CategoryDto>> GetAllCategoriesAsync();
        Task<CategoryDto?> GetCategoryByIdAsync(Guid id);
        Task<CategoryDto?> GetCategoryBySlugAsync(string slug);
        Task<Guid> CreateCategoryAsync(CategorySaveDto category);
        Task<bool> UpdateCategoryAsync(Guid id, CategorySaveDto category);
        Task<DeleteResultDto> DeleteCategoryAsync(Guid id);
    }
}
