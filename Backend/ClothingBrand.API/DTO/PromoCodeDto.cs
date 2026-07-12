namespace ClothingBrand.API.DTO
{
    /// <summary>Row shape returned to admins managing codes on the product form.</summary>
    public class PromoCodeDto
    {
        public Guid Id { get; set; }
        public string Code { get; set; } = string.Empty;
        public Guid ProductId { get; set; }
        // 'percent' | 'amount'
        public string DiscountType { get; set; } = "percent";
        public decimal DiscountValue { get; set; }
        public bool IsActive { get; set; }
        public DateTime? StartDate { get; set; }
        public DateTime? EndDate { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    /// <summary>Create / update payload from the admin product form.</summary>
    public class PromoCodeSaveDto
    {
        public string Code { get; set; } = string.Empty;
        public Guid ProductId { get; set; }
        public string DiscountType { get; set; } = "percent";
        public decimal DiscountValue { get; set; }
        public bool IsActive { get; set; } = true;
        public DateTime? StartDate { get; set; }
        public DateTime? EndDate { get; set; }
    }

    /// <summary>Cart line item the customer is trying to apply a code to.</summary>
    public class PromoCodeCartItemDto
    {
        public Guid ProductId { get; set; }
        public int Quantity { get; set; }
        public decimal UnitPrice { get; set; }
    }

    /// <summary>Request body for POST /api/promocodes/apply.</summary>
    public class ApplyPromoCodeRequestDto
    {
        public string Code { get; set; } = string.Empty;
        public List<PromoCodeCartItemDto> Items { get; set; } = new();
    }

    /// <summary>Response from the apply endpoint. Frontend trusts these numbers.</summary>
    public class ApplyPromoCodeResponseDto
    {
        public bool Valid { get; set; }
        public string Message { get; set; } = string.Empty;
        // Only set when Valid=true
        public string? Code { get; set; }
        public Guid? ProductId { get; set; }
        public string? ProductName { get; set; }
        public string? DiscountType { get; set; }
        public decimal? DiscountValue { get; set; }
        // Currency amount the cart total should be reduced by. Computed server-
        // side from the matching line in the request's Items.
        public decimal DiscountAmount { get; set; }
    }
}
