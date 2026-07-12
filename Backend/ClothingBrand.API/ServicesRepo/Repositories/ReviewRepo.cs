using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class ReviewRepo : IReview
    {
        private readonly DapperContext _context;

        public ReviewRepo(DapperContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<ReviewDto>> GetReviewsByProductIdAsync(Guid productId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    r.Id, r.ProductId, r.UserId, r.Rating, r.ReviewText,
                    r.IsVerifiedPurchase, r.IsApproved, r.AdminNotes, r.CreatedAt, r.UpdatedAt,
                    p.Name as ProductName,
                    u.FirstName || ' ' || u.LastName as UserName,
                    u.Email as UserEmail
                FROM Reviews r
                JOIN Users u ON r.UserId = u.Id
                JOIN Products p ON r.ProductId = p.Id
                WHERE r.ProductId = @ProductId AND r.IsApproved = true
                ORDER BY r.CreatedAt DESC";

            return await connection.QueryAsync<ReviewDto>(sql, new { ProductId = productId });
        }

        public async Task<IEnumerable<ReviewDto>> GetReviewsByUserIdAsync(Guid userId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    r.Id, r.ProductId, r.UserId, r.Rating, r.ReviewText,
                    r.IsVerifiedPurchase, r.IsApproved, r.AdminNotes, r.CreatedAt, r.UpdatedAt,
                    p.Name as ProductName,
                    u.FirstName || ' ' || u.LastName as UserName,
                    u.Email as UserEmail
                FROM Reviews r
                JOIN Users u ON r.UserId = u.Id
                JOIN Products p ON r.ProductId = p.Id
                WHERE r.UserId = @UserId
                ORDER BY r.CreatedAt DESC";

            return await connection.QueryAsync<ReviewDto>(sql, new { UserId = userId });
        }

        public async Task<IEnumerable<ReviewDto>> GetPendingReviewsAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    r.Id, r.ProductId, r.UserId, r.Rating, r.ReviewText,
                    r.IsVerifiedPurchase, r.IsApproved, r.AdminNotes, r.CreatedAt, r.UpdatedAt,
                    p.Name as ProductName,
                    u.FirstName || ' ' || u.LastName as UserName,
                    u.Email as UserEmail
                FROM Reviews r
                JOIN Users u ON r.UserId = u.Id
                JOIN Products p ON r.ProductId = p.Id
                WHERE r.IsApproved = false
                ORDER BY r.CreatedAt DESC";

            return await connection.QueryAsync<ReviewDto>(sql);
        }

        public async Task<IEnumerable<ReviewDto>> GetAllReviewsAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    r.Id, r.ProductId, r.UserId, r.Rating, r.ReviewText,
                    r.IsVerifiedPurchase, r.IsApproved, r.AdminNotes, r.CreatedAt, r.UpdatedAt,
                    p.Name as ProductName,
                    u.FirstName || ' ' || u.LastName as UserName,
                    u.Email as UserEmail
                FROM Reviews r
                JOIN Users u ON r.UserId = u.Id
                JOIN Products p ON r.ProductId = p.Id
                ORDER BY r.CreatedAt DESC";

            return await connection.QueryAsync<ReviewDto>(sql);
        }

        public async Task<Guid> CreateReviewAsync(Guid userId, ReviewCreateDto reviewDto)
        {
            using var connection = _context.CreateConnection();

            var purchaseSql = @"
                SELECT COUNT(*) FROM OrderItems oi
                JOIN Orders o ON oi.OrderId = o.Id
                WHERE o.CustomerId = @UserId AND oi.ProductId = @ProductId AND o.Status = 'Delivered'";

            var hasPurchased = await connection.QueryFirstOrDefaultAsync<int>(purchaseSql, new { UserId = userId, reviewDto.ProductId }) > 0;

            var reviewId = Guid.NewGuid();

            await connection.ExecuteAsync(@"
                INSERT INTO Reviews (Id, ProductId, UserId, Rating, ReviewText, IsVerifiedPurchase, IsApproved, CreatedAt, UpdatedAt)
                VALUES (@Id, @ProductId, @UserId, @Rating, @ReviewText, @IsVerifiedPurchase, @IsApproved, @CreatedAt, @UpdatedAt)",
                new
                {
                    Id = reviewId,
                    reviewDto.ProductId,
                    UserId = userId,
                    reviewDto.Rating,
                    reviewDto.ReviewText,
                    IsVerifiedPurchase = hasPurchased,
                    IsApproved = false,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                });

            return reviewId;
        }

        public async Task<bool> ApproveReviewAsync(Guid id, ReviewApprovalDto approvalDto)
        {
            using var connection = _context.CreateConnection();
            var rowsAffected = await connection.ExecuteAsync(
                "UPDATE Reviews SET IsApproved = @IsApproved, AdminNotes = @AdminNotes, UpdatedAt = @UpdatedAt WHERE Id = @Id",
                new { Id = id, approvalDto.IsApproved, approvalDto.AdminNotes, UpdatedAt = DateTime.UtcNow });
            return rowsAffected > 0;
        }

        public async Task<bool> DeleteReviewAsync(Guid id)
        {
            using var connection = _context.CreateConnection();
            var rowsAffected = await connection.ExecuteAsync("DELETE FROM Reviews WHERE Id = @Id", new { Id = id });
            return rowsAffected > 0;
        }
    }
}
