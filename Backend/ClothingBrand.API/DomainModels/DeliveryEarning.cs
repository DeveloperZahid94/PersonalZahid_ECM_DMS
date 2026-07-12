namespace ClothingBrand.API.DomainModels
{
    public class DeliveryEarning
    {
        public Guid Id { get; set; }
        public Guid DeliveryAgentId { get; set; }
        public Guid DeliveryAssignmentId { get; set; }
        public Guid OrderId { get; set; }
        public decimal BaseEarning { get; set; }
        public decimal BonusEarning { get; set; }
        public decimal TotalEarning { get; set; }
        public string EarningType { get; set; } = "Delivery";
        public string? Notes { get; set; }
        public bool IsPaid { get; set; }
        public DateTime? PaidAt { get; set; }
        public DateTime CreatedAt { get; set; }

        // Navigation/Computed properties for display
        public string? OrderNumber { get; set; }
        public string? CustomerName { get; set; }
        public string? DeliveryAgentName { get; set; }
    }

    public static class EarningType
    {
        public const string Delivery = "Delivery";
        public const string Bonus = "Bonus";
        public const string Penalty = "Penalty";
        public const string Incentive = "Incentive";
    }
}
