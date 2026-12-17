using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class ReportsRepo : IReports
    {
        private readonly DapperContext _context;

        public ReportsRepo(DapperContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<SalesReportDto>> GetDailySalesReportAsync(DateTime startDate, DateTime endDate)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    DATE(OrderDate) as ReportDate,
                    SUM(TotalAmount) as TotalSales,
                    COUNT(*) as TotalOrders,
                    AVG(TotalAmount) as AverageOrderValue
                FROM Orders
                WHERE DATE(OrderDate) BETWEEN @StartDate AND @EndDate
                    AND PaymentStatus = 'Paid'
                GROUP BY DATE(OrderDate)
                ORDER BY ReportDate DESC";

            return await connection.QueryAsync<SalesReportDto>(sql, new { StartDate = startDate, EndDate = endDate });
        }

        public async Task<IEnumerable<ProductSalesReportDto>> GetProductSalesReportAsync(DateTime? startDate, DateTime? endDate)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    p.Id as ProductId,
                    p.Name as ProductName,
                    p.SKU,
                    c.Name as CategoryName,
                    SUM(oi.Quantity) as TotalQuantitySold,
                    SUM(oi.TotalPrice) as TotalRevenue,
                    COUNT(DISTINCT o.Id) as TotalOrders,
                    AVG(oi.UnitPrice) as AveragePrice
                FROM OrderItems oi
                JOIN Orders o ON oi.OrderId = o.Id
                JOIN Products p ON oi.ProductId = p.Id
                LEFT JOIN Categories c ON p.CategoryId = c.Id
                WHERE (@StartDate::date IS NULL OR DATE(o.OrderDate) >= @StartDate::date)
                    AND (@EndDate::date IS NULL OR DATE(o.OrderDate) <= @EndDate::date)
                    AND o.PaymentStatus = 'Paid'
                GROUP BY p.Id, p.Name, p.SKU, c.Name
                ORDER BY TotalRevenue DESC";

            return await connection.QueryAsync<ProductSalesReportDto>(sql, new { StartDate = startDate, EndDate = endDate });
        }

        public async Task<IEnumerable<CategorySalesReportDto>> GetCategorySalesReportAsync(DateTime? startDate, DateTime? endDate)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    c.Id as CategoryId,
                    c.Name as CategoryName,
                    SUM(oi.Quantity) as TotalProductsSold,
                    SUM(oi.Quantity) as TotalQuantitySold,
                    COUNT(DISTINCT p.Id) as TotalProducts,
                    ROUND(100.0 * SUM(oi.TotalPrice) / NULLIF(SUM(SUM(oi.TotalPrice)) OVER (), 0), 1) as PercentageOfTotal,
                    SUM(oi.TotalPrice) as TotalRevenue,
                    COUNT(DISTINCT o.Id) as TotalOrders,
                    AVG(o.TotalAmount) as AverageOrderValue
                FROM OrderItems oi
                JOIN Orders o ON oi.OrderId = o.Id
                JOIN Products p ON oi.ProductId = p.Id
                JOIN Categories c ON p.CategoryId = c.Id
                WHERE (@StartDate::date IS NULL OR DATE(o.OrderDate) >= @StartDate::date)
                    AND (@EndDate::date IS NULL OR DATE(o.OrderDate) <= @EndDate::date)
                    AND o.PaymentStatus = 'Paid'
                GROUP BY c.Id, c.Name
                ORDER BY TotalRevenue DESC";

            return await connection.QueryAsync<CategorySalesReportDto>(sql, new { StartDate = startDate, EndDate = endDate });
        }

        public async Task<IEnumerable<CustomerReportDto>> GetCustomerReportAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    u.Id as CustomerId,
                    u.FirstName || ' ' || u.LastName as CustomerName,
                    u.Email,
                    COUNT(o.Id) as TotalOrders,
                    COALESCE(SUM(o.TotalAmount), 0) as TotalSpent,
                    COALESCE(AVG(o.TotalAmount), 0) as AverageOrderValue,
                    MAX(o.OrderDate) as LastOrderDate,
                    u.CreatedAt as RegistrationDate
                FROM Users u
                LEFT JOIN Orders o ON u.Id = o.CustomerId AND o.PaymentStatus = 'Paid'
                WHERE u.Role = 'Customer'
                GROUP BY u.Id, u.FirstName, u.LastName, u.Email, u.CreatedAt
                ORDER BY TotalSpent DESC";

            return await connection.QueryAsync<CustomerReportDto>(sql);
        }

        public async Task<IEnumerable<TopCustomersReportDto>> GetTopCustomersReportAsync(int topCount)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    u.Id as CustomerId,
                    u.FirstName || ' ' || u.LastName as CustomerName,
                    u.Email,
                    COUNT(o.Id) as TotalOrders,
                    SUM(o.TotalAmount) as TotalSpent,
                    MAX(o.OrderDate) as LastOrderDate
                FROM Users u
                JOIN Orders o ON u.Id = o.CustomerId
                WHERE u.Role = 'Customer' AND o.PaymentStatus = 'Paid'
                GROUP BY u.Id, u.FirstName, u.LastName, u.Email
                ORDER BY TotalSpent DESC
                LIMIT @TopCount";

            return await connection.QueryAsync<TopCustomersReportDto>(sql, new { TopCount = topCount });
        }

        public async Task<IEnumerable<OrderStatusReportDto>> GetOrderStatusReportAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                WITH StatusCounts AS (
                    SELECT
                        Status as OrderStatus,
                        COUNT(*) as Count,
                        SUM(TotalAmount) as TotalValue
                    FROM Orders
                    GROUP BY Status
                ),
                TotalCount AS (
                    SELECT SUM(Count) as Total FROM StatusCounts
                )
                SELECT
                    sc.OrderStatus,
                    sc.Count,
                    sc.TotalValue,
                    ROUND((sc.Count::decimal / tc.Total * 100), 2) as Percentage
                FROM StatusCounts sc
                CROSS JOIN TotalCount tc
                ORDER BY sc.Count DESC";

            return await connection.QueryAsync<OrderStatusReportDto>(sql);
        }

        public async Task<IEnumerable<MonthlyRevenueReportDto>> GetMonthlyRevenueReportAsync(int year)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    EXTRACT(YEAR FROM OrderDate)::int as Year,
                    EXTRACT(MONTH FROM OrderDate)::int as Month,
                    TO_CHAR(OrderDate, 'Month') as MonthName,
                    SUM(TotalAmount) as Revenue,
                    COUNT(*) as OrderCount,
                    AVG(TotalAmount) as AverageOrderValue
                FROM Orders
                WHERE EXTRACT(YEAR FROM OrderDate) = @Year
                    AND PaymentStatus = 'Paid'
                GROUP BY EXTRACT(YEAR FROM OrderDate), EXTRACT(MONTH FROM OrderDate), TO_CHAR(OrderDate, 'Month')
                ORDER BY Month";

            return await connection.QueryAsync<MonthlyRevenueReportDto>(sql, new { Year = year });
        }

        public async Task<IEnumerable<StockLevelReportDto>> GetStockLevelReportAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    p.Id as ProductId,
                    p.Name as ProductName,
                    p.SKU,
                    c.Name as CategoryName,
                    p.Stock as CurrentStock,
                    p.LowStockThreshold,
                    CASE
                        WHEN p.Stock = 0 THEN 'Out of Stock'
                        WHEN p.Stock <= p.LowStockThreshold THEN 'Low Stock'
                        ELSE 'In Stock'
                    END as StockStatus,
                    (p.Stock * p.Price) as StockValue,
                    CASE
                        WHEN p.Stock = 0 THEN 0
                        ELSE COALESCE(
                            ROUND(p.Stock::decimal / NULLIF(
                                (SELECT AVG(daily_sales)
                                 FROM (
                                     SELECT DATE(o.OrderDate), SUM(oi.Quantity) as daily_sales
                                     FROM OrderItems oi
                                     JOIN Orders o ON oi.OrderId = o.Id
                                     WHERE oi.ProductId = p.Id
                                       AND o.OrderDate >= CURRENT_DATE - INTERVAL '30 days'
                                     GROUP BY DATE(o.OrderDate)
                                 ) daily
                                ), 0
                            ), 0),
                            999
                        )
                    END as DaysOfStockLeft
                FROM Products p
                LEFT JOIN Categories c ON p.CategoryId = c.Id
                WHERE p.IsActive = true
                ORDER BY
                    CASE
                        WHEN p.Stock = 0 THEN 1
                        WHEN p.Stock <= p.LowStockThreshold THEN 2
                        ELSE 3
                    END,
                    p.Stock ASC";

            return await connection.QueryAsync<StockLevelReportDto>(sql);
        }

        public async Task<IEnumerable<RevenueByPaymentMethodDto>> GetRevenueByPaymentMethodAsync(DateTime? startDate, DateTime? endDate)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                WITH PaymentStats AS (
                    SELECT
                        PaymentMethod,
                        COUNT(*) as OrderCount,
                        SUM(TotalAmount) as TotalRevenue
                    FROM Orders
                    WHERE PaymentStatus = 'Paid'
                        AND (@StartDate::date IS NULL OR DATE(OrderDate) >= @StartDate::date)
                        AND (@EndDate::date IS NULL OR DATE(OrderDate) <= @EndDate::date)
                    GROUP BY PaymentMethod
                ),
                TotalRevenueCalc AS (
                    SELECT SUM(TotalRevenue) as Total FROM PaymentStats
                )
                SELECT
                    ps.PaymentMethod,
                    ps.OrderCount,
                    ps.TotalRevenue,
                    ROUND((ps.TotalRevenue / NULLIF(tr.Total, 0) * 100), 2) as Percentage
                FROM PaymentStats ps
                CROSS JOIN TotalRevenueCalc tr
                ORDER BY ps.TotalRevenue DESC";

            return await connection.QueryAsync<RevenueByPaymentMethodDto>(sql, new { StartDate = startDate, EndDate = endDate });
        }
    }
}
