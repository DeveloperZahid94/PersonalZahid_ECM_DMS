namespace ClothingBrand.API.DomainModels
{
    public class StockNotification
    {
        public Guid Id { get; set; }
        public Guid ProductId { get; set; }
        public string Email { get; set; } = string.Empty;
        public Guid? UserId { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? NotifiedAt { get; set; }
    }
}
