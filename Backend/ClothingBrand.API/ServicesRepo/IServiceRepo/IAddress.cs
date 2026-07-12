using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface IAddress
    {
        Task<IEnumerable<AddressDto>> GetAddressesByUserIdAsync(Guid userId);
        Task<AddressDto?> GetAddressByIdAsync(Guid id);
        Task<AddressDto?> GetDefaultAddressAsync(Guid userId, string addressType);
        Task<Guid> CreateAddressAsync(Guid userId, AddressSaveDto addressDto);
        Task<bool> UpdateAddressAsync(Guid id, AddressSaveDto addressDto);
        Task<bool> DeleteAddressAsync(Guid id);
        Task<bool> SetDefaultAddressAsync(Guid id);
    }
}
