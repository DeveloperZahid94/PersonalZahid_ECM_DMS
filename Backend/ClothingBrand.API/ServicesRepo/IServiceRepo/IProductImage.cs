using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface IProductImage
    {
        Task<IEnumerable<ProductImageDto>> GetImagesByProductIdAsync(Guid productId);
        Task<Guid> AddProductImageAsync(Guid productId, ProductImageSaveDto imageDto);
        Task<bool> UpdateProductImageAsync(Guid id, ProductImageSaveDto imageDto);
        Task<bool> DeleteProductImageAsync(Guid id);
        Task<bool> SetPrimaryImageAsync(Guid id);
    }
}
