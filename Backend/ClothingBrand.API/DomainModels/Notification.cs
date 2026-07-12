namespace ClothingBrand.API.DomainModels
{
    public class Notification
    {
        public Guid Id { get; set; }
        public Guid UserId { get; set; }
        public string Title { get; set; } = string.Empty;
        public string Message { get; set; } = string.Empty;
        public string Type { get; set; } = "Info"; // Info, Success, Warning, Error, OrderUpdate
        public bool IsRead { get; set; }
        public string? RelatedEntityType { get; set; } // Order, Product, Review
        public Guid? RelatedEntityId { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
