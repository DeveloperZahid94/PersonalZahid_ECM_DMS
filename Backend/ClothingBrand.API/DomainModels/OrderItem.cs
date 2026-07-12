namespace ClothingBrand.API.DomainModels
{
    public class OrderItem
    {
        public Guid Id { get; set; }
        public Guid OrderId { get; set; }
        public Guid ProductId { get; set; }
        public string ProductName { get; set; } = string.Empty;
        public string ProductSKU { get; set; } = string.Empty;
        public int Quantity { get; set; }
        public decimal UnitPrice { get; set; }
        public decimal TotalPrice { get; set; }
        public string? Size { get; set; }
        public string? Color { get; set; }
        // GST snapshot — frozen at order creation so historical orders stay correct
        // even if a tax class rate is later edited
        public decimal TaxableAmount { get; set; }
        public decimal TaxRate { get; set; }
        public decimal CgstAmount { get; set; }
        public decimal SgstAmount { get; set; }
        public decimal IgstAmount { get; set; }
        public decimal TaxAmount { get; set; }
        public string? HsnCode { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
