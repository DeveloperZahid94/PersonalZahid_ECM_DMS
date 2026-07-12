using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    public interface IChat
    {
        // Admin
        Task<List<ChatConversationDto>> GetAllConversationsAsync(int page = 1, int pageSize = 50);
        Task<ChatConversationDto?> GetConversationByIdAsync(Guid conversationId);
        Task<int> GetTotalUnreadAdminCountAsync();

        // Customer / Guest
        Task<ChatConversationDto?> GetActiveConversationForUserAsync(Guid userId);
        Task<ChatConversationDto?> GetActiveConversationForGuestAsync(string guestToken);

        // Create / upsert active conversation for a user or guest. Idempotent.
        Task<ChatConversationDto> StartOrGetConversationAsync(StartChatConversationDto dto);

        // Messages
        Task<List<ChatMessageDto>> GetMessagesAsync(Guid conversationId, int limit = 200);
        Task<ChatMessageDto> AppendMessageAsync(Guid conversationId, string senderRole, Guid? senderId, string? senderName, string content);

        // Read receipts. Sets isread=true for messages NOT sent by the calling role, and
        // resets the corresponding unread counter on the conversation.
        Task MarkAsReadAsync(Guid conversationId, string readerRole);

        // Authorization helper — does this conversation belong to this caller?
        Task<bool> IsConversationOwnedByAsync(Guid conversationId, Guid? userId, string? guestToken);

        // Admin / cleanup
        Task<bool> DeleteConversationAsync(Guid conversationId);

        // Returns the IDs of conversations that were just purged. A retention of 0
        // disables purging (returns an empty list immediately).
        Task<List<Guid>> PurgeStaleConversationsAsync(int retentionHours);
    }
}
