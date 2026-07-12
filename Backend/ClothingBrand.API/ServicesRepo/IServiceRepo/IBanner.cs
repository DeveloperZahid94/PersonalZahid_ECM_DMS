using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface IBanner
    {
        // Banner CRUD
        Task<IEnumerable<BannerDto>> GetAllBannersAsync();
        Task<IEnumerable<BannerDto>> GetActiveBannersAsync();
        Task<BannerDto?> GetBannerByIdAsync(Guid id);
        Task<Guid> CreateBannerAsync(BannerSaveDto banner);
        Task<bool> UpdateBannerAsync(Guid id, BannerSaveDto banner);
        Task<bool> DeleteBannerAsync(Guid id);
        Task<bool> UpdateBannerOrderAsync(Guid id, int newOrder);

        // Banner Settings
        Task<BannerSettingsDto> GetBannerSettingsAsync();
        Task<bool> UpdateBannerSettingsAsync(BannerSettingsSaveDto settings);

        // Combined endpoint for homepage
        Task<BannerPageDto> GetBannerPageDataAsync();
    }
}
