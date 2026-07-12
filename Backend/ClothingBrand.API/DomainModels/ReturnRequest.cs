namespace ClothingBrand.API.DomainModels
{
    public class ReturnRequest
    {
        public Guid Id { get; set; }
        public string ReturnNumber { get; set; } = string.Empty;
        public Guid OrderId { get; set; }
        public Guid CustomerId { get; set; }
        // Requested, Approved, Rejected, Refunded, Cancelled
        public string Status { get; set; } = "Requested";
        public string? Reason { get; set; }
        public string? AdminNotes { get; set; }
        public decimal RefundAmount { get; set; }
        public Guid? ProcessedBy { get; set; }
        public DateTime? ProcessedAt { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    public class ReturnRequestItem
    {
        public Guid Id { get; set; }
        public Guid ReturnRequestId { get; set; }
        public Guid OrderItemId { get; set; }
        public Guid ProductId { get; set; }
        public string ProductName { get; set; } = string.Empty; // snapshot
        public int Quantity { get; set; }
        public decimal UnitPrice { get; set; }
        public string? Reason { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
