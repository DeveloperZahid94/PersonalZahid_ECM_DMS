namespace ClothingBrand.API.DTO
{
    public class ProductTypePresetDto
    {
        public Guid Id { get; set; }
        public string PresetKey { get; set; } = string.Empty;
        public string Title { get; set; } = string.Empty;
        public string Icon { get; set; } = "bi-box-seam";
        public string? Description { get; set; }
        public string PricingMode { get; set; } = "fixed";
        public string? UnitLabel { get; set; }
        // Raw JSON strings (parsed on the frontend), mirroring the category config.
        public string OptionTypes { get; set; } = "[]";
        public string Attributes { get; set; } = "[]";
        public int DisplayOrder { get; set; }
        public bool IsActive { get; set; }
    }

    public class ProductTypePresetSaveDto
    {
        public string PresetKey { get; set; } = string.Empty;
        public string Title { get; set; } = string.Empty;
        public string Icon { get; set; } = "bi-box-seam";
        public string? Description { get; set; }
        public string PricingMode { get; set; } = "fixed";
        public string? UnitLabel { get; set; }
        public string OptionTypes { get; set; } = "[]";
        public string Attributes { get; set; } = "[]";
        public int DisplayOrder { get; set; }
        public bool IsActive { get; set; } = true;
    }
}
