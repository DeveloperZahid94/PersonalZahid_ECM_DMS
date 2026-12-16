namespace ClothingBrand.API.DTO
{
    public class CategoryDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Slug { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? ImageUrl { get; set; }
        public Guid? ParentCategoryId { get; set; }
        // Legacy coarse hint; superseded by the config below.
        public string VariantType { get; set; } = "simple";
        // Data-driven config (raw JSON strings; the frontend parses them).
        public string PricingMode { get; set; } = "fixed";
        public string? UnitLabel { get; set; }
        public string OptionTypes { get; set; } = "[]";
        public string Attributes { get; set; } = "[]";
        public int DisplayOrder { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    public class CategorySaveDto
    {
        public string Name { get; set; } = string.Empty;
        public string Slug { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? ImageUrl { get; set; }
        public Guid? ParentCategoryId { get; set; }
        public string VariantType { get; set; } = "simple";
        public string PricingMode { get; set; } = "fixed";
        public string? UnitLabel { get; set; }
        // Raw JSON strings from the admin builder; default to empty arrays.
        public string OptionTypes { get; set; } = "[]";
        public string Attributes { get; set; } = "[]";
        public int DisplayOrder { get; set; }
        public bool IsActive { get; set; } = true;
    }
}
