namespace ClothingBrand.API.DomainModels
{
    public class TaxClass
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public decimal RatePercent { get; set; }
        public string? Description { get; set; }
        public bool IsActive { get; set; } = true;
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
}
