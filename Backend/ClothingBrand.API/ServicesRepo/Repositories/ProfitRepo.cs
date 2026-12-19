using System.Data;
using System.Globalization;
using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    /// <summary>
    /// Cost prices and profit. All amounts are before GST: GST collected is the government's.
    ///
    /// A sale counts once the order is paid or delivered and not cancelled, on the day it was placed
    /// (India time). Its sales are the items' value before GST, plus the delivery charge, less the
    /// discount and less what was refunded for returned items (on the order's day, so the views add up).
    /// Its cost is each line's cost price when it was sold. Returned goods are food and are not put
    /// back in stock, so their cost stays a cost.
    /// </summary>
    public class ProfitRepo : IProfit
    {
        private static readonly Guid Guest = new("00000000-0000-0000-0000-000000000001");
        private const decimal MaxCost = 99_999_999.99m;

        // Orders.OrderDate is written by the database clock, in the server's time zone (UTC on the
        // hosted database, India on a local one); this turns it into the shop's day either way.
        private const string OrderDay = "((o.OrderDate AT TIME ZONE current_setting('TimeZone')) AT TIME ZONE 'Asia/Kolkata')::date";
        private const string Counted = "o.Status <> 'Cancelled' AND (o.PaymentStatus IN ('Paid', 'Refunded', 'Partially Refunded') OR o.Status = 'Delivered')";

        // The orders that count in @from..@to, and their lines with their share of the order's discount
        // and what was refunded for them. Discount is shared out by each line's value with GST.
        private const string Lines = @"
            WITH o AS (
                SELECT o.*, " + OrderDay + @" AS Day FROM Orders o
                WHERE " + Counted + @" AND " + OrderDay + @" BETWEEN @from::date AND @to::date
            ),
            ret AS (
                SELECT rri.OrderItemId, SUM(rri.Quantity) AS Qty, SUM(rri.Quantity * rri.UnitPrice) AS Value
                FROM ReturnRequestItems rri JOIN ReturnRequests rr ON rr.Id = rri.ReturnRequestId AND rr.Status = 'Refunded'
                GROUP BY rri.OrderItemId
            ),
            l AS (
                SELECT oi.OrderId, oi.ProductId, oi.ProductName, NULLIF(btrim(oi.Size), '') AS Pack, oi.Quantity,
                       oi.TaxableAmount, oi.UnitCost, o.Day,
                       COALESCE(o.DiscountAmount * (oi.TaxableAmount + oi.TaxAmount)
                                / NULLIF(SUM(oi.TaxableAmount + oi.TaxAmount) OVER (PARTITION BY oi.OrderId), 0), 0) AS DiscountShare,
                       LEAST(COALESCE(ret.Qty, 0), oi.Quantity) AS QtyReturned, COALESCE(ret.Value, 0) AS Returned
                FROM OrderItems oi JOIN o ON o.Id = oi.OrderId
                LEFT JOIN ret ON ret.OrderItemId = oi.Id
            )";

        private readonly DapperContext _context;

        public ProfitRepo(DapperContext context)
        {
            _context = context;
        }

        // ------------------------------------------------------------------ cost prices

        public async Task<List<ProductCostRowDto>> GetCostsAsync(Guid? productId)
        {
            using var connection = _context.CreateConnection();
            return (await connection.QueryAsync<ProductCostRowDto>(@"
                SELECT p.Id AS ProductId, p.Name AS Product, p.Sku, c.Name AS Category,
                       CASE WHEN c.pricing_mode = 'per_measure' THEN COALESCE(NULLIF(c.unit_label, ''), 'kg') END AS Unit,
                       COALESCE(p.IsActive, FALSE) AS IsActive,
                       COALESCE(s.Name, '') AS Pack,
                       CASE WHEN s.Id IS NOT NULL AND s.Price > 0 THEN s.Price ELSE p.Price END AS Price,
                       pc.UnitCost AS Cost, pc.UpdatedAt
                FROM Products p
                LEFT JOIN Categories c ON c.Id = p.CategoryId
                LEFT JOIN ProductSizes s ON s.ProductId = p.Id
                LEFT JOIN ProductCosts pc ON pc.ProductId = p.Id AND pc.Pack = COALESCE(s.Name, '')
                WHERE @productId::uuid IS NULL OR p.Id = @productId
                ORDER BY COALESCE(p.IsActive, FALSE) DESC, lower(p.Name), p.Id, s.DisplayOrder, s.Name", new { productId })).ToList();
        }

        public async Task<int> SaveCostsAsync(List<ProductCostSaveDto> costs, Guid userId)
        {
            if (costs == null || costs.Count == 0) return 0;
            if (costs.Count > 5000) throw new ProfitProblem("Save at most 5000 costs at a time.");
            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();
            var packs = await PacksAsync(connection, transaction, costs.Select(c => c.ProductId).Distinct().ToArray());
            foreach (var c in costs)
                await SaveOneAsync(connection, transaction, packs, c.ProductId, c.Pack, c.Cost, userId);
            transaction.Commit();
            return costs.Count;
        }

        public async Task SaveProductCostsAsync(Guid productId, ProductCostsDto costs, Guid userId)
        {
            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();
            var packs = await PacksAsync(connection, transaction, [productId]);
            if (!packs.ContainsKey(productId)) throw new ProfitProblem("That product was not found.", 404);
            // Costs of packs that are gone, or of the product itself once it has packs, no longer apply.
            await connection.ExecuteAsync("DELETE FROM ProductCosts WHERE ProductId = @productId", new { productId }, transaction);
            if (packs[productId].Count == 0)
                await SaveOneAsync(connection, transaction, packs, productId, "", costs?.Cost, userId);
            foreach (var p in costs?.Packs ?? new())
                await SaveOneAsync(connection, transaction, packs, productId, p.Pack, p.Cost, userId);
            transaction.Commit();
        }

        /// <summary>For each product asked about, its pack names. A product that is not found is missing from the result.</summary>
        private static async Task<Dictionary<Guid, HashSet<string>>> PacksAsync(IDbConnection connection, IDbTransaction transaction, Guid[] ids)
        {
            var rows = await connection.QueryAsync<(Guid Id, string? Pack)>(@"
                SELECT p.Id, s.Name FROM Products p LEFT JOIN ProductSizes s ON s.ProductId = p.Id WHERE p.Id = ANY(@ids)", new { ids }, transaction);
            return rows.GroupBy(r => r.Id).ToDictionary(g => g.Key, g => g.Where(r => r.Pack != null).Select(r => r.Pack!).ToHashSet());
        }

        private static async Task SaveOneAsync(IDbConnection connection, IDbTransaction transaction,
            Dictionary<Guid, HashSet<string>> packs, Guid productId, string? packName, decimal? cost, Guid userId)
        {
            if (!packs.TryGetValue(productId, out var names)) throw new ProfitProblem("One of these products no longer exists. Reload the page.", 404);
            var pack = (packName ?? "").Trim();
            if (pack.Length > 0 ? !names.Contains(pack) : names.Count > 0)
                throw new ProfitProblem(pack.Length > 0
                    ? $"The pack \"{pack}\" no longer exists. Reload the page."
                    : "This product is sold in packs, so each pack has its own cost. Reload the page.", 409);
            if (cost == null)
            {
                await connection.ExecuteAsync("DELETE FROM ProductCosts WHERE ProductId = @productId AND Pack = @pack", new { productId, pack }, transaction);
                return;
            }
            if (cost < 0) throw new ProfitProblem("A cost price cannot be below zero.");
            if (decimal.Round(cost.Value, 2) != cost) throw new ProfitProblem("Enter cost prices with at most two decimals.");
            if (cost > MaxCost) throw new ProfitProblem("That cost price is too large.");
            await connection.ExecuteAsync(@"
                INSERT INTO ProductCosts (ProductId, Pack, UnitCost, UpdatedBy, UpdatedAt)
                VALUES (@productId, @pack, @cost, @userId, (NOW() AT TIME ZONE 'UTC'))
                ON CONFLICT (ProductId, Pack) DO UPDATE SET UnitCost = EXCLUDED.UnitCost, UpdatedBy = EXCLUDED.UpdatedBy, UpdatedAt = EXCLUDED.UpdatedAt
                WHERE ProductCosts.UnitCost IS DISTINCT FROM EXCLUDED.UnitCost",
                new { productId, pack, cost, userId = userId == Guid.Empty ? (Guid?)null : userId }, transaction);
        }

        public async Task<int> FillMissingCostsAsync()
        {
            using var connection = _context.CreateConnection();
            return await connection.ExecuteAsync(@"
                UPDATE OrderItems oi SET UnitCost = c.UnitCost
                FROM ProductCosts c
                WHERE oi.UnitCost IS NULL AND c.ProductId = oi.ProductId AND c.Pack = COALESCE(btrim(oi.Size), '')");
        }

        public async Task SetStockCategoriesAsync(List<StockCategoryDto> categories)
        {
            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();
            foreach (var c in categories ?? new())
                await connection.ExecuteAsync("UPDATE ExpenseCategories SET IsStockPurchase = @IsStockPurchase WHERE Id = @Id", c, transaction);
            transaction.Commit();
        }

        // ------------------------------------------------------------------ profit and loss

        public async Task<ProfitLossDto> GetProfitLossAsync(string? fromText, string? toText, string? basisText)
        {
            var (from, to) = Range(fromText, toText);
            var basis = (basisText ?? "cost").Trim().ToLowerInvariant() == "purchases" ? "purchases" : "cost";
            // The trend: twelve months up to the end of the period.
            var trendFrom = new DateOnly(to.Year, to.Month, 1).AddMonths(-11);
            var p = new { from = Ds(from), to = Ds(to) };
            var t = new { from = Ds(trendFrom), to = Ds(to) };

            using var connection = _context.CreateConnection();
            using var grid = await connection.QueryMultipleAsync(Lines + @"
                SELECT (SELECT COUNT(*) FROM o)::int AS Orders,
                       COALESCE((SELECT SUM(ShippingCost) FROM o), 0) AS DeliveryCharges,
                       COALESCE((SELECT SUM(DiscountAmount) FROM o), 0) AS Discounts,
                       COALESCE((SELECT SUM(Tax) FROM o), 0) AS GstCollected,
                       COALESCE((SELECT SUM(TaxableAmount) FROM l), 0) AS ItemSales,
                       COALESCE((SELECT SUM(Returned) FROM l), 0) AS Returns,
                       COALESCE((SELECT SUM(UnitCost * Quantity) FROM l WHERE UnitCost IS NOT NULL), 0) AS CostOfSales,
                       COALESCE((SELECT SUM(Quantity) FROM l WHERE UnitCost IS NULL), 0)::int AS UnitsWithoutCost,
                       COALESCE((SELECT SUM(TaxableAmount) FROM l WHERE UnitCost IS NULL), 0) AS SalesWithoutCost;
                SELECT c.Id, c.Name, c.IsStockPurchase, COALESCE(SUM(e.Amount), 0) AS Amount
                FROM ExpenseCategories c
                LEFT JOIN Expenses e ON e.CategoryId = c.Id AND e.VoidedAt IS NULL AND e.ExpenseDate BETWEEN @from::date AND @to::date
                GROUP BY c.Id, c.Name, c.IsStockPurchase
                ORDER BY Amount DESC, lower(c.Name);
                SELECT COALESCE(SUM(TotalEarning), 0) FROM DeliveryEarnings
                WHERE (CreatedAt + interval '330 minutes')::date BETWEEN @from::date AND @to::date;
                SELECT COUNT(*)::int FROM OrderItems oi JOIN ProductCosts c ON c.ProductId = oi.ProductId AND c.Pack = COALESCE(btrim(oi.Size), '')
                WHERE oi.UnitCost IS NULL;", p);

            var r = await grid.ReadSingleAsync<ProfitLossDto>();
            var categories = (await grid.ReadAsync<ProfitLineDto>()).ToList();
            r.DeliveryPay = await grid.ReadSingleAsync<decimal>();
            r.FillableLines = await grid.ReadSingleAsync<int>();

            r.From = p.from;
            r.To = p.to;
            r.Basis = basis;
            r.Categories = categories;
            r.Expenses = categories.Where(c => !c.IsStockPurchase && c.Amount > 0).ToList();
            r.StockBought = categories.Where(c => c.IsStockPurchase).Sum(c => c.Amount);
            r.RunningExpenses = r.Expenses.Sum(c => c.Amount);
            Finish(r);

            r.Trend = await TrendAsync(connection, t, basis, trendFrom, to);
            return r;
        }

        private static void Finish(ProfitLossDto r)
        {
            r.NetSales = r.ItemSales + r.DeliveryCharges - r.Discounts - r.Returns;
            r.StockCost = r.Basis == "purchases" ? r.StockBought : r.CostOfSales;
            r.GrossProfit = r.NetSales - r.StockCost;
            r.TotalExpenses = r.RunningExpenses + r.DeliveryPay;
            r.NetProfit = r.GrossProfit - r.TotalExpenses;
        }

        private static async Task<List<ProfitMonthDto>> TrendAsync(IDbConnection connection, object range, string basis, DateOnly from, DateOnly to)
        {
            using var grid = await connection.QueryMultipleAsync(Lines + @"
                SELECT to_char(Day, 'YYYY-MM') AS Month, COUNT(*)::int AS Orders,
                       SUM(ShippingCost) AS Delivery, SUM(DiscountAmount) AS Discounts
                FROM o GROUP BY 1;
                " + Lines + @"
                SELECT to_char(Day, 'YYYY-MM') AS Month, SUM(TaxableAmount) AS Items, SUM(Returned) AS Returns,
                       COALESCE(SUM(UnitCost * Quantity), 0) AS Cost
                FROM l GROUP BY 1;
                SELECT to_char(e.ExpenseDate, 'YYYY-MM') AS Month, c.IsStockPurchase AS Stock, SUM(e.Amount) AS Amount
                FROM Expenses e JOIN ExpenseCategories c ON c.Id = e.CategoryId
                WHERE e.VoidedAt IS NULL AND e.ExpenseDate BETWEEN @from::date AND @to::date
                GROUP BY 1, 2;
                SELECT to_char((CreatedAt + interval '330 minutes')::date, 'YYYY-MM') AS Month, SUM(TotalEarning) AS Amount
                FROM DeliveryEarnings
                WHERE (CreatedAt + interval '330 minutes')::date BETWEEN @from::date AND @to::date
                GROUP BY 1;", range);
            var orders = (await grid.ReadAsync<(string Month, int Orders, decimal Delivery, decimal Discounts)>()).ToDictionary(x => x.Month);
            var lines = (await grid.ReadAsync<(string Month, decimal Items, decimal Returns, decimal Cost)>()).ToDictionary(x => x.Month);
            var spent = (await grid.ReadAsync<(string Month, bool Stock, decimal Amount)>()).ToList();
            var riders = (await grid.ReadAsync<(string Month, decimal Amount)>()).ToDictionary(x => x.Month, x => x.Amount);

            var months = new List<ProfitMonthDto>();
            for (var m = new DateOnly(from.Year, from.Month, 1); m <= to; m = m.AddMonths(1))
            {
                var key = m.ToString("yyyy-MM", CultureInfo.InvariantCulture);
                orders.TryGetValue(key, out var o);
                lines.TryGetValue(key, out var l);
                var r = new ProfitLossDto
                {
                    Basis = basis, Orders = o.Orders, ItemSales = l.Items, DeliveryCharges = o.Delivery, Discounts = o.Discounts,
                    Returns = l.Returns, CostOfSales = l.Cost,
                    StockBought = spent.Where(s => s.Month == key && s.Stock).Sum(s => s.Amount),
                    RunningExpenses = spent.Where(s => s.Month == key && !s.Stock).Sum(s => s.Amount),
                    DeliveryPay = riders.GetValueOrDefault(key)
                };
                Finish(r);
                months.Add(new ProfitMonthDto
                {
                    Month = key, Orders = r.Orders, NetSales = r.NetSales, StockCost = r.StockCost, GrossProfit = r.GrossProfit,
                    Expenses = r.TotalExpenses, NetProfit = r.NetProfit
                });
            }
            return months;
        }

        // ------------------------------------------------------------------ by product

        public async Task<ProductProfitReportDto> GetProductProfitAsync(string? fromText, string? toText)
        {
            var (from, to) = Range(fromText, toText);
            using var connection = _context.CreateConnection();
            var rows = (await connection.QueryAsync<ProductProfitDto>(Lines + @"
                SELECT l.ProductId, MAX(l.ProductName) AS Product, l.Pack, MAX(c.Name) AS Category,
                       SUM(l.Quantity)::int AS Units, SUM(l.QtyReturned)::int AS UnitsReturned,
                       SUM(l.TaxableAmount - l.DiscountShare - l.Returned) AS Sales,
                       COALESCE(SUM(l.UnitCost * l.Quantity), 0) AS Cost,
                       COALESCE(SUM(l.Quantity) FILTER (WHERE l.UnitCost IS NULL), 0)::int AS UnitsWithoutCost
                FROM l
                LEFT JOIN Products p ON p.Id = l.ProductId
                LEFT JOIN Categories c ON c.Id = p.CategoryId
                GROUP BY l.ProductId, l.Pack
                ORDER BY Sales DESC", new { from = Ds(from), to = Ds(to) })).ToList();
            foreach (var r in rows)
            {
                r.Sales = Math.Round(r.Sales, 2);
                r.Profit = r.Sales - r.Cost;
            }
            return new ProductProfitReportDto { From = Ds(from), To = Ds(to), Rows = rows };
        }

        // ------------------------------------------------------------------ by order

        private const string OrderRows = @",
            per AS (
                SELECT o.Id AS OrderId, o.OrderNumber, to_char(o.Day, 'YYYY-MM-DD') AS Day, o.Source, o.Status,
                       CASE WHEN o.CustomerId = @guest THEN a.FullName
                            ELSE COALESCE(NULLIF(btrim(COALESCE(u.FirstName, '') || ' ' || COALESCE(u.LastName, '')), ''), a.FullName) END AS Customer,
                       COALESCE(x.Items, 0) AS ItemSales, COALESCE(o.ShippingCost, 0) AS Delivery, COALESCE(o.DiscountAmount, 0) AS Discount,
                       COALESCE(x.Returned, 0) AS Returns,
                       COALESCE(x.Items, 0) + COALESCE(o.ShippingCost, 0) - COALESCE(o.DiscountAmount, 0) - COALESCE(x.Returned, 0) AS NetSales,
                       COALESCE(x.Cost, 0) AS Cost, COALESCE(x.NoCost, 0)::int AS UnitsWithoutCost,
                       o.OrderDate
                FROM o
                LEFT JOIN (SELECT OrderId, SUM(TaxableAmount) AS Items, SUM(Returned) AS Returned,
                                  COALESCE(SUM(UnitCost * Quantity), 0) AS Cost,
                                  SUM(Quantity) FILTER (WHERE UnitCost IS NULL) AS NoCost
                           FROM l GROUP BY OrderId) x ON x.OrderId = o.Id
                LEFT JOIN Users u ON u.Id = o.CustomerId
                LEFT JOIN Addresses a ON a.Id = o.ShippingAddressId
                WHERE @source::text IS NULL OR o.Source = @source
            )";

        public async Task<OrderProfitPageDto> GetOrderProfitAsync(string? fromText, string? toText, string? source, string? sort, int page, int pageSize)
        {
            var (from, to) = Range(fromText, toText);
            page = Math.Max(page, 1);
            pageSize = Math.Clamp(pageSize, 1, 5000);
            var src = source is "Online" or "Store" ? source : null;
            var order = sort switch
            {
                "low" => "NetSales - Cost ASC, OrderDate DESC",
                "high" => "NetSales - Cost DESC, OrderDate DESC",
                _ => "OrderDate DESC"
            };
            using var connection = _context.CreateConnection();
            using var grid = await connection.QueryMultipleAsync(Lines + OrderRows + @"
                SELECT COUNT(*)::int AS Total, COALESCE(SUM(NetSales), 0) AS NetSales, COALESCE(SUM(Cost), 0) AS Cost,
                       COUNT(*) FILTER (WHERE UnitsWithoutCost = 0 AND NetSales - Cost < 0)::int AS LossMaking
                FROM per;
                " + Lines + OrderRows + @"
                SELECT *, NetSales - Cost AS Profit FROM per ORDER BY " + order + @" LIMIT @take OFFSET @skip;",
                new { from = Ds(from), to = Ds(to), guest = Guest, source = src, take = pageSize, skip = (page - 1) * pageSize });
            var result = await grid.ReadSingleAsync<OrderProfitPageDto>();
            result.Items = (await grid.ReadAsync<OrderProfitDto>()).ToList();
            result.Profit = result.NetSales - result.Cost;
            result.From = Ds(from);
            result.To = Ds(to);
            return result;
        }

        public async Task<OrderProfitDetailDto?> GetOrderProfitAsync(Guid orderId)
        {
            using var connection = _context.CreateConnection();
            // The same sums as the report, for this one order whatever its day.
            var sql = Lines.Replace("AND " + OrderDay + " BETWEEN @from::date AND @to::date", "AND o.Id = @orderId")
                           .Replace("WHERE " + Counted, "WHERE TRUE");
            using var grid = await connection.QueryMultipleAsync(sql + OrderRows + @"
                SELECT *, NetSales - Cost AS Profit FROM per;
                " + sql + @"
                SELECT ProductName AS Product, Pack, Quantity, TaxableAmount - DiscountShare - Returned AS Sales, UnitCost,
                       CASE WHEN UnitCost IS NULL THEN NULL ELSE TaxableAmount - DiscountShare - Returned - UnitCost * Quantity END AS Profit
                FROM l ORDER BY ProductName, Pack;
                SELECT " + Counted + " FROM Orders o WHERE o.Id = @orderId;",
                new { orderId, guest = Guest, source = (string?)null });
            var detail = await grid.ReadSingleOrDefaultAsync<OrderProfitDetailDto>();
            if (detail == null) return null;
            detail.Lines = (await grid.ReadAsync<OrderProfitLineDto>()).ToList();
            foreach (var line in detail.Lines)
            {
                line.Sales = Math.Round(line.Sales, 2);
                if (line.Profit is decimal profit) line.Profit = Math.Round(profit, 2);
            }
            detail.Counted = await grid.ReadSingleAsync<bool>();
            return detail;
        }

        // ------------------------------------------------------------------ helpers

        /// <summary>The shop's day: it sells in India.</summary>
        private static DateOnly Today => DateOnly.FromDateTime(DateTime.UtcNow.AddMinutes(330));

        private static string Ds(DateOnly day) => day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

        private static (DateOnly From, DateOnly To) Range(string? from, string? to)
        {
            var end = Day(to, "end date") ?? Today;
            var start = Day(from, "start date") ?? new DateOnly(end.Year, end.Month, 1);
            if (start > end) throw new ProfitProblem("The start date is after the end date.");
            if (end.DayNumber - start.DayNumber + 1 > 400) throw new ProfitProblem("Choose at most one year at a time.");
            return (start, end);
        }

        private static DateOnly? Day(string? text, string what)
        {
            if (string.IsNullOrWhiteSpace(text)) return null;
            return DateOnly.TryParseExact(text.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var day)
                ? day : throw new ProfitProblem($"Choose a valid {what}.");
        }
    }
}
