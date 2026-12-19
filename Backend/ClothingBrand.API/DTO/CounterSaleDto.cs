namespace ClothingBrand.API.DTO
{
    /// <summary>Whether this admin may bill at the counter (Menu Access: Counter Sale).</summary>
    public class CounterSaleStatusDto
    {
        public bool Allowed { get; set; }
    }

    /// <summary>A product as the counter screen needs it: what it costs and how many are left.</summary>
    public class CounterProductDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = "";
        public string Sku { get; set; } = "";
        public string? Category { get; set; }
        public string? ImageUrl { get; set; }
        public decimal Price { get; set; }
        public int Stock { get; set; }
        public decimal TaxRate { get; set; }
        public List<CounterPackDto> Packs { get; set; } = new();
    }

    public class CounterPackDto
    {
        public string Name { get; set; } = "";
        public decimal Price { get; set; }
        public int Stock { get; set; }
    }

    public class CounterSaleItemDto
    {
        public Guid ProductId { get; set; }
        public string? Size { get; set; }
        public int Quantity { get; set; }
    }

    /// <summary>A bill for a customer at the store. Prices and GST are worked out by the server.</summary>
    public class CounterSaleDto
    {
        public List<CounterSaleItemDto> Items { get; set; } = new();
        public string? CustomerName { get; set; }
        public string? CustomerPhone { get; set; }
        public string? CustomerEmail { get; set; }
        /// <summary>A discount in rupees, or (when DiscountPercent is set) a percentage of the bill.</summary>
        public decimal DiscountAmount { get; set; }
        public decimal? DiscountPercent { get; set; }
        /// <summary>Cash | UPI | Card | Bank | PayLater</summary>
        public string? PaymentMethod { get; set; }
        public string? PaymentReference { get; set; }
        /// <summary>Cash handed over, so the bill can show the change.</summary>
        public decimal? AmountReceived { get; set; }
        public string? Notes { get; set; }
        /// <summary>Made once per bill by the browser, so a double click saves one sale.</summary>
        public Guid? Key { get; set; }
    }

    public class CounterQuoteLineDto
    {
        public Guid ProductId { get; set; }
        public string Name { get; set; } = "";
        public string? Size { get; set; }
        public int Quantity { get; set; }
        public decimal UnitPrice { get; set; }
        public decimal TaxableAmount { get; set; }
        public decimal TaxRate { get; set; }
        public decimal TaxAmount { get; set; }
        public decimal LineTotal { get; set; }
        public int Available { get; set; }
        /// <summary>Why this line cannot be sold as it is, if it cannot.</summary>
        public string? Problem { get; set; }
    }

    public class CounterQuoteDto
    {
        public List<CounterQuoteLineDto> Lines { get; set; } = new();
        public decimal SubTotal { get; set; }
        public decimal Cgst { get; set; }
        public decimal Sgst { get; set; }
        public decimal Igst { get; set; }
        public decimal Tax { get; set; }
        public decimal Discount { get; set; }
        public decimal Total { get; set; }
        public List<string> Problems { get; set; } = new();
    }

    public class CounterSaleResultDto
    {
        public Guid OrderId { get; set; }
        public string OrderNumber { get; set; } = "";
        public decimal Total { get; set; }
        public bool Duplicate { get; set; }
    }

    /// <summary>Everything a printed bill needs, for any order.</summary>
    public class OrderBillDto
    {
        public Guid OrderId { get; set; }
        public string OrderNumber { get; set; } = "";
        public string Source { get; set; } = "Online";
        public DateTime OrderDate { get; set; }
        public string Status { get; set; } = "";
        public string PaymentStatus { get; set; } = "";
        public string? PaymentMethod { get; set; }
        public string? PaymentReference { get; set; }
        public decimal SubTotal { get; set; }
        public decimal ShippingCost { get; set; }
        public decimal Tax { get; set; }
        public decimal Cgst { get; set; }
        public decimal Sgst { get; set; }
        public decimal Igst { get; set; }
        public decimal Discount { get; set; }
        public decimal Total { get; set; }
        public decimal? AmountReceived { get; set; }
        public string? SoldBy { get; set; }
        public string? CustomerName { get; set; }
        public string? CustomerPhone { get; set; }
        public string? CustomerEmail { get; set; }
        /// <summary>The delivery address of an online order; empty for a counter sale.</summary>
        public string? Address { get; set; }
        // The same address in parts, for the courier label (PIN code on its own).
        public string? ShipName { get; set; }
        public string? ShipPhone { get; set; }
        public string? ShipLine1 { get; set; }
        public string? ShipLine2 { get; set; }
        public string? ShipCity { get; set; }
        public string? ShipState { get; set; }
        public string? ShipPostalCode { get; set; }
        public string? Notes { get; set; }
        public BillSellerDto Seller { get; set; } = new();
        public List<OrderItemDto> Items { get; set; } = new();
    }

    /// <summary>Where to email a bill.</summary>
    public class BillEmailDto
    {
        public string? Email { get; set; }
    }

    /// <summary>Orders to print courier labels for.</summary>
    public class LabelRequestDto
    {
        public List<Guid> OrderIds { get; set; } = new();
    }

    public class BillSellerDto
    {
        public string Name { get; set; } = "";
        public string? LogoUrl { get; set; }
        public string? Address { get; set; }
        public string? Phone { get; set; }
        public string? Email { get; set; }
        public string? Gstin { get; set; }
        public string? State { get; set; }
        public string? RegistrationNumber { get; set; }
    }
}
