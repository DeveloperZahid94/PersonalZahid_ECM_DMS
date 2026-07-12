using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface IReturn
    {
        // Customer
        Task<ReturnEligibilityDto> GetEligibilityAsync(Guid orderId, Guid customerId);
        Task<(Guid? Id, string? Error)> CreateReturnAsync(Guid customerId, ReturnCreateDto dto);
        Task<IEnumerable<ReturnRequestDto>> GetReturnsByCustomerAsync(Guid customerId);

        // Guest (no login: verified by order number + email, gated by emailed OTP)
        Task<ReturnEligibilityDto> GetGuestEligibilityAsync(string orderNumber, string email);
        Task<(bool Ok, string? Error)> RequestGuestOtpAsync(string orderNumber, string email);
        Task<(Guid? Id, string? Error)> CreateGuestReturnAsync(GuestReturnCreateDto dto);

        // Shared / admin
        Task<ReturnRequestDto?> GetReturnByIdAsync(Guid id);
        Task<IEnumerable<ReturnRequestDto>> GetAllReturnsAsync();
        Task<IEnumerable<ReturnRequestDto>> GetReturnsByStatusAsync(string status);

        // Admin actions
        Task<bool> UpdateStatusAsync(Guid id, Guid adminId, ReturnStatusUpdateDto dto);
    }
}
