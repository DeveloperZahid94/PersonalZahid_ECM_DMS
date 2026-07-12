using System.ComponentModel.DataAnnotations;

namespace ClothingBrand.API.DTO
{
    /// <summary>
    /// Single contact message as returned to the admin inbox.
    /// </summary>
    public class ContactMessageDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string? Phone { get; set; }
        public string Subject { get; set; } = string.Empty;
        public string Message { get; set; } = string.Empty;
        public bool IsRead { get; set; }
        public DateTime CreatedAt { get; set; }
        public string? ReplyText { get; set; }
        public DateTime? RepliedAt { get; set; }
    }

    /// <summary>
    /// Body of POST /api/contact/messages/{id}/reply — admin's reply text.
    /// </summary>
    public class ContactMessageReplyDto
    {
        [System.ComponentModel.DataAnnotations.Required]
        [System.ComponentModel.DataAnnotations.StringLength(5000, MinimumLength = 1)]
        public string Message { get; set; } = string.Empty;
    }

    /// <summary>
    /// Body of POST /api/contact (anonymous customer submission).
    /// </summary>
    public class ContactMessageSubmitDto
    {
        [Required, StringLength(200, MinimumLength = 2)]
        public string Name { get; set; } = string.Empty;

        [Required, EmailAddress, StringLength(255)]
        public string Email { get; set; } = string.Empty;

        [StringLength(50)]
        public string? Phone { get; set; }

        [Required, StringLength(120, MinimumLength = 2)]
        public string Subject { get; set; } = string.Empty;

        [Required, StringLength(5000, MinimumLength = 10)]
        public string Message { get; set; } = string.Empty;
    }

    /// <summary>
    /// Paginated list shape for the admin inbox.
    /// </summary>
    public class ContactMessageListDto
    {
        public List<ContactMessageDto> Items { get; set; } = new();
        public int TotalCount { get; set; }
        public int UnreadCount { get; set; }
        public int Page { get; set; }
        public int PageSize { get; set; }
    }
}
