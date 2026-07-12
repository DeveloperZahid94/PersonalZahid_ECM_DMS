namespace ClothingBrand.API.DTO
{
    /// <summary>
    /// Conversation as seen by the admin inbox: includes the customer / guest identity,
    /// last-message preview, unread counts.
    /// </summary>
    public class ChatConversationDto
    {
        public Guid Id { get; set; }

        // Either userId is set (authenticated customer) or guestToken is set (anonymous).
        public Guid? UserId { get; set; }
        public string? GuestToken { get; set; }

        // Display name + email pulled from the user record (if authenticated) or from
        // the guest's optional self-provided form fields.
        public string? DisplayName { get; set; }
        public string? DisplayEmail { get; set; }
        public bool IsGuest { get; set; }

        public DateTime? LastMessageAt { get; set; }
        public string? LastMessagePreview { get; set; }
        public int UnreadByCustomer { get; set; }
        public int UnreadByAdmin { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    /// <summary>
    /// A single chat message. Used for history fetch + realtime broadcast.
    /// </summary>
    public class ChatMessageDto
    {
        public Guid Id { get; set; }
        public Guid ConversationId { get; set; }
        public string SenderRole { get; set; } = string.Empty;  // 'customer' | 'admin'
        public Guid? SenderId { get; set; }
        public string? SenderName { get; set; }
        public string Content { get; set; } = string.Empty;
        public bool IsRead { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    /// <summary>
    /// Body of POST /api/chat/conversations/{id}/messages.
    /// </summary>
    public class SendChatMessageDto
    {
        public string Content { get; set; } = string.Empty;
    }

    /// <summary>
    /// Body of POST /api/chat/conversations (customer-side).
    /// Provides either an authenticated user id or a guest token; optional contact info
    /// is captured for guests so the admin inbox can address them by name.
    /// </summary>
    public class StartChatConversationDto
    {
        public Guid? UserId { get; set; }
        public string? GuestToken { get; set; }
        public string? GuestName { get; set; }
        public string? GuestEmail { get; set; }
    }

    /// <summary>
    /// Returned by start/get conversation endpoints — the conversation plus its history.
    /// </summary>
    public class ChatConversationWithMessagesDto
    {
        public ChatConversationDto Conversation { get; set; } = new();
        public List<ChatMessageDto> Messages { get; set; } = new();
    }
}
