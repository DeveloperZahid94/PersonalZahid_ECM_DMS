using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface IProduct
    {
        Task<IEnumerable<ProductDto>> GetAllProductsAsync();
        Task<ProductDto?> GetProductByIdAsync(Guid id);
        Task<ProductDto?> GetProductBySlugAsync(string slug);
        Task<IEnumerable<ProductDto>> GetProductsByCategoryAsync(Guid categoryId);
        Task<IEnumerable<ProductDto>> GetFeaturedProductsAsync();
        Task<IEnumerable<ProductDto>> GetLowStockProductsAsync();
        Task<Guid> CreateProductAsync(ProductSaveDto product);
        Task<bool> UpdateProductAsync(Guid id, ProductSaveDto product);
        Task<DeleteResultDto> DeleteProductAsync(Guid id);
    }
}
