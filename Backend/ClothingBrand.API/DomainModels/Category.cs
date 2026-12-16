namespace ClothingBrand.API.DomainModels
{
    public class Category
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Slug { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? ImageUrl { get; set; }
        public Guid? ParentCategoryId { get; set; }
        // Legacy coarse hint ('simple'|'weight'|'apparel'); superseded by the config below.
        public string VariantType { get; set; } = "simple";
        // Data-driven product configuration (see 2026-07-13_CategoryConfigAndProductAttributes.sql).
        public string PricingMode { get; set; } = "fixed";      // 'fixed' | 'per_measure'
        public string? UnitLabel { get; set; }                  // kg/g/litre/ml/piece/dozen
        public string OptionTypes { get; set; } = "[]";         // JSON: variant dimensions
        public string Attributes { get; set; } = "[]";          // JSON: typed metadata defs
        public int DisplayOrder { get; set; } = 0;
        public bool IsActive { get; set; } = true;
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
}
