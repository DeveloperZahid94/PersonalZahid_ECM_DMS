namespace ClothingBrand.API.DomainModels
{
    /// <summary>
    /// Represents a delivery status change record with optional proof of delivery
    /// </summary>
    public class DeliveryStatusHistory
    {
        public Guid Id { get; set; }
        public Guid DeliveryAssignmentId { get; set; }
        public Guid OrderId { get; set; }
        public Guid DeliveryAgentId { get; set; }
        public string? PreviousStatus { get; set; }
        public string NewStatus { get; set; } = string.Empty;
        public string? Notes { get; set; }
        public string? PhotoUrl { get; set; }
        public decimal? Latitude { get; set; }
        public decimal? Longitude { get; set; }
        public string? RecipientName { get; set; }
        public string? RecipientSignature { get; set; }
        public string? FailureReason { get; set; }
        public DateTime CreatedAt { get; set; }
        public Guid CreatedBy { get; set; }
    }
}
