namespace ClothingBrand.API.DomainModels
{
    public class SizeChart
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string Unit { get; set; } = "cm";   // 'cm' | 'in'
        public bool IsActive { get; set; } = true;
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    public class SizeChartRow
    {
        public Guid Id { get; set; }
        public Guid SizeChartId { get; set; }
        public string SizeLabel { get; set; } = string.Empty;
        public decimal? Chest { get; set; }
        public decimal? Waist { get; set; }
        public decimal? Hip { get; set; }
        public decimal? Length { get; set; }
        public decimal? Sleeve { get; set; }
        public int DisplayOrder { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
