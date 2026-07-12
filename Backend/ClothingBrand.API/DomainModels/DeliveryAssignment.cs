namespace ClothingBrand.API.DomainModels
{
    /// <summary>
    /// Represents a delivery assignment linking an order to a delivery agent
    /// </summary>
    public class DeliveryAssignment
    {
        public Guid Id { get; set; }
        public Guid OrderId { get; set; }
        public Guid DeliveryAgentId { get; set; }
        public Guid AssignedBy { get; set; }
        public string Status { get; set; } = DeliveryStatus.Assigned;
        public string Priority { get; set; } = DeliveryPriority.Normal;
        public DateTime? EstimatedDeliveryDate { get; set; }
        public DateTime? ActualDeliveryDate { get; set; }
        public string? Notes { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
}
