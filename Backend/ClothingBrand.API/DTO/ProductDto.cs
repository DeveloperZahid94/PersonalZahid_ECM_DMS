namespace ClothingBrand.API.DTO
{
    public class ProductDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Slug { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? ShortDescription { get; set; }
        public string SKU { get; set; } = string.Empty;
        public decimal Price { get; set; }
        public decimal? CompareAtPrice { get; set; }
        public Guid CategoryId { get; set; }
        public string? CategoryName { get; set; }
        // Category config surfaced on the product so the storefront needs no extra call.
        public string? CategoryPricingMode { get; set; }
        public string? CategoryUnitLabel { get; set; }
        public string? CategoryAttributes { get; set; }
        public bool IsActive { get; set; }
        public bool IsFeatured { get; set; }
        public int Stock { get; set; }
        public int LowStockThreshold { get; set; }
        public Guid? TaxClassId { get; set; }
        public string? TaxClassName { get; set; }
        public decimal? TaxRatePercent { get; set; }
        public string? HsnCode { get; set; }
        public bool IsTaxable { get; set; } = true;
        public Guid? SizeChartId { get; set; }
        public string? SizeChartName { get; set; }
        // Product's attribute values as JSON, keyed by attribute name (raw JSON string).
        public string AttributeValues { get; set; } = "{}";
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
        public List<ProductImageDto> Images { get; set; } = new List<ProductImageDto>();
        public List<ProductColorDto> Colors { get; set; } = new List<ProductColorDto>();
        public List<ProductSizeDto> Sizes { get; set; } = new List<ProductSizeDto>();
    }

    public class ProductSaveDto
    {
        public string Name { get; set; } = string.Empty;
        public string Slug { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? ShortDescription { get; set; }
        public string SKU { get; set; } = string.Empty;
        public decimal Price { get; set; }
        public decimal? CompareAtPrice { get; set; }
        public Guid CategoryId { get; set; }
        public bool IsActive { get; set; } = true;
        public bool IsFeatured { get; set; } = false;
        public int Stock { get; set; } = 0;
        public int LowStockThreshold { get; set; } = 5;
        public Guid? TaxClassId { get; set; }
        public string? HsnCode { get; set; }
        public bool IsTaxable { get; set; } = true;
        public Guid? SizeChartId { get; set; }
        // Attribute values keyed by attribute name (raw JSON string from the admin form).
        public string AttributeValues { get; set; } = "{}";
        public List<ProductImageSaveDto>? Images { get; set; }
        public List<ProductColorSaveDto>? Colors { get; set; }
        public List<ProductSizeSaveDto>? Sizes { get; set; }
    }
}
