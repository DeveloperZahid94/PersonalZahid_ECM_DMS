using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface IBrandSettings
    {
        // Public endpoints (no auth required)
        Task<BrandThemeDto?> GetActiveThemeAsync();
        Task<StoreInfoDto?> GetStoreInfoAsync();

        // Admin endpoints (regular admin access)
        Task<AdminSettingsDto?> GetAdminSettingsAsync();
        Task<bool> UpdateAdminSettingsAsync(AdminSettingsSaveDto settings);

        // SuperAdmin endpoints
        Task<BrandSettingsDto?> GetBrandSettingsAsync();
        Task<bool> UpdateBrandSettingsAsync(BrandSettingsSaveDto settings);
        // Lightweight save for just the high-level checkout payment toggles —
        // used by the Payment Gateways page so the SuperAdmin doesn't have to
        // round-trip the entire BrandSettings row to flip two flags.
        Task<bool> UpdateCheckoutPaymentFlagsAsync(bool allowCod, bool allowOnlinePayment, bool enablePromoCodes);

        // SuperAdmin authentication (separate from user auth)
        Task<SuperAdminLoginResponseDto> AuthenticateSuperAdminAsync(string password);
        Task<bool> ChangeSuperAdminPasswordAsync(string currentPassword, string newPassword);
        Task<bool> ValidateSuperAdminTokenAsync(string token);
    }
}
