namespace ClothingBrand.API.DomainModels
{
    public class ContactMessage
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string? Phone { get; set; }
        public string Subject { get; set; } = string.Empty;
        public string Message { get; set; } = string.Empty;
        public bool IsRead { get; set; }
        public string? IpAddress { get; set; }
        public string? UserAgent { get; set; }
        public DateTime CreatedAt { get; set; }

        // Latest reply sent via the in-app composer (null until an admin replies).
        public string? ReplyText { get; set; }
        public DateTime? RepliedAt { get; set; }
    }
}
