using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface IReview
    {
        Task<IEnumerable<ReviewDto>> GetReviewsByProductIdAsync(Guid productId);
        Task<IEnumerable<ReviewDto>> GetReviewsByUserIdAsync(Guid userId);
        Task<IEnumerable<ReviewDto>> GetPendingReviewsAsync();
        Task<IEnumerable<ReviewDto>> GetAllReviewsAsync();
        Task<Guid> CreateReviewAsync(Guid userId, ReviewCreateDto reviewDto);
        Task<bool> ApproveReviewAsync(Guid id, ReviewApprovalDto approvalDto);
        Task<bool> DeleteReviewAsync(Guid id);
    }
}
