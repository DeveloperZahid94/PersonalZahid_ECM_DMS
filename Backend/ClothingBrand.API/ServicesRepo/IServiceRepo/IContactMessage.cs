using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface IContactMessage
    {
        // Customer
        Task<ContactMessageDto> SubmitAsync(ContactMessageSubmitDto dto, string? ipAddress, string? userAgent);

        // Admin
        Task<ContactMessageListDto> ListAsync(int page, int pageSize, bool unreadOnly, string? search = null);
        Task<ContactMessageDto?> GetByIdAsync(Guid id);
        Task<bool> SetReadAsync(Guid id, bool isRead);
        Task<bool> DeleteAsync(Guid id);

        /// <summary>
        /// Sends an admin reply via the configured email service and persists the
        /// most recent reply on the conversation row. Returns the updated message,
        /// or null if the original message no longer exists.
        /// </summary>
        Task<SendReplyResult> SendReplyAsync(Guid id, string replyText, string brandName);
    }

    public class SendReplyResult
    {
        public bool Success { get; set; }
        public string? ErrorMessage { get; set; }
        public ContactMessageDto? Message { get; set; }
    }
}
