using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface ICart
    {
        Task<CartDto?> GetCartByUserIdAsync(Guid userId);
        Task<bool> AddToCartAsync(Guid userId, AddToCartDto cartItemDto);
        Task<bool> UpdateCartItemAsync(Guid cartItemId, UpdateCartItemDto updateDto);
        Task<bool> RemoveFromCartAsync(Guid cartItemId);
        Task<bool> ClearCartAsync(Guid userId);
    }
}
