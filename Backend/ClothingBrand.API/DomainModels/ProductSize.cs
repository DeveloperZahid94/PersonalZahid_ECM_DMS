namespace ClothingBrand.API.DomainModels
{
    public class ProductSize
    {
        public Guid Id { get; set; }
        public Guid ProductId { get; set; }
        public string Name { get; set; } = string.Empty; // e.g., "S", "M", "L", "XL"
        public int DisplayOrder { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
