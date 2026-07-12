namespace ClothingBrand.API.DomainModels
{
    public class DeliveryEarningSetting
    {
        public Guid Id { get; set; }
        public decimal EarningPerDelivery { get; set; }
        public decimal EarningPerKm { get; set; }
        public decimal BonusForCOD { get; set; }
        public decimal MinimumEarning { get; set; }
        public decimal MaximumEarning { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
        public Guid? UpdatedBy { get; set; }
    }
}
