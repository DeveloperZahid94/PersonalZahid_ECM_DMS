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
    }

    public class ProductSizeSaveDto
    {
        public string Name { get; set; } = string.Empty;
        public int DisplayOrder { get; set; }
        public int Stock { get; set; }
    }
}
