namespace ClothingBrand.API.DomainModels
{
    public class ProductColor
    {
        public Guid Id { get; set; }
        public Guid ProductId { get; set; }
        public string Name { get; set; } = string.Empty;
        public string ColorCode { get; set; } = string.Empty; // Hex color code like #FFFFFF
        public int DisplayOrder { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
