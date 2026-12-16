namespace ClothingBrand.API.DTO
{
    public class ProductSizeDto
    {
        public Guid Id { get; set; }
        public Guid ProductId { get; set; }
        public string Name { get; set; } = string.Empty;
        public int DisplayOrder { get; set; }
        // Per-size stock quantity (e.g. 2 Small, 4 Large).
        public int Stock { get; set; }
        // Per-pack price (e.g. 250g = 225.00). Derived from price-per-kg on the admin side.
        public decimal Price { get; set; }
    }

    public class ProductSizeSaveDto
    {
        public string Name { get; set; } = string.Empty;
        public int DisplayOrder { get; set; }
        public int Stock { get; set; }
        // Per-pack price sent by the admin form (perKg x pack weight).
        public decimal Price { get; set; }
    }
}
// NOTE: Product AttributeValues live on ProductDto/ProductSaveDto (see ProductDto.cs).
