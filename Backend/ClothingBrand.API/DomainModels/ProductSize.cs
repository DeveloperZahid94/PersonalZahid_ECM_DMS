namespace ClothingBrand.API.DomainModels
{
    public class ProductSize
    {
        public Guid Id { get; set; }
        public Guid ProductId { get; set; }
        public string Name { get; set; } = string.Empty; // dry-fruit pack, e.g. "250g", "500g", "1kg"
        public int DisplayOrder { get; set; }
        // Per-pack price (derived on the admin side from price-per-kg x pack weight).
        public decimal Price { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
