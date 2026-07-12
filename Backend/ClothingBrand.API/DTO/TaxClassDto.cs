namespace ClothingBrand.API.DTO
{
    public class TaxClassDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public decimal RatePercent { get; set; }
        public string? Description { get; set; }
        public bool IsActive { get; set; }
        public int ProductCount { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    public class TaxClassSaveDto
    {
        public string Name { get; set; } = string.Empty;
        public decimal RatePercent { get; set; }
        public string? Description { get; set; }
        public bool IsActive { get; set; } = true;
    }
}
