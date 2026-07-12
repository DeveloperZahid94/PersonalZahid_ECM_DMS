using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class NotificationRepo : INotification
    {
        private readonly DapperContext _context;

        public NotificationRepo(DapperContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<NotificationDto>> GetUserNotificationsAsync(Guid userId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    Id, UserId, Title, Message, Type, IsRead,
                    RelatedEntityType, RelatedEntityId, CreatedAt
                FROM Notifications
                WHERE UserId = @UserId
                ORDER BY CreatedAt DESC
                LIMIT 50";

            var notifications = await connection.QueryAsync<NotificationDto>(sql, new { UserId = userId });

            foreach (var notification in notifications)
            {
                notification.TimeAgo = GetTimeAgo(notification.CreatedAt);
            }

            return notifications;
        }

        public async Task<IEnumerable<NotificationDto>> GetUnreadNotificationsAsync(Guid userId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    Id, UserId, Title, Message, Type, IsRead,
                    RelatedEntityType, RelatedEntityId, CreatedAt
                FROM Notifications
                WHERE UserId = @UserId AND IsRead = false
                ORDER BY CreatedAt DESC";

            var notifications = await connection.QueryAsync<NotificationDto>(sql, new { UserId = userId });

            foreach (var notification in notifications)
            {
                notification.TimeAgo = GetTimeAgo(notification.CreatedAt);
            }

            return notifications;
        }

        public async Task<int> GetUnreadCountAsync(Guid userId)
        {
            using var connection = _context.CreateConnection();

            var sql = "SELECT COUNT(*) FROM Notifications WHERE UserId = @UserId AND IsRead = false";
            return await connection.QueryFirstOrDefaultAsync<int>(sql, new { UserId = userId });
        }

        public async Task<Guid> CreateNotificationAsync(NotificationCreateDto notificationDto)
        {
            using var connection = _context.CreateConnection();

            var notificationId = Guid.NewGuid();

            var sql = @"
                INSERT INTO Notifications
                (Id, UserId, Title, Message, Type, IsRead, RelatedEntityType, RelatedEntityId, CreatedAt)
                VALUES
                (@Id, @UserId, @Title, @Message, @Type, @IsRead, @RelatedEntityType, @RelatedEntityId, @CreatedAt)";

            await connection.ExecuteAsync(sql, new
            {
                Id = notificationId,
                notificationDto.UserId,
                notificationDto.Title,
                notificationDto.Message,
                notificationDto.Type,
                IsRead = false,
                notificationDto.RelatedEntityType,
                notificationDto.RelatedEntityId,
                CreatedAt = DateTime.UtcNow
            });

            return notificationId;
        }

        public async Task<bool> MarkAsReadAsync(Guid notificationId)
        {
            using var connection = _context.CreateConnection();

            var sql = "UPDATE Notifications SET IsRead = true WHERE Id = @Id";
            var rowsAffected = await connection.ExecuteAsync(sql, new { Id = notificationId });

            return rowsAffected > 0;
        }

        public async Task<bool> MarkAllAsReadAsync(Guid userId)
        {
            using var connection = _context.CreateConnection();

            var sql = "UPDATE Notifications SET IsRead = true WHERE UserId = @UserId AND IsRead = false";
            await connection.ExecuteAsync(sql, new { UserId = userId });

            return true;
        }

        public async Task<bool> DeleteNotificationAsync(Guid notificationId)
        {
            using var connection = _context.CreateConnection();

            var sql = "DELETE FROM Notifications WHERE Id = @Id";
            var rowsAffected = await connection.ExecuteAsync(sql, new { Id = notificationId });

            return rowsAffected > 0;
        }

        private string GetTimeAgo(DateTime dateTime)
        {
            var timeSpan = DateTime.UtcNow - dateTime;

            if (timeSpan.TotalSeconds < 60)
                return "just now";
            if (timeSpan.TotalMinutes < 60)
                return $"{(int)timeSpan.TotalMinutes}m ago";
            if (timeSpan.TotalHours < 24)
                return $"{(int)timeSpan.TotalHours}h ago";
            if (timeSpan.TotalDays < 7)
                return $"{(int)timeSpan.TotalDays}d ago";
            if (timeSpan.TotalDays < 30)
                return $"{(int)(timeSpan.TotalDays / 7)}w ago";
            if (timeSpan.TotalDays < 365)
                return $"{(int)(timeSpan.TotalDays / 30)}mo ago";

            return $"{(int)(timeSpan.TotalDays / 365)}y ago";
        }
    }
}
