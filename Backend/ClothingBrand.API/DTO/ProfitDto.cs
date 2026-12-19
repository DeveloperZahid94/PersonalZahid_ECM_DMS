namespace ClothingBrand.API.DTO
{
    // Profit. Money is in rupees and before GST: GST collected belongs to the government.
    // A sale counts when the order is paid or delivered and not cancelled, on the day it was placed (India time).

    /// <summary>What one unit of a product or pack costs the shop. Pack is "" for a product sold without packs.</summary>
    public class ProductCostRowDto
    {
        public Guid ProductId { get; set; }
        public string Product { get; set; } = "";
        public string Sku { get; set; } = "";
        public string? Category { get; set; }
        /// <summary>kg, litre… when the category is sold by measure, so a cost per kg can fill the packs.</summary>
        public string? Unit { get; set; }
        public bool IsActive { get; set; }
        public string Pack { get; set; } = "";
        public decimal Price { get; set; }
        public decimal? Cost { get; set; }
        public DateTime? UpdatedAt { get; set; }
    }

    public class ProductCostSaveDto
    {
        public Guid ProductId { get; set; }
        public string? Pack { get; set; }
        /// <summary>Null removes the cost: it is not known.</summary>
        public decimal? Cost { get; set; }
    }

    /// <summary>All the costs of one product, from the product form. Packs not listed lose their cost.</summary>
    public class ProductCostsDto
    {
        /// <summary>The product's own cost, when it has no packs.</summary>
        public decimal? Cost { get; set; }
        public List<ProductCostSaveDto> Packs { get; set; } = new();
    }

    public class ProfitLineDto
    {
        public string Name { get; set; } = "";
        public decimal Amount { get; set; }
        public bool IsStockPurchase { get; set; }
        public Guid? Id { get; set; }
    }

    /// <summary>One month of the profit and loss, short, for the trend.</summary>
    public class ProfitMonthDto
    {
        public string Month { get; set; } = "";
        public decimal NetSales { get; set; }
        public decimal StockCost { get; set; }
        public decimal GrossProfit { get; set; }
        public decimal Expenses { get; set; }
        public decimal NetProfit { get; set; }
        public int Orders { get; set; }
    }

    /// <summary>
    /// Profit and loss for a period. Basis "cost": stock is counted at the cost price of what was sold.
    /// Basis "purchases": stock is counted as what was bought in the period (stock purchase expenses).
    /// </summary>
    public class ProfitLossDto
    {
        public string From { get; set; } = "";
        public string To { get; set; } = "";
        public string Basis { get; set; } = "cost";
        public int Orders { get; set; }
        public decimal ItemSales { get; set; }
        public decimal DeliveryCharges { get; set; }
        public decimal Discounts { get; set; }
        public decimal Returns { get; set; }
        public decimal NetSales { get; set; }
        /// <summary>Cost price of what was sold (items with a known cost).</summary>
        public decimal CostOfSales { get; set; }
        /// <summary>Stock bought in the period: expenses in stock purchase categories.</summary>
        public decimal StockBought { get; set; }
        /// <summary>The one taken off for the chosen basis.</summary>
        public decimal StockCost { get; set; }
        public decimal GrossProfit { get; set; }
        public List<ProfitLineDto> Expenses { get; set; } = new();
        public decimal RunningExpenses { get; set; }
        public decimal DeliveryPay { get; set; }
        public decimal TotalExpenses { get; set; }
        public decimal NetProfit { get; set; }
        public decimal GstCollected { get; set; }
        /// <summary>Sold units whose cost is not known, and what they were sold for.</summary>
        public int UnitsWithoutCost { get; set; }
        public decimal SalesWithoutCost { get; set; }
        /// <summary>Order lines anywhere without a cost that today's cost prices could fill.</summary>
        public int FillableLines { get; set; }
        public List<ProfitLineDto> Categories { get; set; } = new();
        public List<ProfitMonthDto> Trend { get; set; } = new();
    }

    public class ProductProfitDto
    {
        public Guid ProductId { get; set; }
        public string Product { get; set; } = "";
        public string? Pack { get; set; }
        public string? Category { get; set; }
        public int Units { get; set; }
        public int UnitsReturned { get; set; }
        public decimal Sales { get; set; }
        public decimal Cost { get; set; }
        public int UnitsWithoutCost { get; set; }
        public decimal Profit { get; set; }
    }

    public class ProductProfitReportDto
    {
        public string From { get; set; } = "";
        public string To { get; set; } = "";
        public List<ProductProfitDto> Rows { get; set; } = new();
    }

    public class OrderProfitDto
    {
        public Guid OrderId { get; set; }
        public string OrderNumber { get; set; } = "";
        public string Day { get; set; } = "";
        public string Source { get; set; } = "Online";
        public string? Customer { get; set; }
        public string Status { get; set; } = "";
        public decimal ItemSales { get; set; }
        public decimal Delivery { get; set; }
        public decimal Discount { get; set; }
        public decimal Returns { get; set; }
        public decimal NetSales { get; set; }
        public decimal Cost { get; set; }
        public int UnitsWithoutCost { get; set; }
        public decimal Profit { get; set; }
    }

    public class OrderProfitPageDto
    {
        public string From { get; set; } = "";
        public string To { get; set; } = "";
        public int Total { get; set; }
        public List<OrderProfitDto> Items { get; set; } = new();
        public decimal NetSales { get; set; }
        public decimal Cost { get; set; }
        public decimal Profit { get; set; }
        public int LossMaking { get; set; }
    }

    /// <summary>The profit of one order, line by line, for the order page.</summary>
    public class OrderProfitDetailDto : OrderProfitDto
    {
        /// <summary>Whether the order counts as a sale (paid or delivered, not cancelled).</summary>
        public bool Counted { get; set; }
        public List<OrderProfitLineDto> Lines { get; set; } = new();
    }

    public class OrderProfitLineDto
    {
        public string Product { get; set; } = "";
        public string? Pack { get; set; }
        public int Quantity { get; set; }
        public decimal Sales { get; set; }
        public decimal? UnitCost { get; set; }
        public decimal? Profit { get; set; }
    }

    public class StockCategoryDto
    {
        public Guid Id { get; set; }
        public bool IsStockPurchase { get; set; }
    }
}
