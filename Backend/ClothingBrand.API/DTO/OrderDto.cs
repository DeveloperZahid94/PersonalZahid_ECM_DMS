namespace ClothingBrand.API.DTO
{
    public class OrderDto
    {
        public Guid Id { get; set; }
        public string OrderNumber { get; set; } = string.Empty;
        public Guid UserId { get; set; }
        public string? UserName { get; set; }
        public string? UserEmail { get; set; }
        // True when the order was placed via guest checkout (owned by the shared
        // guest account). Lets the UI flag guest vs registered-customer orders.
        public bool IsGuest => UserId == Guid.Parse("00000000-0000-0000-0000-000000000001");
        public decimal TotalAmount { get; set; }
        public decimal ShippingAmount { get; set; }
        public decimal TaxAmount { get; set; }
        public decimal DiscountAmount { get; set; }
        public string? PromoCode { get; set; }
        public decimal FinalAmount { get; set; }
        public string OrderStatus { get; set; } = string.Empty;
        public string PaymentStatus { get; set; } = string.Empty;
        public string PaymentMethod { get; set; } = string.Empty;
        public string ShippingAddress { get; set; } = string.Empty;
        public string BillingAddress { get; set; } = string.Empty;
        // Structured shipping address (so phone + full address survive to the UI)
        public string? ShippingFullName { get; set; }
        public string? ShippingPhone { get; set; }
        public string? ShippingAddressLine1 { get; set; }
        public string? ShippingAddressLine2 { get; set; }
        public string? ShippingCity { get; set; }
        public string? ShippingState { get; set; }
        public string? ShippingPostalCode { get; set; }
        public string? ShippingCountry { get; set; }
        public string? CustomerNotes { get; set; }
        public string? AdminNotes { get; set; }
        public DateTime OrderDate { get; set; }
        /// <summary>Online (placed on the website) or Store (billed at the counter).</summary>
        public string Source { get; set; } = "Online";
        /// <summary>The delivery person, once one is assigned.</summary>
        public Guid? DeliveryAgentId { get; set; }
        // Status timestamps
        public DateTime? ConfirmedAt { get; set; }
        public DateTime? ProcessingAt { get; set; }
        public DateTime? ShippedAt { get; set; }
        public DateTime? DeliveredAt { get; set; }
        public DateTime? CancelledAt { get; set; }
        // Legacy fields (kept for backward compatibility)
        public DateTime? ShippedDate { get; set; }
        public DateTime? DeliveredDate { get; set; }
        public List<OrderItemDto>? OrderItems { get; set; }
    }

    public class OrderCreateDto
    {
        public Guid UserId { get; set; }
        public string PaymentMethod { get; set; } = string.Empty;
        public Guid ShippingAddressId { get; set; }
        public Guid BillingAddressId { get; set; }
        public string? CustomerNotes { get; set; }
        public List<OrderItemCreateDto> OrderItems { get; set; } = new();
    }

    public class OrderUpdateStatusDto
    {
        public string OrderStatus { get; set; } = string.Empty;
        public string? AdminNotes { get; set; }
    }

    public class OrderItemDto
    {
        public Guid Id { get; set; }
        public Guid ProductId { get; set; }
        public string ProductName { get; set; } = string.Empty;
        public string ProductSku { get; set; } = string.Empty;
        public int Quantity { get; set; }
        public decimal UnitPrice { get; set; }
        public decimal TotalPrice { get; set; }
        public string? Size { get; set; }
        public string? Color { get; set; }
        public string? ProductImage { get; set; }
        // GST snapshot
        public decimal TaxableAmount { get; set; }
        public decimal TaxRate { get; set; }
        public decimal CgstAmount { get; set; }
        public decimal SgstAmount { get; set; }
        public decimal IgstAmount { get; set; }
        public decimal TaxAmount { get; set; }
        public string? HsnCode { get; set; }
    }

    public class OrderItemCreateDto
    {
        public Guid ProductId { get; set; }
        public int Quantity { get; set; }
        public string? Size { get; set; }
        public string? Color { get; set; }
    }

    // Checkout DTOs for direct address input
    public class CheckoutDto
    {
        public Guid? UserId { get; set; }
        public string PaymentMethod { get; set; } = string.Empty;
        public CheckoutAddressDto ShippingAddress { get; set; } = new();
        public CheckoutAddressDto? BillingAddress { get; set; }
        public string? CustomerNotes { get; set; }
        public List<CheckoutItemDto> Items { get; set; } = new();
        public string? PaymentId { get; set; }
        // Proof of an online payment; not needed for cash on delivery.
        public PaymentProofDto? PaymentProof { get; set; }

        // Optional promo code applied at checkout. Server re-validates via
        // IPromoCode.ApplyCodeAsync before persisting the discount on the order.
        public string? PromoCode { get; set; }

        // Guest checkout fields
        public bool IsGuestCheckout { get; set; } = false;
        public string? GuestEmail { get; set; }
        public string? GuestPhone { get; set; }
    }

    // Guest checkout specific DTO
    public class GuestCheckoutDto
    {
        public string PaymentMethod { get; set; } = string.Empty;
        public CheckoutAddressDto ShippingAddress { get; set; } = new();
        public CheckoutAddressDto? BillingAddress { get; set; }
        public string? CustomerNotes { get; set; }
        public List<CheckoutItemDto> Items { get; set; } = new();
        public string? PaymentId { get; set; }
        // Proof of an online payment; not needed for cash on delivery.
        public PaymentProofDto? PaymentProof { get; set; }
        public string GuestEmail { get; set; } = string.Empty;
        public string GuestPhone { get; set; } = string.Empty;

        // Optional promo code applied at checkout (server-validated).
        public string? PromoCode { get; set; }
    }

    // Guest order lookup DTO - allows search by either email OR order number (or both)
    public class GuestOrderLookupDto
    {
        public string? Email { get; set; }
        public string? OrderNumber { get; set; }
    }

    public class CheckoutAddressDto
    {
        public string FullName { get; set; } = string.Empty;
        public string PhoneNumber { get; set; } = string.Empty;
        public string AddressLine1 { get; set; } = string.Empty;
        public string? AddressLine2 { get; set; }
        public string City { get; set; } = string.Empty;
        public string State { get; set; } = string.Empty;
        public string PostalCode { get; set; } = string.Empty;
        public string Country { get; set; } = "India";
    }

    public class CheckoutItemDto
    {
        public Guid ProductId { get; set; }
        public string ProductName { get; set; } = string.Empty;
        public int Quantity { get; set; }
        public decimal UnitPrice { get; set; }
        public string? Size { get; set; }
        public string? Color { get; set; }
        public string? ProductImage { get; set; }
    }

    public class CheckoutResponse
    {
        public bool Success { get; set; }
        public string Message { get; set; } = string.Empty;
        public Guid? OrderId { get; set; }
        public string? OrderNumber { get; set; }
    }
}
