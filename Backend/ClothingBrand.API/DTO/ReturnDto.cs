namespace ClothingBrand.API.DTO
{
    // ---- Read models ----------------------------------------------------

    public class ReturnRequestDto
    {
        public Guid Id { get; set; }
        public string ReturnNumber { get; set; } = string.Empty;
        public Guid OrderId { get; set; }
        public string OrderNumber { get; set; } = string.Empty;
        public Guid CustomerId { get; set; }
        public string? CustomerName { get; set; }
        public string? CustomerEmail { get; set; }
        public string Status { get; set; } = "Requested";
        public string? Reason { get; set; }
        public string? AdminNotes { get; set; }
        public decimal RefundAmount { get; set; }
        public DateTime? PickupScheduledDate { get; set; }
        public DateTime? ProcessedAt { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
        public List<ReturnRequestItemDto> Items { get; set; } = new();
    }

    public class ReturnRequestItemDto
    {
        public Guid Id { get; set; }
        public Guid OrderItemId { get; set; }
        public Guid ProductId { get; set; }
        public string ProductName { get; set; } = string.Empty;
        public int Quantity { get; set; }
        public decimal UnitPrice { get; set; }
        public decimal LineTotal { get; set; }
        public string? Reason { get; set; }
    }

    // ---- Customer write models -----------------------------------------

    public class ReturnCreateDto
    {
        public Guid OrderId { get; set; }
        public string? Reason { get; set; }
        public List<ReturnCreateItemDto> Items { get; set; } = new();
    }

    public class ReturnCreateItemDto
    {
        public Guid OrderItemId { get; set; }
        public int Quantity { get; set; }
        public string? Reason { get; set; }
    }

    // ---- Guest write models (no login; verified by order# + email + OTP) -

    public class GuestReturnOtpRequestDto
    {
        public string OrderNumber { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
    }

    public class GuestReturnCreateDto
    {
        public string OrderNumber { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Otp { get; set; } = string.Empty;
        public string? Reason { get; set; }
        public List<ReturnCreateItemDto> Items { get; set; } = new();
    }

    // ---- Admin write model ---------------------------------------------

    public class ReturnStatusUpdateDto
    {
        // Approved, Rejected, PickupScheduled, PickedUp, Received, Refunded
        public string Status { get; set; } = string.Empty;
        public string? AdminNotes { get; set; }
        // Required when Status == PickupScheduled.
        public DateTime? PickupDate { get; set; }
    }

    // ---- Eligibility (drives the customer "Request Return" button) ------

    public class ReturnEligibilityDto
    {
        public bool IsEligible { get; set; }
        public string? Reason { get; set; }            // why not eligible (null when eligible)
        public int ReturnWindowDays { get; set; }
        public DateTime? WindowEndsAt { get; set; }    // last moment a return can be raised
        public bool HasExistingRequest { get; set; }   // an open/processed request already exists
        // Items still returnable (quantities already requested are subtracted)
        public List<ReturnEligibleItemDto> Items { get; set; } = new();
    }

    public class ReturnEligibleItemDto
    {
        public Guid OrderItemId { get; set; }
        public Guid ProductId { get; set; }
        public string ProductName { get; set; } = string.Empty;
        public string? ProductImage { get; set; }
        public string? Size { get; set; }
        public string? Color { get; set; }
        public decimal UnitPrice { get; set; }
        public int OrderedQuantity { get; set; }
        public int AlreadyReturnedQuantity { get; set; }
        public int ReturnableQuantity { get; set; }
    }
}
