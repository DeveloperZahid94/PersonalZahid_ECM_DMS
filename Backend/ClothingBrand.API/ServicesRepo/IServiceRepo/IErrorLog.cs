using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface IErrorLog
    {
        Task LogErrorAsync(ErrorLogCreateDto errorLog);
        Task<List<ErrorLogDto>> GetErrorLogsAsync(ErrorLogFilterDto filter);
        Task<ErrorLogDto?> GetErrorLogByIdAsync(Guid id);
        Task<int> GetTotalCountAsync(ErrorLogFilterDto filter);
        Task<ErrorLogSummaryDto> GetErrorSummaryAsync();
        Task<bool> ResolveErrorAsync(Guid id, string resolvedBy, string? resolvedNote);
        Task<bool> DeleteErrorLogAsync(Guid id);
        Task<int> ClearOldLogsAsync(int daysToKeep);
    }
}
