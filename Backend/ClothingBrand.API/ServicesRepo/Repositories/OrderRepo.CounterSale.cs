using System.Data;
using System.Globalization;
using System.Text.RegularExpressions;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;
using Npgsql;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    /// <summary>
    /// Counter sales: an admin bills a customer who came to the store. The sale is an order like
    /// any other, priced, taxed and taken from stock exactly as checkout does, with Source = 'Store'.
    /// The customer takes the goods away, so it is Delivered at once; "Pay later" leaves it unpaid
    /// until the admin marks the payment received.
    /// </summary>
    public partial class OrderRepo
    {
        private static readonly string[] CounterMethods = ["Cash", "UPI", "Card", "Bank", "PayLater"];

        public async Task<CounterSaleStatusDto> GetCounterSaleStatusAsync(Guid userId)
        {
            using var connection = _context.CreateConnection();
            // The Super Admin gives Counter Sale under Menu Access, like any other menu. The same rule as the admin menu: an admin with no saved menu access sees the default menus.
            var access = (await connection.QueryAsync<(string MenuKey, bool HasAccess)>(
                "SELECT MenuKey, HasAccess FROM MenuAccess WHERE UserId = @userId", new { userId })).ToList();
            return new CounterSaleStatusDto
            {
                Allowed = access.Count == 0 || access.Any(a => a.MenuKey == "counter-sale" && a.HasAccess)
            };
        }

        public async Task<List<CounterProductDto>> GetCounterProductsAsync()
        {
            using var connection = _context.CreateConnection();
            using var grid = await connection.QueryMultipleAsync(@"
                SELECT p.Id, p.Name, p.Sku, c.Name AS Category,
                       (SELECT i.ImageUrl FROM ProductImages i WHERE i.ProductId = p.Id ORDER BY i.IsPrimary DESC, i.DisplayOrder LIMIT 1) AS ImageUrl,
                       p.Price, COALESCE(p.Stock, 0) AS Stock,
                       CASE WHEN COALESCE(p.IsTaxable, TRUE) THEN COALESCE(tc.RatePercent, 0) ELSE 0 END AS TaxRate
                FROM Products p
                LEFT JOIN Categories c ON c.Id = p.CategoryId
                LEFT JOIN TaxClasses tc ON tc.Id = p.TaxClassId AND tc.IsActive = TRUE
                WHERE p.IsActive = TRUE
                ORDER BY p.Name;
                SELECT s.ProductId, s.Name, s.Price, s.Stock
                FROM ProductSizes s JOIN Products p ON p.Id = s.ProductId AND p.IsActive = TRUE
                ORDER BY s.ProductId, s.DisplayOrder, s.Name;");
            var products = (await grid.ReadAsync<CounterProductDto>()).ToList();
            var packs = (await grid.ReadAsync<(Guid ProductId, string Name, decimal Price, int Stock)>()).ToLookup(p => p.ProductId);
            foreach (var product in products)
            {
                // A pack without its own price sells at the product's price, as at checkout.
                product.Packs = packs[product.Id]
                    .Select(p => new CounterPackDto { Name = p.Name, Price = p.Price > 0 ? p.Price : product.Price, Stock = p.Stock })
                    .ToList();
            }
            return products;
        }

        public async Task<CounterQuoteDto> QuoteCounterSaleAsync(CounterSaleDto sale)
        {
            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();
            var (quote, _) = await PriceCounterSaleAsync(connection, transaction, sale);
            transaction.Commit();
            return quote;
        }

        public async Task<CounterSaleResultDto> CreateCounterSaleAsync(CounterSaleDto sale, Guid userId)
        {
            var method = CounterMethods.FirstOrDefault(m => m.Equals((sale.PaymentMethod ?? "").Trim(), StringComparison.OrdinalIgnoreCase))
                ?? throw new CounterSaleProblem("Choose how the customer paid: cash, UPI, card, bank transfer or pay later.");
            var name = Clip(sale.CustomerName, 200, "The customer's name");
            var phone = PhoneDigits(sale.CustomerPhone);
            var email = Clip(sale.CustomerEmail, 150, "The email");
            if (email != null && !CounterEmail().IsMatch(email)) throw new CounterSaleProblem("Enter an email like name@example.com, or leave it empty.");
            if (method == "PayLater" && (name == null || phone == null))
                throw new CounterSaleProblem("For pay later, enter the customer's name and phone, so you know who owes it.");
            var reference = method is "Cash" or "PayLater" ? null : Clip(sale.PaymentReference, 100, "The payment reference");
            var notes = Clip(sale.Notes, 500, "The note");
            var key = sale.Key ?? Guid.NewGuid();

            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            var existing = await connection.QueryFirstOrDefaultAsync<(Guid Id, string OrderNumber, decimal TotalAmount)?>(
                "SELECT Id, OrderNumber, TotalAmount FROM Orders WHERE SaleKey = @key", new { key }, transaction);
            if (existing is { } already)
            {
                transaction.Commit();
                return new CounterSaleResultDto { OrderId = already.Id, OrderNumber = already.OrderNumber, Total = already.TotalAmount, Duplicate = true };
            }

            var (quote, snapshots) = await PriceCounterSaleAsync(connection, transaction, sale);
            if (quote.Problems.Count > 0) throw new CounterSaleProblem(string.Join(" ", quote.Problems));

            decimal? received = null;
            if (method == "Cash" && sale.AmountReceived is decimal cash && cash > 0)
            {
                if (cash < quote.Total) throw new CounterSaleProblem($"The cash received is less than the bill of {Rupee(quote.Total)}.");
                if (cash > 10_000_000m) throw new CounterSaleProblem("The cash received is too large.");
                received = Math.Round(cash, 2);
            }

            await EnsureGuestUserExistsAsync(connection, transaction);
            var merchantState = await GetMerchantStateAsync(connection, transaction);
            var orderId = Guid.NewGuid();
            var orderNumber = GenerateOrderNumber();
            var now = DateTime.UtcNow;

            // An order needs an address; a counter sale's is the shop itself.
            var addressId = Guid.NewGuid();
            await connection.ExecuteAsync(@"
                INSERT INTO Addresses (Id, UserId, FullName, PhoneNumber, AddressLine1, City, State, PostalCode, Country, AddressType)
                VALUES (@Id, @UserId, @FullName, @PhoneNumber, 'Bought at the store', 'Store', @State, '', 'India', 'Store')", new
            {
                Id = addressId, UserId = SystemGuestUserId, FullName = name ?? "Walk-in customer", PhoneNumber = phone ?? "", State = merchantState ?? ""
            }, transaction);

            // The [GUEST:email|phone] tag is how guest orders keep their contact details; the order lists read it.
            var orderNotes = $"[GUEST:{email}|{phone}]" + (notes == null ? "" : " " + notes);
            try
            {
                await connection.ExecuteAsync(@"
                    INSERT INTO Orders
                    (Id, OrderNumber, CustomerId, SubTotal, Tax, ShippingCost, TotalAmount, Status, PaymentStatus, PaymentMethod,
                     PaymentTransactionId, ShippingAddressId, Notes, ConfirmedAt, ProcessingAt, DeliveredAt, DiscountAmount,
                     Source, SoldBy, AmountReceived, SaleKey)
                    VALUES
                    (@Id, @OrderNumber, @CustomerId, @SubTotal, @Tax, 0, @Total, 'Delivered', @PaymentStatus, @PaymentMethod,
                     @Reference, @AddressId, @Notes, @Now, @Now, @Now, @Discount,
                     'Store', @SoldBy, @Received, @Key)", new
                {
                    Id = orderId, OrderNumber = orderNumber, CustomerId = SystemGuestUserId, quote.SubTotal, quote.Tax, quote.Total,
                    PaymentStatus = method == "PayLater" ? "Pending" : "Paid", PaymentMethod = method, Reference = reference,
                    AddressId = addressId, Notes = orderNotes, Now = now, quote.Discount,
                    SoldBy = userId == Guid.Empty ? (Guid?)null : userId, Received = received, Key = key
                }, transaction);
            }
            catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation && ex.ConstraintName == "ux_orders_salekey")
            {
                // The same bill was completed twice at the same moment; the other one was saved.
                transaction.Rollback();
                var saved = await connection.QuerySingleAsync<(Guid Id, string OrderNumber, decimal TotalAmount)>(
                    "SELECT Id, OrderNumber, TotalAmount FROM Orders WHERE SaleKey = @key", new { key });
                return new CounterSaleResultDto { OrderId = saved.Id, OrderNumber = saved.OrderNumber, Total = saved.TotalAmount, Duplicate = true };
            }

            for (var i = 0; i < quote.Lines.Count; i++)
            {
                var line = quote.Lines[i];
                var snap = snapshots[i];
                var sku = await connection.ExecuteScalarAsync<string>("SELECT Sku FROM Products WHERE Id = @Id", new { Id = line.ProductId }, transaction);
                await connection.ExecuteAsync(@"
                    INSERT INTO OrderItems
                    (Id, OrderId, ProductId, ProductName, SKU, Quantity, UnitPrice, TotalPrice,
                     TaxableAmount, TaxRate, CgstAmount, SgstAmount, IgstAmount, TaxAmount, HsnCode, Size, Color)
                    VALUES
                    (@Id, @OrderId, @ProductId, @ProductName, @SKU, @Quantity, @UnitPrice, @TotalPrice,
                     @TaxableAmount, @TaxRate, @CgstAmount, @SgstAmount, @IgstAmount, @TaxAmount, @HsnCode, @Size, NULL)", new
                {
                    Id = Guid.NewGuid(), OrderId = orderId, line.ProductId, ProductName = line.Name, SKU = sku, line.Quantity,
                    snap.UnitPrice, TotalPrice = snap.UnitPrice * line.Quantity,
                    snap.Result.TaxableAmount, snap.Result.TaxRate, snap.Result.CgstAmount, snap.Result.SgstAmount,
                    snap.Result.IgstAmount, snap.Result.TaxAmount, snap.HsnCode, line.Size
                }, transaction);

                // Taken from stock as checkout does. The stock was checked above; these guard against a sale at the same moment.
                if (await connection.ExecuteAsync("UPDATE Products SET Stock = Stock - @Quantity WHERE Id = @ProductId AND Stock >= @Quantity",
                        new { line.Quantity, line.ProductId }, transaction) == 0)
                    throw new CounterSaleProblem($"{line.Name} just ran out of stock. Check the bill and try again.");
                if (line.Size != null && await connection.ExecuteAsync(
                        "UPDATE ProductSizes SET Stock = Stock - @Quantity WHERE ProductId = @ProductId AND Name = @Size AND Stock >= @Quantity",
                        new { line.Quantity, line.ProductId, line.Size }, transaction) == 0)
                    throw new CounterSaleProblem($"{line.Name} ({line.Size}) just ran out of stock. Check the bill and try again.");
            }

            transaction.Commit();
            _logger.LogInformation("Counter sale {OrderNumber} for {Total} by {UserId}", orderNumber, quote.Total, userId);
            return new CounterSaleResultDto { OrderId = orderId, OrderNumber = orderNumber, Total = quote.Total };
        }

        /// <summary>
        /// Prices a bill the way checkout does: the server's price for each product or pack, GST from the
        /// product's tax class (the customer is in the shop, so it is the shop's own state), and the discount
        /// taken off the total as a promo code is. Anything that stops the sale is listed in Problems.
        /// </summary>
        private async Task<(CounterQuoteDto Quote, List<OrderLineTaxSnapshot> Snapshots)> PriceCounterSaleAsync(
            IDbConnection connection, IDbTransaction transaction, CounterSaleDto sale)
        {
            var quote = new CounterQuoteDto();
            var snapshots = new List<OrderLineTaxSnapshot>();
            var items = sale.Items ?? new();
            if (items.Count == 0) quote.Problems.Add("Add at least one product to the bill.");
            if (items.Count > 200) quote.Problems.Add("A bill can have up to 200 lines.");

            var merchantState = await GetMerchantStateAsync(connection, transaction);
            var ids = items.Select(i => i.ProductId).Distinct().ToArray();
            var products = (await connection.QueryAsync<(Guid Id, string Name, bool IsActive, int Stock)>(
                "SELECT Id, Name, COALESCE(IsActive, FALSE), COALESCE(Stock, 0) FROM Products WHERE Id = ANY(@ids)", new { ids }, transaction))
                .ToDictionary(p => p.Id);
            var packs = (await connection.QueryAsync<(Guid ProductId, string Name, int Stock)>(
                "SELECT ProductId, Name, Stock FROM ProductSizes WHERE ProductId = ANY(@ids)", new { ids }, transaction)).ToList();
            // The same product can be on two lines (two packs); stock is checked on what the whole bill takes.
            var wantProduct = items.GroupBy(i => i.ProductId).ToDictionary(g => g.Key, g => g.Sum(i => Math.Max(i.Quantity, 0)));
            var wantPack = items.Where(i => !string.IsNullOrWhiteSpace(i.Size))
                .GroupBy(i => (i.ProductId, Size: i.Size!.Trim())).ToDictionary(g => g.Key, g => g.Sum(i => Math.Max(i.Quantity, 0)));

            foreach (var item in items)
            {
                var line = new CounterQuoteLineDto { ProductId = item.ProductId, Quantity = item.Quantity, Size = string.IsNullOrWhiteSpace(item.Size) ? null : item.Size.Trim() };
                quote.Lines.Add(line);
                if (!products.TryGetValue(item.ProductId, out var product))
                {
                    line.Name = "Unknown product";
                    line.Problem = "This product no longer exists. Remove it from the bill.";
                }
                else
                {
                    line.Name = product.Name;
                    var productPacks = packs.Where(p => p.ProductId == item.ProductId).ToList();
                    var available = product.Stock;
                    if (!product.IsActive) line.Problem = $"{product.Name} is not for sale any more.";
                    else if (item.Quantity < 1 || item.Quantity > 1000) line.Problem = $"Enter a quantity from 1 to 1000 for {product.Name}.";
                    else if (productPacks.Count > 0 && line.Size == null) line.Problem = $"Choose a pack for {product.Name}.";
                    else if (productPacks.Count > 0 && productPacks.All(p => p.Name != line.Size)) line.Problem = $"{product.Name} is no longer sold as {line.Size}.";
                    else
                    {
                        if (productPacks.Count == 0) line.Size = null;
                        if (line.Size != null) available = Math.Min(available, productPacks.First(p => p.Name == line.Size).Stock);
                        var takenOfProduct = wantProduct[item.ProductId];
                        var takenOfPack = line.Size != null ? wantPack[(item.ProductId, line.Size)] : takenOfProduct;
                        if (takenOfProduct > product.Stock || (line.Size != null && takenOfPack > available))
                            line.Problem = available <= 0 ? $"{product.Name}{Pack(line.Size)} is out of stock." : $"Only {available} of {product.Name}{Pack(line.Size)} left.";
                    }
                    line.Available = Math.Max(available, 0);
                }

                var unitPrice = products.ContainsKey(item.ProductId)
                    ? await GetServerUnitPriceAsync(connection, transaction, item.ProductId, line.Size) : 0m;
                var taxInfo = await GetProductTaxInfoAsync(connection, transaction, item.ProductId);
                var quantity = Math.Clamp(item.Quantity, 0, 1000);
                var result = TaxCalculator.Calculate(unitPrice, quantity, taxInfo.RatePercent, taxInfo.IsTaxable, merchantState, merchantState);
                snapshots.Add(new OrderLineTaxSnapshot { ProductId = item.ProductId, HsnCode = taxInfo.HsnCode, UnitPrice = unitPrice, Result = result });

                line.UnitPrice = unitPrice;
                line.TaxableAmount = result.TaxableAmount;
                line.TaxRate = result.TaxRate;
                line.TaxAmount = result.TaxAmount;
                line.LineTotal = result.TaxableAmount + result.TaxAmount;
                quote.SubTotal += result.TaxableAmount;
                quote.Cgst += result.CgstAmount;
                quote.Sgst += result.SgstAmount;
                quote.Igst += result.IgstAmount;
                quote.Tax += result.TaxAmount;
                if (line.Problem != null) quote.Problems.Add(line.Problem);
            }

            var gross = quote.SubTotal + quote.Tax;
            if (sale.DiscountPercent is decimal percent)
            {
                if (percent < 0 || percent > 100) quote.Problems.Add("Enter a discount from 0 to 100%.");
                else quote.Discount = Math.Round(gross * percent / 100m, 2, MidpointRounding.AwayFromZero);
            }
            else if (sale.DiscountAmount < 0 || decimal.Round(sale.DiscountAmount, 2) != sale.DiscountAmount)
                quote.Problems.Add("Enter the discount in rupees, with at most two decimals.");
            else quote.Discount = sale.DiscountAmount;
            if (quote.Discount > gross && gross > 0) quote.Problems.Add("The discount is more than the bill.");
            quote.Discount = Math.Min(quote.Discount, gross);
            quote.Total = gross - quote.Discount;
            return (quote, snapshots);
        }

        public async Task<OrderBillDto?> GetBillAsync(Guid orderId)
        {
            using var connection = _context.CreateConnection();
            var bill = await connection.QuerySingleOrDefaultAsync<OrderBillDto>(@"
                SELECT o.Id AS OrderId, o.OrderNumber, o.Source, o.OrderDate, o.Status, o.PaymentStatus, o.PaymentMethod,
                       o.PaymentTransactionId AS PaymentReference, o.SubTotal, o.ShippingCost, o.Tax, o.DiscountAmount AS Discount,
                       o.TotalAmount AS Total, o.AmountReceived,
                       NULLIF(btrim(COALESCE(sb.FirstName, '') || ' ' || COALESCE(sb.LastName, '')), '') AS SoldBy,
                       CASE WHEN o.CustomerId = @guest THEN a.FullName
                            ELSE COALESCE(NULLIF(btrim(COALESCE(u.FirstName, '') || ' ' || COALESCE(u.LastName, '')), ''), a.FullName) END AS CustomerName,
                       COALESCE(NULLIF(a.PhoneNumber, ''), u.PhoneNumber) AS CustomerPhone,
                       CASE WHEN o.CustomerId = @guest THEN NULLIF(split_part(substring(o.Notes from '\[GUEST:([^\]]*)\]'), '|', 1), '')
                            ELSE u.Email END AS CustomerEmail,
                       CASE WHEN o.Source = 'Store' THEN NULL
                            ELSE concat_ws(', ', a.AddressLine1, NULLIF(a.AddressLine2, ''), a.City, btrim(COALESCE(a.State, '') || ' ' || COALESCE(a.PostalCode, ''))) END AS Address,
                       NULLIF(btrim(regexp_replace(COALESCE(o.Notes, ''), '\[GUEST:[^\]]*\]', '')), '') AS Notes,
                       a.FullName AS ShipName, NULLIF(a.PhoneNumber, '') AS ShipPhone, a.AddressLine1 AS ShipLine1,
                       NULLIF(a.AddressLine2, '') AS ShipLine2, a.City AS ShipCity, a.State AS ShipState, NULLIF(a.PostalCode, '') AS ShipPostalCode
                FROM Orders o
                LEFT JOIN Users u ON u.Id = o.CustomerId
                LEFT JOIN Addresses a ON a.Id = o.ShippingAddressId
                LEFT JOIN Users sb ON sb.Id = o.SoldBy
                WHERE o.Id = @orderId", new { orderId, guest = SystemGuestUserId });
            if (bill == null) return null;

            bill.Seller = await connection.QueryFirstOrDefaultAsync<BillSellerDto>(@"
                SELECT BrandName AS Name, LogoUrl, StoreAddress AS Address, SupportPhone AS Phone, SupportEmail AS Email,
                       Gstin, MerchantState AS State, BusinessRegistrationNumber AS RegistrationNumber
                FROM BrandSettings WHERE IsActive = TRUE LIMIT 1") ?? new BillSellerDto();
            bill.Items = (await GetOrderItemsAsync(orderId)).ToList();
            bill.Cgst = bill.Items.Sum(i => i.CgstAmount);
            bill.Sgst = bill.Items.Sum(i => i.SgstAmount);
            bill.Igst = bill.Items.Sum(i => i.IgstAmount);
            return bill;
        }

        public async Task RememberGuestEmailAsync(Guid orderId, string email)
        {
            using var connection = _context.CreateConnection();
            // Guest orders keep their contact as [GUEST:email|phone] at the start of Notes; only an empty email is filled.
            await connection.ExecuteAsync(@"
                UPDATE Orders SET Notes = '[GUEST:' || @email || substring(Notes from 8), UpdatedAt = @now
                WHERE Id = @orderId AND CustomerId = @guest AND Notes LIKE '[GUEST:|%'",
                new { orderId, email, guest = SystemGuestUserId, now = DateTime.UtcNow });
        }

        private static string Pack(string? size) => size == null ? "" : $" ({size})";

        private static string? Clip(string? value, int max, string what)
        {
            var text = string.IsNullOrWhiteSpace(value) ? null : value.Trim();
            if (text != null && text.Length > max) throw new CounterSaleProblem($"{what} can be up to {max} characters.");
            return text;
        }

        /// <summary>A 10-digit Indian mobile number, or null when none was given.</summary>
        private static string? PhoneDigits(string? phone)
        {
            if (string.IsNullOrWhiteSpace(phone)) return null;
            var digits = new string(phone.Where(char.IsDigit).ToArray());
            if (digits.Length == 12 && digits.StartsWith("91")) digits = digits[2..];
            if (digits.Length == 11 && digits.StartsWith('0')) digits = digits[1..];
            return digits.Length == 10 ? digits : throw new CounterSaleProblem("Enter a 10-digit phone number, or leave it empty.");
        }

        private static string Rupee(decimal amount) => "₹" + amount.ToString("#,##,##0.##", CultureInfo.GetCultureInfo("en-IN"));

        [GeneratedRegex(@"^[^@\s]+@[^@\s]+\.[^@\s]+$")]
        private static partial Regex CounterEmail();
    }
}
