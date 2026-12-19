using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.Services;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;
using System.Data;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public partial class OrderRepo : IOrder
    {
        private readonly DapperContext _context;
        private readonly IEmailService _emailService;
        private readonly Services.NewOrderAlert _newOrderAlert;
        private readonly IPromoCode _promoCodeService;
        private readonly IMessaging _messaging;
        private readonly OnlinePayments _payments;
        private readonly ILogger<OrderRepo> _logger;

        public OrderRepo(
            DapperContext context,
            IEmailService emailService,
            IPromoCode promoCodeService,
            IMessaging messaging,
            OnlinePayments payments,
            Services.NewOrderAlert newOrderAlert,
            ILogger<OrderRepo> logger)
        {
            _context = context;
            _emailService = emailService;
            _promoCodeService = promoCodeService;
            _messaging = messaging;
            _payments = payments;
            _newOrderAlert = newOrderAlert;
            _logger = logger;
        }

        /// <summary>
        /// Re-validate the supplied promo code against the items being checked
        /// out and return the server-computed discount + canonical code text.
        /// Looks up unit prices from the Products table directly so callers
        /// don't have to thread them through. We never trust an amount the
        /// client sends.
        /// Returns (null, 0) when no code is applied or the code is rejected.
        /// </summary>
        private async Task<(string? Code, decimal Discount)> ResolvePromoAsync(
            IDbConnection connection,
            IDbTransaction? transaction,
            string? promoCode,
            IEnumerable<CheckoutItemDto> items)
        {
            if (string.IsNullOrWhiteSpace(promoCode)) return (null, 0m);

            var snapshotItems = new List<PromoCodeCartItemDto>();
            foreach (var item in items)
            {
                var price = await GetServerUnitPriceAsync(connection, transaction, item.ProductId, item.Size);
                snapshotItems.Add(new PromoCodeCartItemDto
                {
                    ProductId = item.ProductId,
                    Quantity = item.Quantity,
                    UnitPrice = price
                });
            }

            var apply = await _promoCodeService.ApplyCodeAsync(new ApplyPromoCodeRequestDto
            {
                Code = promoCode,
                Items = snapshotItems
            });

            if (!apply.Valid)
            {
                _logger.LogInformation("Promo {Code} rejected at checkout: {Message}", promoCode, apply.Message);
                return (null, 0m);
            }
            return (apply.Code, apply.DiscountAmount);
        }

        /// <summary>
        /// Server-authoritative unit price for a line. When a weight/pack (Size)
        /// was chosen and that pack carries its own price (ProductSizes.Price > 0),
        /// that pack price wins; otherwise the product's base price is used.
        /// Never trusts a price sent by the client.
        /// </summary>
        private static async Task<decimal> GetServerUnitPriceAsync(
            IDbConnection connection,
            IDbTransaction? transaction,
            Guid productId,
            string? size)
        {
            if (!string.IsNullOrWhiteSpace(size))
            {
                var packPrice = await connection.ExecuteScalarAsync<decimal?>(
                    "SELECT Price FROM ProductSizes WHERE ProductId = @ProductId AND Name = @Size LIMIT 1",
                    new { ProductId = productId, Size = size }, transaction);
                if (packPrice.HasValue && packPrice.Value > 0)
                    return packPrice.Value;
            }

            var basePrice = await connection.ExecuteScalarAsync<decimal?>(
                "SELECT price FROM Products WHERE Id = @Id",
                new { Id = productId }, transaction);
            return basePrice ?? 0m;
        }

        public async Task<IEnumerable<OrderDto>> GetAllOrdersAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    o.Id, o.OrderNumber, o.CustomerId as UserId, o.SubTotal as TotalAmount,
                    o.ShippingCost as ShippingAmount, o.Tax as TaxAmount, o.DiscountAmount, o.PromoCode,
                    o.TotalAmount as FinalAmount, o.Status as OrderStatus,
                    o.PaymentStatus, o.PaymentMethod, o.Notes as CustomerNotes, o.OrderDate, o.Source,
                    a.FullName || ', ' || a.AddressLine1 || ', ' || a.City || ', ' || a.State || ' ' || a.PostalCode as ShippingAddress,
                    a.FullName as ShippingFullName, a.PhoneNumber as ShippingPhone,
                    a.AddressLine1 as ShippingAddressLine1, a.AddressLine2 as ShippingAddressLine2,
                    a.City as ShippingCity, a.State as ShippingState,
                    a.PostalCode as ShippingPostalCode, a.Country as ShippingCountry,
                    CASE WHEN u.Id = '00000000-0000-0000-0000-000000000001' THEN COALESCE(a.FullName, 'Guest') ELSE u.FirstName || ' ' || u.LastName END as UserName,
                    CASE WHEN u.Id = '00000000-0000-0000-0000-000000000001' THEN split_part(substring(o.Notes from '\[GUEST:([^\]]*)\]'), '|', 1) ELSE u.Email END as UserEmail
                FROM Orders o
                LEFT JOIN Users u ON o.CustomerId = u.Id
                LEFT JOIN Addresses a ON o.ShippingAddressId = a.Id
                ORDER BY o.OrderDate DESC";

            var orders = await connection.QueryAsync<OrderDto>(sql);

            foreach (var order in orders)
            {
                order.OrderItems = (await GetOrderItemsAsync(order.Id)).ToList();
            }

            return orders;
        }

        public async Task<OrderDto?> GetOrderByIdAsync(Guid id)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    o.Id, o.OrderNumber, o.CustomerId as UserId, o.SubTotal as TotalAmount,
                    o.ShippingCost as ShippingAmount, o.Tax as TaxAmount, o.DiscountAmount, o.PromoCode,
                    o.TotalAmount as FinalAmount, o.Status as OrderStatus,
                    o.PaymentStatus, o.PaymentMethod, o.Notes as CustomerNotes, o.OrderDate, o.Source,
                    o.ConfirmedAt, o.ProcessingAt, o.ShippedAt, o.DeliveredAt, o.CancelledAt, o.DeliveryAgentId,
                    a.FullName || ', ' || a.AddressLine1 || ', ' || a.City || ', ' || a.State || ' ' || a.PostalCode as ShippingAddress,
                    a.FullName as ShippingFullName, a.PhoneNumber as ShippingPhone,
                    a.AddressLine1 as ShippingAddressLine1, a.AddressLine2 as ShippingAddressLine2,
                    a.City as ShippingCity, a.State as ShippingState,
                    a.PostalCode as ShippingPostalCode, a.Country as ShippingCountry,
                    CASE WHEN u.Id = '00000000-0000-0000-0000-000000000001' THEN COALESCE(a.FullName, 'Guest') ELSE u.FirstName || ' ' || u.LastName END as UserName,
                    CASE WHEN u.Id = '00000000-0000-0000-0000-000000000001' THEN split_part(substring(o.Notes from '\[GUEST:([^\]]*)\]'), '|', 1) ELSE u.Email END as UserEmail
                FROM Orders o
                LEFT JOIN Users u ON o.CustomerId = u.Id
                LEFT JOIN Addresses a ON o.ShippingAddressId = a.Id
                WHERE o.Id = @Id";

            var order = await connection.QueryFirstOrDefaultAsync<OrderDto>(sql, new { Id = id });

            if (order != null)
            {
                order.OrderItems = (await GetOrderItemsAsync(order.Id)).ToList();
            }

            return order;
        }

        public async Task<OrderDto?> GetOrderByOrderNumberAsync(string orderNumber)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    o.Id, o.OrderNumber, o.CustomerId as UserId, o.SubTotal as TotalAmount,
                    o.ShippingCost as ShippingAmount, o.Tax as TaxAmount, o.DiscountAmount, o.PromoCode,
                    o.TotalAmount as FinalAmount, o.Status as OrderStatus,
                    o.PaymentStatus, o.PaymentMethod, o.Notes as CustomerNotes, o.OrderDate, o.Source,
                    a.FullName || ', ' || a.AddressLine1 || ', ' || a.City || ', ' || a.State || ' ' || a.PostalCode as ShippingAddress,
                    a.FullName as ShippingFullName, a.PhoneNumber as ShippingPhone,
                    a.AddressLine1 as ShippingAddressLine1, a.AddressLine2 as ShippingAddressLine2,
                    a.City as ShippingCity, a.State as ShippingState,
                    a.PostalCode as ShippingPostalCode, a.Country as ShippingCountry,
                    CASE WHEN u.Id = '00000000-0000-0000-0000-000000000001' THEN COALESCE(a.FullName, 'Guest') ELSE u.FirstName || ' ' || u.LastName END as UserName,
                    CASE WHEN u.Id = '00000000-0000-0000-0000-000000000001' THEN split_part(substring(o.Notes from '\[GUEST:([^\]]*)\]'), '|', 1) ELSE u.Email END as UserEmail
                FROM Orders o
                LEFT JOIN Users u ON o.CustomerId = u.Id
                LEFT JOIN Addresses a ON o.ShippingAddressId = a.Id
                WHERE o.OrderNumber = @OrderNumber";

            var order = await connection.QueryFirstOrDefaultAsync<OrderDto>(sql, new { OrderNumber = orderNumber });

            if (order != null)
            {
                order.OrderItems = (await GetOrderItemsAsync(order.Id)).ToList();
            }

            return order;
        }

        public async Task<IEnumerable<OrderDto>> GetOrdersByUserIdAsync(Guid userId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    o.Id, o.OrderNumber, o.CustomerId as UserId, o.SubTotal as TotalAmount,
                    o.ShippingCost as ShippingAmount, o.Tax as TaxAmount, o.DiscountAmount, o.PromoCode,
                    o.TotalAmount as FinalAmount, o.Status as OrderStatus,
                    o.PaymentStatus, o.PaymentMethod, o.Notes as CustomerNotes, o.OrderDate, o.Source,
                    o.ConfirmedAt, o.ProcessingAt, o.ShippedAt, o.DeliveredAt, o.CancelledAt, o.DeliveryAgentId,
                    a.FullName || ', ' || a.AddressLine1 || ', ' || a.City || ', ' || a.State || ' ' || a.PostalCode as ShippingAddress,
                    a.FullName as ShippingFullName, a.PhoneNumber as ShippingPhone,
                    a.AddressLine1 as ShippingAddressLine1, a.AddressLine2 as ShippingAddressLine2,
                    a.City as ShippingCity, a.State as ShippingState,
                    a.PostalCode as ShippingPostalCode, a.Country as ShippingCountry,
                    CASE WHEN u.Id = '00000000-0000-0000-0000-000000000001' THEN COALESCE(a.FullName, 'Guest') ELSE u.FirstName || ' ' || u.LastName END as UserName,
                    CASE WHEN u.Id = '00000000-0000-0000-0000-000000000001' THEN split_part(substring(o.Notes from '\[GUEST:([^\]]*)\]'), '|', 1) ELSE u.Email END as UserEmail
                FROM Orders o
                LEFT JOIN Users u ON o.CustomerId = u.Id
                LEFT JOIN Addresses a ON o.ShippingAddressId = a.Id
                WHERE o.CustomerId = @UserId
                ORDER BY o.OrderDate DESC";

            var orders = await connection.QueryAsync<OrderDto>(sql, new { UserId = userId });

            foreach (var order in orders)
            {
                order.OrderItems = (await GetOrderItemsAsync(order.Id)).ToList();
            }

            return orders;
        }

        public async Task<IEnumerable<OrderDto>> GetOrdersByStatusAsync(string status)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    o.Id, o.OrderNumber, o.CustomerId as UserId, o.SubTotal as TotalAmount,
                    o.ShippingCost as ShippingAmount, o.Tax as TaxAmount, o.DiscountAmount, o.PromoCode,
                    o.TotalAmount as FinalAmount, o.Status as OrderStatus,
                    o.PaymentStatus, o.PaymentMethod, o.Notes as CustomerNotes, o.OrderDate, o.Source,
                    a.FullName || ', ' || a.AddressLine1 || ', ' || a.City || ', ' || a.State || ' ' || a.PostalCode as ShippingAddress,
                    a.FullName as ShippingFullName, a.PhoneNumber as ShippingPhone,
                    a.AddressLine1 as ShippingAddressLine1, a.AddressLine2 as ShippingAddressLine2,
                    a.City as ShippingCity, a.State as ShippingState,
                    a.PostalCode as ShippingPostalCode, a.Country as ShippingCountry,
                    CASE WHEN u.Id = '00000000-0000-0000-0000-000000000001' THEN COALESCE(a.FullName, 'Guest') ELSE u.FirstName || ' ' || u.LastName END as UserName,
                    CASE WHEN u.Id = '00000000-0000-0000-0000-000000000001' THEN split_part(substring(o.Notes from '\[GUEST:([^\]]*)\]'), '|', 1) ELSE u.Email END as UserEmail
                FROM Orders o
                LEFT JOIN Users u ON o.CustomerId = u.Id
                LEFT JOIN Addresses a ON o.ShippingAddressId = a.Id
                WHERE o.Status = @Status
                ORDER BY o.OrderDate DESC";

            var orders = await connection.QueryAsync<OrderDto>(sql, new { Status = status });

            foreach (var order in orders)
            {
                order.OrderItems = (await GetOrderItemsAsync(order.Id)).ToList();
            }

            return orders;
        }

        /// <summary>
        /// Delivery fee for a subtotal, from the admin-editable Brand Settings. Free when the
        /// subtotal reaches FreeShippingThreshold (0 switches free delivery off). Every way of
        /// placing an order uses this, so the customer is billed exactly what checkout showed.
        /// </summary>
        private static async Task<decimal> GetShippingCostAsync(IDbConnection connection, IDbTransaction transaction, decimal subTotal)
        {
            var config = await connection.QueryFirstOrDefaultAsync<(decimal? Charge, decimal? FreeFrom)>(
                "SELECT ShippingCharge, FreeShippingThreshold FROM BrandSettings WHERE IsActive = true LIMIT 1",
                transaction: transaction);
            var freeFrom = config.FreeFrom ?? 500m;
            return freeFrom > 0 && subTotal >= freeFrom ? 0m : config.Charge ?? 50m;
        }

        public async Task<Guid> CreateOrderAsync(OrderCreateDto orderDto)
        {
            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            try
            {
                var orderId = Guid.NewGuid();
                var orderNumber = GenerateOrderNumber();

                // Look up merchant home state and the shipping address state for the GST split
                var merchantState = await GetMerchantStateAsync(connection, transaction);
                var shippingState = await connection.QueryFirstOrDefaultAsync<string?>(
                    "SELECT State FROM Addresses WHERE Id = @Id",
                    new { Id = orderDto.ShippingAddressId }, transaction);

                // Compute per-line GST and totals
                decimal subTotal = 0;
                decimal tax = 0;
                var lineSnapshots = new List<OrderLineTaxSnapshot>();
                foreach (var item in orderDto.OrderItems)
                {
                    var product = await connection.QueryFirstOrDefaultAsync<dynamic>(
                        "SELECT price FROM Products WHERE Id = @Id",
                        new { Id = item.ProductId }, transaction);
                    decimal unitPrice = product != null ? (decimal)product.price : 0m;
                    var taxInfo = await GetProductTaxInfoAsync(connection, transaction, item.ProductId);
                    var line = TaxCalculator.Calculate(
                        unitPrice: unitPrice,
                        quantity: item.Quantity,
                        ratePercent: taxInfo.RatePercent,
                        isTaxable: taxInfo.IsTaxable,
                        shippingState: shippingState,
                        merchantState: merchantState);

                    subTotal += line.TaxableAmount;
                    tax += line.TaxAmount;
                    lineSnapshots.Add(new OrderLineTaxSnapshot
                    {
                        ProductId = item.ProductId,
                        HsnCode = taxInfo.HsnCode,
                        UnitPrice = unitPrice,
                        Result = line
                    });
                }

                decimal shippingCost = await GetShippingCostAsync(connection, transaction, subTotal);
                decimal totalAmount = subTotal + shippingCost + tax;

                // Insert order with correct column names matching database schema
                var orderSql = @"
                    INSERT INTO Orders
                    (Id, OrderNumber, CustomerId, SubTotal, Tax, ShippingCost, TotalAmount,
                     Status, PaymentStatus, PaymentMethod, ShippingAddressId, Notes)
                    VALUES
                    (@Id, @OrderNumber, @CustomerId, @SubTotal, @Tax, @ShippingCost, @TotalAmount,
                     @Status, @PaymentStatus, @PaymentMethod, @ShippingAddressId, @Notes)";

                await connection.ExecuteAsync(orderSql, new
                {
                    Id = orderId,
                    OrderNumber = orderNumber,
                    CustomerId = orderDto.UserId,
                    SubTotal = subTotal,
                    Tax = tax,
                    ShippingCost = shippingCost,
                    TotalAmount = totalAmount,
                    Status = "Pending",
                    PaymentStatus = "Pending",
                    orderDto.PaymentMethod,
                    orderDto.ShippingAddressId,
                    Notes = orderDto.CustomerNotes
                }, transaction);

                // Insert order items with GST breakdown snapshot
                for (int i = 0; i < orderDto.OrderItems.Count; i++)
                {
                    var item = orderDto.OrderItems[i];
                    var snap = lineSnapshots[i];

                    var productSql = "SELECT name, sku FROM Products WHERE Id = @Id";
                    var product = await connection.QueryFirstOrDefaultAsync<dynamic>(productSql,
                        new { Id = item.ProductId }, transaction);

                    var itemSql = @"
                        INSERT INTO OrderItems
                        (Id, OrderId, ProductId, ProductName, SKU, Quantity, UnitPrice, TotalPrice,
                         TaxableAmount, TaxRate, CgstAmount, SgstAmount, IgstAmount, TaxAmount, HsnCode, Size, Color)
                        VALUES
                        (@Id, @OrderId, @ProductId, @ProductName, @SKU, @Quantity, @UnitPrice, @TotalPrice,
                         @TaxableAmount, @TaxRate, @CgstAmount, @SgstAmount, @IgstAmount, @TaxAmount, @HsnCode, @Size, @Color)";

                    await connection.ExecuteAsync(itemSql, new
                    {
                        Id = Guid.NewGuid(),
                        OrderId = orderId,
                        item.ProductId,
                        ProductName = (string)product.name,
                        SKU = (string)product.sku,
                        item.Quantity,
                        UnitPrice = snap.UnitPrice,
                        TotalPrice = snap.UnitPrice * item.Quantity,
                        snap.Result.TaxableAmount,
                        snap.Result.TaxRate,
                        snap.Result.CgstAmount,
                        snap.Result.SgstAmount,
                        snap.Result.IgstAmount,
                        snap.Result.TaxAmount,
                        snap.HsnCode,
                        item.Size,
                        item.Color
                    }, transaction);

                    // Update product stock
                    var updateStockSql = "UPDATE Products SET Stock = Stock - @Quantity WHERE Id = @ProductId";
                    await connection.ExecuteAsync(updateStockSql, new { item.Quantity, item.ProductId }, transaction);

                    // Mirror the decrement onto per-size stock when applicable (floored at 0).
                    if (!string.IsNullOrEmpty(item.Size))
                    {
                        await connection.ExecuteAsync(
                            "UPDATE ProductSizes SET Stock = GREATEST(Stock - @Quantity, 0) WHERE ProductId = @ProductId AND Name = @Size",
                            new { item.Quantity, item.ProductId, item.Size }, transaction);
                    }
                }

                transaction.Commit();
                await _messaging.QueueOrderEventAsync(orderId, OrderEvents.Placed);
                _newOrderAlert.Raise(orderId);
                return orderId;
            }
            catch
            {
                transaction.Rollback();
                throw;
            }
        }

        public async Task<CheckoutResponse> ProcessCheckoutAsync(CheckoutDto checkout)
        {
            if (checkout.Items.Any(i => i.Quantity is < 1 or > 1000))
                return new CheckoutResponse { Success = false, Message = "Please check the quantities in your cart." };

            var isCOD = checkout.PaymentMethod?.Equals("COD", StringComparison.OrdinalIgnoreCase) == true;
            var payment = isCOD ? new PaymentCheck() : await _payments.CheckAsync(checkout.PaymentId, checkout.PaymentProof);
            if (payment.Error != null)
                return new CheckoutResponse { Success = false, Message = payment.Error };

            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            try
            {
                var orderId = Guid.NewGuid();
                var orderNumber = GenerateOrderNumber();

                // Look up merchant home state — drives intra/inter-state GST split
                var merchantState = await GetMerchantStateAsync(connection, transaction);

                // Compute per-line GST and totals (subtotal/tax) up-front so the order row is consistent with item rows
                decimal subTotal = 0;
                decimal tax = 0;
                var lineSnapshots = new List<OrderLineTaxSnapshot>();
                foreach (var item in checkout.Items)
                {
                    // Re-derive the unit price server-side (by pack/Size) — never trust the client.
                    var unitPrice = await GetServerUnitPriceAsync(connection, transaction, item.ProductId, item.Size);
                    var taxInfo = await GetProductTaxInfoAsync(connection, transaction, item.ProductId);
                    var line = TaxCalculator.Calculate(
                        unitPrice: unitPrice,
                        quantity: item.Quantity,
                        ratePercent: taxInfo.RatePercent,
                        isTaxable: taxInfo.IsTaxable,
                        shippingState: checkout.ShippingAddress.State,
                        merchantState: merchantState);

                    subTotal += line.TaxableAmount;
                    tax += line.TaxAmount;
                    lineSnapshots.Add(new OrderLineTaxSnapshot
                    {
                        ProductId = item.ProductId,
                        HsnCode = taxInfo.HsnCode,
                        UnitPrice = unitPrice,
                        Result = line
                    });
                }

                decimal shippingCost = await GetShippingCostAsync(connection, transaction, subTotal);
                decimal totalAmount = subTotal + shippingCost + tax;

                // Re-validate the promo code (if any) against the server-known
                // unit prices and subtract the verified discount from the total.
                var (resolvedPromoCode, promoDiscount) = await ResolvePromoAsync(
                    connection, transaction, checkout.PromoCode, checkout.Items);
                if (promoDiscount > 0)
                {
                    totalAmount = Math.Max(0, totalAmount - promoDiscount);
                }

                // Create shipping address record first (ShippingAddressId is a required FK)
                var shippingAddressId = Guid.NewGuid();
                var addressSql = @"
                    INSERT INTO Addresses
                    (Id, UserId, FullName, PhoneNumber, AddressLine1, AddressLine2, City, State, PostalCode, Country, AddressType)
                    VALUES
                    (@Id, @UserId, @FullName, @PhoneNumber, @AddressLine1, @AddressLine2, @City, @State, @PostalCode, @Country, @AddressType)";

                await connection.ExecuteAsync(addressSql, new
                {
                    Id = shippingAddressId,
                    UserId = checkout.UserId,
                    checkout.ShippingAddress.FullName,
                    checkout.ShippingAddress.PhoneNumber,
                    checkout.ShippingAddress.AddressLine1,
                    checkout.ShippingAddress.AddressLine2,
                    checkout.ShippingAddress.City,
                    checkout.ShippingAddress.State,
                    checkout.ShippingAddress.PostalCode,
                    Country = "India", // The shop delivers only within India.
                    AddressType = "Shipping"
                }, transaction);

                // Insert order with correct column names matching database schema
                var now = DateTime.UtcNow;
                var (paymentStatus, paymentNote) = isCOD
                    ? ("Pending", null) // Collected on delivery.
                    : await SettleAsync(connection, transaction, checkout.PaymentId, payment, totalAmount);

                var orderSql = @"
                    INSERT INTO Orders
                    (Id, OrderNumber, CustomerId, SubTotal, Tax, ShippingCost, TotalAmount,
                     Status, PaymentStatus, PaymentMethod, PaymentTransactionId, ShippingAddressId, Notes, ConfirmedAt,
                     PromoCode, DiscountAmount)
                    VALUES
                    (@Id, @OrderNumber, @CustomerId, @SubTotal, @Tax, @ShippingCost, @TotalAmount,
                     @Status, @PaymentStatus, @PaymentMethod, @PaymentTransactionId, @ShippingAddressId, @Notes, @ConfirmedAt,
                     @PromoCode, @DiscountAmount)";

                await connection.ExecuteAsync(orderSql, new
                {
                    Id = orderId,
                    OrderNumber = orderNumber,
                    CustomerId = checkout.UserId,
                    SubTotal = subTotal,
                    Tax = tax,
                    ShippingCost = shippingCost,
                    TotalAmount = totalAmount,
                    Status = "Confirmed",
                    PaymentStatus = paymentStatus,
                    checkout.PaymentMethod,
                    PaymentTransactionId = isCOD ? null : checkout.PaymentId,
                    ShippingAddressId = shippingAddressId,
                    Notes = $"{checkout.CustomerNotes} {paymentNote}".Trim() is { Length: > 0 } notes ? notes : null,
                    ConfirmedAt = now,
                    PromoCode = resolvedPromoCode,
                    DiscountAmount = promoDiscount
                }, transaction);

                // Insert order items with GST breakdown snapshot
                for (int i = 0; i < checkout.Items.Count; i++)
                {
                    var item = checkout.Items[i];
                    var snap = lineSnapshots[i];

                    // Get product details (use lowercase for PostgreSQL column names)
                    var productSql = "SELECT name, sku FROM Products WHERE Id = @Id";
                    var product = await connection.QueryFirstOrDefaultAsync<dynamic>(productSql,
                        new { Id = item.ProductId }, transaction);

                    if (product == null)
                    {
                        throw new Exception($"Product {item.ProductId} not found");
                    }

                    var itemSql = @"
                        INSERT INTO OrderItems
                        (Id, OrderId, ProductId, ProductName, SKU, Quantity, UnitPrice, TotalPrice,
                         TaxableAmount, TaxRate, CgstAmount, SgstAmount, IgstAmount, TaxAmount, HsnCode, Size, Color)
                        VALUES
                        (@Id, @OrderId, @ProductId, @ProductName, @SKU, @Quantity, @UnitPrice, @TotalPrice,
                         @TaxableAmount, @TaxRate, @CgstAmount, @SgstAmount, @IgstAmount, @TaxAmount, @HsnCode, @Size, @Color)";

                    await connection.ExecuteAsync(itemSql, new
                    {
                        Id = Guid.NewGuid(),
                        OrderId = orderId,
                        item.ProductId,
                        ProductName = item.ProductName ?? (string)product.name,
                        SKU = (string)product.sku,
                        item.Quantity,
                        UnitPrice = snap.UnitPrice,
                        TotalPrice = snap.UnitPrice * item.Quantity,
                        snap.Result.TaxableAmount,
                        snap.Result.TaxRate,
                        snap.Result.CgstAmount,
                        snap.Result.SgstAmount,
                        snap.Result.IgstAmount,
                        snap.Result.TaxAmount,
                        snap.HsnCode,
                        item.Size,
                        item.Color
                    }, transaction);

                    // Update product stock
                    var updateStockSql = "UPDATE Products SET Stock = Stock - @Quantity WHERE Id = @ProductId AND Stock >= @Quantity";
                    var stockUpdated = await connection.ExecuteAsync(updateStockSql,
                        new { item.Quantity, item.ProductId }, transaction);

                    if (stockUpdated == 0)
                    {
                        throw new Exception($"Insufficient stock for product {item.ProductName}");
                    }

                    // Decrement per-size stock when a size was chosen and the product
                    // tracks stock at the size level (ProductSizes.Stock).
                    if (!string.IsNullOrEmpty(item.Size))
                    {
                        var sizeStockUpdated = await connection.ExecuteAsync(
                            "UPDATE ProductSizes SET Stock = Stock - @Quantity WHERE ProductId = @ProductId AND Name = @Size AND Stock >= @Quantity",
                            new { item.Quantity, item.ProductId, item.Size }, transaction);
                        if (sizeStockUpdated == 0)
                        {
                            var sizeExists = await connection.ExecuteScalarAsync<int>(
                                "SELECT COUNT(*) FROM ProductSizes WHERE ProductId = @ProductId AND Name = @Size",
                                new { item.ProductId, item.Size }, transaction);
                            if (sizeExists > 0)
                                throw new Exception($"Insufficient stock for size {item.Size} of {item.ProductName}");
                        }
                    }
                }

                transaction.Commit();
                await _messaging.QueueOrderEventAsync(orderId, OrderEvents.Placed);
                _newOrderAlert.Raise(orderId);

                // Send order confirmation email (fire and forget, don't block the response)
                _ = Task.Run(async () =>
                {
                    try
                    {
                        // Get user email
                        var userSql = "SELECT Email, FirstName, LastName FROM Users WHERE Id = @UserId";
                        using var conn = _context.CreateConnection();
                        var user = await conn.QueryFirstOrDefaultAsync<dynamic>(userSql, new { UserId = checkout.UserId });

                        if (user != null)
                        {
                            var shippingAddr = $"{checkout.ShippingAddress.AddressLine1}, {checkout.ShippingAddress.City}, {checkout.ShippingAddress.State} {checkout.ShippingAddress.PostalCode}";

                            await _emailService.SendOrderConfirmationEmailAsync(new OrderEmailDto
                            {
                                CustomerEmail = user.email,
                                CustomerName = $"{user.firstname} {user.lastname}".Trim(),
                                OrderId = orderNumber,
                                OrderDate = now,
                                TotalAmount = totalAmount,
                                PaymentMethod = checkout.PaymentMethod ?? "N/A",
                                ShippingAddress = shippingAddr
                            });
                            _logger.LogInformation("Order confirmation email sent for order {OrderNumber}", orderNumber);
                        }
                    }
                    catch (Exception emailEx)
                    {
                        _logger.LogError(emailEx, "Failed to send order confirmation email for order {OrderNumber}", orderNumber);
                    }
                });

                return new CheckoutResponse
                {
                    Success = true,
                    Message = "Order placed successfully",
                    OrderId = orderId,
                    OrderNumber = orderNumber
                };
            }
            catch (Exception ex)
            {
                transaction.Rollback();
                return new CheckoutResponse
                {
                    Success = false,
                    Message = ex.Message
                };
            }
        }

        /// <summary>
        /// Whether a checked online payment pays for this order. One payment pays for one order, and an
        /// amount that does not match leaves the order unpaid with a note, so the owner can sort it out.
        /// </summary>
        private static async Task<(string Status, string? Note)> SettleAsync(
            IDbConnection connection, IDbTransaction transaction, string? paymentId, PaymentCheck payment, decimal total)
        {
            if (payment.Trusted) return ("Paid", null);

            // Held until the order is saved, so the same payment cannot be used twice at the same moment.
            await connection.ExecuteAsync("SELECT pg_advisory_xact_lock(hashtext(@paymentId))", new { paymentId }, transaction);
            if (await connection.ExecuteScalarAsync<bool>("SELECT EXISTS (SELECT 1 FROM Orders WHERE PaymentTransactionId = @paymentId)", new { paymentId }, transaction))
                throw new InvalidOperationException("This payment was already used for an order.");

            if (payment.Amount == null) return ("Pending", $"[Check payment {paymentId}: the gateway did not confirm the amount]");
            return payment.Amount >= total - 1 // Rounding in the browser.
                ? ("Paid", null)
                : ("Pending", $"[Check payment {paymentId}: {payment.Amount:0.00} was paid, the order is {total:0.00}]");
        }

        public async Task<bool> UpdatePaymentStatusAsync(Guid orderId, string paymentStatus, string? paymentId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                UPDATE Orders
                SET PaymentStatus = @PaymentStatus,
                    UpdatedAt = @UpdatedAt
                WHERE Id = @OrderId";

            var rowsAffected = await connection.ExecuteAsync(sql, new
            {
                OrderId = orderId,
                PaymentStatus = paymentStatus,
                UpdatedAt = DateTime.UtcNow
            });

            return rowsAffected > 0;
        }

        public async Task<(bool Ok, string? Error)> MarkPaymentReceivedAsync(Guid orderId)
        {
            using var connection = _context.CreateConnection();

            var order = await connection.QueryFirstOrDefaultAsync<(string status, string paymentstatus)>(
                "SELECT Status, PaymentStatus FROM Orders WHERE Id = @Id", new { Id = orderId });

            if (order.status == null)
                return (false, "Order not found.");
            if (!string.Equals(order.status, "Delivered", StringComparison.OrdinalIgnoreCase))
                return (false, "Payment can be marked received only once the order is delivered.");
            if (string.Equals(order.paymentstatus, "Paid", StringComparison.OrdinalIgnoreCase))
                return (false, "Payment is already marked as received.");
            if (string.Equals(order.paymentstatus, "Refunded", StringComparison.OrdinalIgnoreCase))
                return (false, "This order has been refunded.");

            var rows = await connection.ExecuteAsync(
                "UPDATE Orders SET PaymentStatus = 'Paid', UpdatedAt = @Now WHERE Id = @Id",
                new { Id = orderId, Now = DateTime.UtcNow });

            return rows > 0 ? (true, null) : (false, "Could not update payment status.");
        }

        public async Task<bool> UpdateOrderStatusAsync(Guid id, OrderUpdateStatusDto statusDto)
        {
            using var connection = _context.CreateConnection();
            var now = DateTime.UtcNow;

            // Saving the same status again, for example to change the notes, is not news for the customer.
            var previous = await connection.ExecuteScalarAsync<string>("SELECT Status FROM Orders WHERE Id = @Id", new { Id = id });

            // Notes also holds a guest's email and phone, and what the customer asked for. Without a new note they stay as they are.
            // Build SQL dynamically based on the new status to set the appropriate timestamp
            var sql = statusDto.OrderStatus switch
            {
                "Confirmed" => @"
                    UPDATE Orders
                    SET Status = @Status,
                        Notes = CASE WHEN COALESCE(@Notes::text, '') = '' THEN Notes ELSE CONCAT_WS(' ', substring(Notes from '^\[GUEST:[^\]]*\]'), @Notes::text) END,
                        ConfirmedAt = COALESCE(ConfirmedAt, @Now),
                        UpdatedAt = @Now
                    WHERE Id = @Id",
                "Processing" => @"
                    UPDATE Orders
                    SET Status = @Status,
                        Notes = CASE WHEN COALESCE(@Notes::text, '') = '' THEN Notes ELSE CONCAT_WS(' ', substring(Notes from '^\[GUEST:[^\]]*\]'), @Notes::text) END,
                        ConfirmedAt = COALESCE(ConfirmedAt, @Now),
                        ProcessingAt = COALESCE(ProcessingAt, @Now),
                        UpdatedAt = @Now
                    WHERE Id = @Id",
                "Shipped" => @"
                    UPDATE Orders
                    SET Status = @Status,
                        Notes = CASE WHEN COALESCE(@Notes::text, '') = '' THEN Notes ELSE CONCAT_WS(' ', substring(Notes from '^\[GUEST:[^\]]*\]'), @Notes::text) END,
                        ConfirmedAt = COALESCE(ConfirmedAt, @Now),
                        ProcessingAt = COALESCE(ProcessingAt, @Now),
                        ShippedAt = COALESCE(ShippedAt, @Now),
                        UpdatedAt = @Now
                    WHERE Id = @Id",
                "Delivered" => @"
                    UPDATE Orders
                    SET Status = @Status,
                        Notes = CASE WHEN COALESCE(@Notes::text, '') = '' THEN Notes ELSE CONCAT_WS(' ', substring(Notes from '^\[GUEST:[^\]]*\]'), @Notes::text) END,
                        ConfirmedAt = COALESCE(ConfirmedAt, @Now),
                        ProcessingAt = COALESCE(ProcessingAt, @Now),
                        ShippedAt = COALESCE(ShippedAt, @Now),
                        DeliveredAt = COALESCE(DeliveredAt, @Now),
                        ActualDeliveredAt = COALESCE(ActualDeliveredAt, @Now),
                        UpdatedAt = @Now
                    WHERE Id = @Id",
                "Cancelled" => @"
                    UPDATE Orders
                    SET Status = @Status,
                        Notes = CASE WHEN COALESCE(@Notes::text, '') = '' THEN Notes ELSE CONCAT_WS(' ', substring(Notes from '^\[GUEST:[^\]]*\]'), @Notes::text) END,
                        CancelledAt = COALESCE(CancelledAt, @Now),
                        UpdatedAt = @Now
                    WHERE Id = @Id",
                _ => @"
                    UPDATE Orders
                    SET Status = @Status,
                        Notes = CASE WHEN COALESCE(@Notes::text, '') = '' THEN Notes ELSE CONCAT_WS(' ', substring(Notes from '^\[GUEST:[^\]]*\]'), @Notes::text) END,
                        UpdatedAt = @Now
                    WHERE Id = @Id"
            };

            var rowsAffected = await connection.ExecuteAsync(sql, new
            {
                Id = id,
                Status = statusDto.OrderStatus,
                Notes = statusDto.AdminNotes,
                Now = now
            });

            if (rowsAffected > 0 && previous != statusDto.OrderStatus && OrderEvents.ForStatus(statusDto.OrderStatus) is { } orderEvent)
                await _messaging.QueueOrderEventAsync(id, orderEvent);

            return rowsAffected > 0;
        }

        public async Task<bool> CancelOrderAsync(Guid id)
        {
            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            try
            {
                // First, so that cancelling twice cannot put the same stock back twice.
                var cancelled = await connection.ExecuteAsync(@"
                    UPDATE Orders
                    SET Status = 'Cancelled',
                        CancelledAt = @Now,
                        UpdatedAt = @Now
                    WHERE Id = @Id AND Status NOT IN ('Cancelled', 'Delivered', 'Returned', 'Refunded')",
                    new { Id = id, Now = DateTime.UtcNow }, transaction);
                if (cancelled == 0)
                {
                    transaction.Rollback();
                    return false;
                }

                // Get order items
                var items = await GetOrderItemsAsync(id);

                // Restore stock
                foreach (var item in items)
                {
                    var updateStockSql = "UPDATE Products SET Stock = Stock + @Quantity WHERE Id = @ProductId";
                    await connection.ExecuteAsync(updateStockSql, new { item.Quantity, item.ProductId }, transaction);

                    // Restore per-size stock too (cancelled order).
                    if (!string.IsNullOrEmpty(item.Size))
                    {
                        await connection.ExecuteAsync(
                            "UPDATE ProductSizes SET Stock = Stock + @Quantity WHERE ProductId = @ProductId AND Name = @Size",
                            new { item.Quantity, item.ProductId, item.Size }, transaction);
                    }
                }

                transaction.Commit();
                await _messaging.QueueOrderEventAsync(id, OrderEvents.Cancelled);
                return true;
            }
            catch
            {
                transaction.Rollback();
                throw;
            }
        }

        /// <summary>
        /// Permanently delete one or more orders and their dependent rows.
        /// Most children (order items, delivery assignments/history, guest OTPs,
        /// return requests + items) cascade on the FK; delivery earnings (and their
        /// claim earnings) are NO ACTION, so they're cleared explicitly first.
        /// Returns the number of orders removed.
        /// </summary>
        public async Task<int> DeleteOrdersAsync(IEnumerable<Guid> ids)
        {
            var idArray = ids?.Distinct().ToArray() ?? Array.Empty<Guid>();
            if (idArray.Length == 0) return 0;

            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();
            try
            {
                // Clear delivery earnings (NO ACTION) and their claim earnings first.
                await connection.ExecuteAsync(
                    "DELETE FROM claimearnings WHERE earningid IN (SELECT id FROM deliveryearnings WHERE orderid = ANY(@Ids))",
                    new { Ids = idArray }, transaction);
                await connection.ExecuteAsync(
                    "DELETE FROM deliveryearnings WHERE orderid = ANY(@Ids)",
                    new { Ids = idArray }, transaction);

                // Delete the orders — remaining children cascade automatically.
                var deleted = await connection.ExecuteAsync(
                    "DELETE FROM Orders WHERE Id = ANY(@Ids)",
                    new { Ids = idArray }, transaction);

                transaction.Commit();
                return deleted;
            }
            catch
            {
                transaction.Rollback();
                throw;
            }
        }

        public async Task<DashboardStatsDto> GetDashboardStatsAsync()
        {
            using var connection = _context.CreateConnection();

            var stats = new DashboardStatsDto();

            // Total Revenue
            var revenueSql = "SELECT COALESCE(SUM(TotalAmount), 0) FROM Orders WHERE PaymentStatus = 'Paid'";
            stats.TotalRevenue = await connection.QueryFirstOrDefaultAsync<decimal>(revenueSql);

            // Today Revenue
            var todayRevenueSql = "SELECT COALESCE(SUM(TotalAmount), 0) FROM Orders WHERE PaymentStatus = 'Paid' AND DATE(OrderDate) = CURRENT_DATE";
            stats.TodayRevenue = await connection.QueryFirstOrDefaultAsync<decimal>(todayRevenueSql);

            // Total Orders
            var ordersSql = "SELECT COUNT(*) FROM Orders";
            stats.TotalOrders = await connection.QueryFirstOrDefaultAsync<int>(ordersSql);

            // Pending Orders
            var pendingOrdersSql = "SELECT COUNT(*) FROM Orders WHERE Status = 'Pending'";
            stats.PendingOrders = await connection.QueryFirstOrDefaultAsync<int>(pendingOrdersSql);

            // Total Products
            var productsSql = "SELECT COUNT(*) FROM Products WHERE IsActive = true";
            stats.TotalProducts = await connection.QueryFirstOrDefaultAsync<int>(productsSql);

            // Low Stock Products
            var lowStockSql = "SELECT COUNT(*) FROM Products WHERE Stock <= LowStockThreshold AND IsActive = true";
            stats.LowStockProducts = await connection.QueryFirstOrDefaultAsync<int>(lowStockSql);

            // Total Customers
            var customersSql = "SELECT COUNT(*) FROM Users WHERE Role = 'Customer'";
            stats.TotalCustomers = await connection.QueryFirstOrDefaultAsync<int>(customersSql);

            // New Customers Today
            var newCustomersSql = "SELECT COUNT(*) FROM Users WHERE Role = 'Customer' AND DATE(CreatedAt) = CURRENT_DATE";
            stats.NewCustomersToday = await connection.QueryFirstOrDefaultAsync<int>(newCustomersSql);

            // Top Selling Products
            var topProductsSql = @"
                SELECT
                    p.Id as ProductId,
                    p.Name as ProductName,
                    SUM(oi.Quantity) as TotalSold,
                    SUM(oi.TotalPrice) as Revenue
                FROM OrderItems oi
                JOIN Products p ON oi.ProductId = p.Id
                GROUP BY p.Id, p.Name
                ORDER BY TotalSold DESC
                LIMIT 5";
            stats.TopSellingProducts = (await connection.QueryAsync<TopProductDto>(topProductsSql)).ToList();

            // Recent Orders
            var recentOrdersSql = @"
                SELECT
                    o.Id as OrderId,
                    o.OrderNumber,
                    CASE WHEN u.Id = '00000000-0000-0000-0000-000000000001' THEN COALESCE(a.FullName, 'Guest') ELSE u.FirstName || ' ' || u.LastName END as CustomerName,
                    o.TotalAmount,
                    o.Status,
                    o.OrderDate
                FROM Orders o
                JOIN Users u ON o.CustomerId = u.Id
                LEFT JOIN Addresses a ON o.ShippingAddressId = a.Id
                ORDER BY o.OrderDate DESC
                LIMIT 10";
            stats.RecentOrders = (await connection.QueryAsync<RecentOrderDto>(recentOrdersSql)).ToList();

            return stats;
        }

        private async Task<IEnumerable<OrderItemDto>> GetOrderItemsAsync(Guid orderId)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    oi.Id, oi.ProductId, oi.ProductName, oi.SKU as ProductSku, oi.Quantity,
                    oi.UnitPrice, oi.TotalPrice,
                    oi.TaxableAmount, oi.TaxRate, oi.CgstAmount, oi.SgstAmount, oi.IgstAmount, oi.TaxAmount, oi.HsnCode,
                    COALESCE(oi.Size, pv.Size) as Size, COALESCE(oi.Color, pv.Color) as Color,
                    (SELECT ImageUrl FROM ProductImages WHERE ProductId = oi.ProductId AND IsPrimary = true LIMIT 1) as ProductImage
                FROM OrderItems oi
                LEFT JOIN ProductVariants pv ON oi.ProductVariantId = pv.Id
                WHERE oi.OrderId = @OrderId";

            return await connection.QueryAsync<OrderItemDto>(sql, new { OrderId = orderId });
        }

        // ======================================================================
        // GST helpers — used by all 3 order-creation paths
        // ======================================================================

        private class ProductTaxInfo
        {
            public decimal RatePercent { get; set; }
            public bool IsTaxable { get; set; }
            public string? HsnCode { get; set; }
        }

        private class OrderLineTaxSnapshot
        {
            public Guid ProductId { get; set; }
            public string? HsnCode { get; set; }
            public decimal UnitPrice { get; set; }
            public TaxCalculator.TaxLineResult Result { get; set; } = new();
        }

        private static async Task<string?> GetMerchantStateAsync(IDbConnection connection, IDbTransaction transaction)
        {
            return await connection.QueryFirstOrDefaultAsync<string?>(
                "SELECT MerchantState FROM BrandSettings WHERE IsActive = TRUE LIMIT 1",
                transaction: transaction);
        }

        private static async Task<ProductTaxInfo> GetProductTaxInfoAsync(IDbConnection connection, IDbTransaction transaction, Guid productId)
        {
            // Pull product's tax-class rate + per-product toggle + HSN code in one go.
            // If TaxClassId is NULL or class is inactive, RatePercent will be 0 (treated as "no tax").
            var sql = @"
                SELECT
                    COALESCE(tc.RatePercent, 0) AS RatePercent,
                    COALESCE(p.IsTaxable, TRUE) AS IsTaxable,
                    p.HsnCode AS HsnCode
                FROM Products p
                LEFT JOIN TaxClasses tc ON p.TaxClassId = tc.Id AND tc.IsActive = TRUE
                WHERE p.Id = @Id";

            var info = await connection.QueryFirstOrDefaultAsync<ProductTaxInfo>(sql, new { Id = productId }, transaction);
            return info ?? new ProductTaxInfo { RatePercent = 0, IsTaxable = false };
        }

        // Well-known GUID for the system guest user (used for guest checkout addresses)
        private static readonly Guid SystemGuestUserId = new Guid("00000000-0000-0000-0000-000000000001");

        public async Task<CheckoutResponse> ProcessGuestCheckoutAsync(GuestCheckoutDto guestCheckout)
        {
            if (guestCheckout.Items.Any(i => i.Quantity is < 1 or > 1000))
                return new CheckoutResponse { Success = false, Message = "Please check the quantities in your cart." };

            var isCOD = guestCheckout.PaymentMethod?.Equals("COD", StringComparison.OrdinalIgnoreCase) == true;
            var payment = isCOD ? new PaymentCheck() : await _payments.CheckAsync(guestCheckout.PaymentId, guestCheckout.PaymentProof);
            if (payment.Error != null)
                return new CheckoutResponse { Success = false, Message = payment.Error };

            using var connection = _context.CreateConnection();
            connection.Open();
            using var transaction = connection.BeginTransaction();

            try
            {
                // Ensure system guest user exists (for address foreign key requirement)
                await EnsureGuestUserExistsAsync(connection, transaction);

                var orderId = Guid.NewGuid();
                var orderNumber = GenerateOrderNumber();

                // Look up merchant home state — drives intra/inter-state GST split
                var merchantState = await GetMerchantStateAsync(connection, transaction);

                // Compute per-line GST and totals (subtotal/tax) up-front so the order row matches the items
                decimal subTotal = 0;
                decimal tax = 0;
                var lineSnapshots = new List<OrderLineTaxSnapshot>();
                foreach (var item in guestCheckout.Items)
                {
                    // Re-derive the unit price server-side (by pack/Size) — never trust the client.
                    var unitPrice = await GetServerUnitPriceAsync(connection, transaction, item.ProductId, item.Size);
                    var taxInfo = await GetProductTaxInfoAsync(connection, transaction, item.ProductId);
                    var line = TaxCalculator.Calculate(
                        unitPrice: unitPrice,
                        quantity: item.Quantity,
                        ratePercent: taxInfo.RatePercent,
                        isTaxable: taxInfo.IsTaxable,
                        shippingState: guestCheckout.ShippingAddress.State,
                        merchantState: merchantState);

                    subTotal += line.TaxableAmount;
                    tax += line.TaxAmount;
                    lineSnapshots.Add(new OrderLineTaxSnapshot
                    {
                        ProductId = item.ProductId,
                        HsnCode = taxInfo.HsnCode,
                        UnitPrice = unitPrice,
                        Result = line
                    });
                }

                decimal shippingCost = await GetShippingCostAsync(connection, transaction, subTotal);
                decimal totalAmount = subTotal + shippingCost + tax;

                // Re-validate the promo code (if any) against the server-known
                // unit prices and subtract the verified discount from the total.
                var (resolvedPromoCode, promoDiscount) = await ResolvePromoAsync(
                    connection, transaction, guestCheckout.PromoCode, guestCheckout.Items);
                if (promoDiscount > 0)
                {
                    totalAmount = Math.Max(0, totalAmount - promoDiscount);
                }

                // Create shipping address record using system guest user ID
                var shippingAddressId = Guid.NewGuid();
                var addressSql = @"
                    INSERT INTO Addresses
                    (Id, UserId, FullName, PhoneNumber, AddressLine1, AddressLine2, City, State, PostalCode, Country, AddressType)
                    VALUES
                    (@Id, @UserId, @FullName, @PhoneNumber, @AddressLine1, @AddressLine2, @City, @State, @PostalCode, @Country, @AddressType)";

                await connection.ExecuteAsync(addressSql, new
                {
                    Id = shippingAddressId,
                    UserId = SystemGuestUserId,
                    guestCheckout.ShippingAddress.FullName,
                    guestCheckout.ShippingAddress.PhoneNumber,
                    guestCheckout.ShippingAddress.AddressLine1,
                    guestCheckout.ShippingAddress.AddressLine2,
                    guestCheckout.ShippingAddress.City,
                    guestCheckout.ShippingAddress.State,
                    guestCheckout.ShippingAddress.PostalCode,
                    Country = "India", // The shop delivers only within India.
                    AddressType = "Shipping"
                }, transaction);

                // Insert order with NULL CustomerId for guest orders
                var now = DateTime.UtcNow;
                var (paymentStatus, paymentNote) = isCOD
                    ? ("Pending", null)
                    : await SettleAsync(connection, transaction, guestCheckout.PaymentId, payment, totalAmount);

                // Store guest info in Notes field (for compatibility without schema changes)
                // Format: [GUEST:email@example.com|phone] followed by any customer notes
                var guestInfo = $"[GUEST:{guestCheckout.GuestEmail}|{guestCheckout.GuestPhone}]";
                var notesWithGuestInfo = string.IsNullOrEmpty(guestCheckout.CustomerNotes)
                    ? guestInfo
                    : $"{guestInfo} {guestCheckout.CustomerNotes}";
                if (paymentNote != null) notesWithGuestInfo += $" {paymentNote}";

                var orderSql = @"
                    INSERT INTO Orders
                    (Id, OrderNumber, CustomerId, SubTotal, Tax, ShippingCost, TotalAmount,
                     Status, PaymentStatus, PaymentMethod, PaymentTransactionId, ShippingAddressId, Notes, ConfirmedAt,
                     PromoCode, DiscountAmount)
                    VALUES
                    (@Id, @OrderNumber, @CustomerId, @SubTotal, @Tax, @ShippingCost, @TotalAmount,
                     @Status, @PaymentStatus, @PaymentMethod, @PaymentTransactionId, @ShippingAddressId, @Notes, @ConfirmedAt,
                     @PromoCode, @DiscountAmount)";

                await connection.ExecuteAsync(orderSql, new
                {
                    Id = orderId,
                    OrderNumber = orderNumber,
                    CustomerId = SystemGuestUserId,
                    SubTotal = subTotal,
                    Tax = tax,
                    ShippingCost = shippingCost,
                    TotalAmount = totalAmount,
                    Status = "Confirmed",
                    PaymentStatus = paymentStatus,
                    guestCheckout.PaymentMethod,
                    PaymentTransactionId = isCOD ? null : guestCheckout.PaymentId,
                    ShippingAddressId = shippingAddressId,
                    Notes = notesWithGuestInfo,
                    ConfirmedAt = now,
                    PromoCode = resolvedPromoCode,
                    DiscountAmount = promoDiscount
                }, transaction);

                // Insert order items with GST breakdown snapshot
                for (int i = 0; i < guestCheckout.Items.Count; i++)
                {
                    var item = guestCheckout.Items[i];
                    var snap = lineSnapshots[i];

                    var productSql = "SELECT name, sku FROM Products WHERE Id = @Id";
                    var product = await connection.QueryFirstOrDefaultAsync<dynamic>(productSql,
                        new { Id = item.ProductId }, transaction);

                    if (product == null)
                    {
                        throw new Exception($"Product {item.ProductId} not found");
                    }

                    var itemSql = @"
                        INSERT INTO OrderItems
                        (Id, OrderId, ProductId, ProductName, SKU, Quantity, UnitPrice, TotalPrice,
                         TaxableAmount, TaxRate, CgstAmount, SgstAmount, IgstAmount, TaxAmount, HsnCode, Size, Color)
                        VALUES
                        (@Id, @OrderId, @ProductId, @ProductName, @SKU, @Quantity, @UnitPrice, @TotalPrice,
                         @TaxableAmount, @TaxRate, @CgstAmount, @SgstAmount, @IgstAmount, @TaxAmount, @HsnCode, @Size, @Color)";

                    await connection.ExecuteAsync(itemSql, new
                    {
                        Id = Guid.NewGuid(),
                        OrderId = orderId,
                        item.ProductId,
                        ProductName = item.ProductName ?? (string)product.name,
                        SKU = (string)product.sku,
                        item.Quantity,
                        UnitPrice = snap.UnitPrice,
                        TotalPrice = snap.UnitPrice * item.Quantity,
                        snap.Result.TaxableAmount,
                        snap.Result.TaxRate,
                        snap.Result.CgstAmount,
                        snap.Result.SgstAmount,
                        snap.Result.IgstAmount,
                        snap.Result.TaxAmount,
                        snap.HsnCode,
                        item.Size,
                        item.Color
                    }, transaction);

                    // Update product stock
                    var updateStockSql = "UPDATE Products SET Stock = Stock - @Quantity WHERE Id = @ProductId AND Stock >= @Quantity";
                    var stockUpdated = await connection.ExecuteAsync(updateStockSql,
                        new { item.Quantity, item.ProductId }, transaction);

                    if (stockUpdated == 0)
                    {
                        throw new Exception($"Insufficient stock for product {item.ProductName}");
                    }

                    // Decrement per-size stock when a size was chosen and the product
                    // tracks stock at the size level (ProductSizes.Stock).
                    if (!string.IsNullOrEmpty(item.Size))
                    {
                        var sizeStockUpdated = await connection.ExecuteAsync(
                            "UPDATE ProductSizes SET Stock = Stock - @Quantity WHERE ProductId = @ProductId AND Name = @Size AND Stock >= @Quantity",
                            new { item.Quantity, item.ProductId, item.Size }, transaction);
                        if (sizeStockUpdated == 0)
                        {
                            var sizeExists = await connection.ExecuteScalarAsync<int>(
                                "SELECT COUNT(*) FROM ProductSizes WHERE ProductId = @ProductId AND Name = @Size",
                                new { item.ProductId, item.Size }, transaction);
                            if (sizeExists > 0)
                                throw new Exception($"Insufficient stock for size {item.Size} of {item.ProductName}");
                        }
                    }
                }

                transaction.Commit();
                await _messaging.QueueOrderEventAsync(orderId, OrderEvents.Placed);
                _newOrderAlert.Raise(orderId);

                // Send order confirmation email for guest checkout (fire and forget)
                _ = Task.Run(async () =>
                {
                    try
                    {
                        var shippingAddr = $"{guestCheckout.ShippingAddress.AddressLine1}, {guestCheckout.ShippingAddress.City}, {guestCheckout.ShippingAddress.State} {guestCheckout.ShippingAddress.PostalCode}";

                        await _emailService.SendOrderConfirmationEmailAsync(new OrderEmailDto
                        {
                            CustomerEmail = guestCheckout.GuestEmail,
                            CustomerName = guestCheckout.ShippingAddress.FullName,
                            OrderId = orderNumber,
                            OrderDate = now,
                            TotalAmount = totalAmount,
                            PaymentMethod = guestCheckout.PaymentMethod ?? "N/A",
                            ShippingAddress = shippingAddr
                        });
                        _logger.LogInformation("Order confirmation email sent for guest order {OrderNumber}", orderNumber);
                    }
                    catch (Exception emailEx)
                    {
                        _logger.LogError(emailEx, "Failed to send order confirmation email for guest order {OrderNumber}", orderNumber);
                    }
                });

                return new CheckoutResponse
                {
                    Success = true,
                    Message = "Order placed successfully",
                    OrderId = orderId,
                    OrderNumber = orderNumber
                };
            }
            catch (Exception ex)
            {
                transaction.Rollback();
                return new CheckoutResponse
                {
                    Success = false,
                    Message = ex.Message
                };
            }
        }

        /// <summary>
        /// Ensures the system guest user exists in the database.
        /// This user is used as a placeholder for guest checkout addresses to satisfy FK constraints.
        /// </summary>
        private async Task EnsureGuestUserExistsAsync(System.Data.IDbConnection connection, System.Data.IDbTransaction transaction)
        {
            // Check if guest user exists
            var checkSql = "SELECT COUNT(*) FROM Users WHERE Id = @Id";
            var exists = await connection.ExecuteScalarAsync<int>(checkSql, new { Id = SystemGuestUserId }, transaction);

            if (exists == 0)
            {
                // Create the system guest user
                var insertSql = @"
                    INSERT INTO Users (Id, Email, PasswordHash, FirstName, LastName, Role, IsActive, CreatedAt, UpdatedAt)
                    VALUES (@Id, @Email, @PasswordHash, @FirstName, @LastName, @Role, @IsActive, @CreatedAt, @UpdatedAt)";

                await connection.ExecuteAsync(insertSql, new
                {
                    Id = SystemGuestUserId,
                    Email = "guest@system.internal",
                    PasswordHash = "SYSTEM_GUEST_NO_LOGIN", // Not a valid hash, cannot login
                    FirstName = "Guest",
                    LastName = "User",
                    Role = "Guest",
                    IsActive = false, // Inactive so it cannot be used for login
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                }, transaction);
            }
        }

        public async Task<OrderDto?> GetGuestOrderAsync(string? email, string? orderNumber)
        {
            using var connection = _context.CreateConnection();

            // Allow search by either email OR order number (or both for more specific match)
            var hasEmail = !string.IsNullOrWhiteSpace(email);
            var hasOrderNumber = !string.IsNullOrWhiteSpace(orderNumber);

            if (!hasEmail && !hasOrderNumber)
            {
                return null; // Need at least one search criteria
            }

            // Build dynamic WHERE clause
            var whereConditions = new List<string>();
            var parameters = new DynamicParameters();

            // If searching by order number only, search ALL orders (guest + registered users)
            // If searching by email, search guest orders with that email pattern
            if (hasEmail && !hasOrderNumber)
            {
                // Email only: search guest orders
                whereConditions.Add("o.CustomerId = @GuestUserId");
                parameters.Add("GuestUserId", SystemGuestUserId);
                var guestPattern = $"[GUEST:{email}|%";
                whereConditions.Add("o.Notes LIKE @GuestPattern");
                parameters.Add("GuestPattern", guestPattern);
                parameters.Add("Email", email);
            }
            else if (hasOrderNumber && !hasEmail)
            {
                // Order number only: search all orders (guest + registered)
                whereConditions.Add("o.OrderNumber = @OrderNumber");
                parameters.Add("OrderNumber", orderNumber);
                parameters.Add("Email", "");
            }
            else
            {
                // Both provided: search by order number and verify email matches
                // First try to find by order number, then verify the email
                whereConditions.Add("o.OrderNumber = @OrderNumber");
                parameters.Add("OrderNumber", orderNumber);
                parameters.Add("Email", email);
                // Add email check: either guest pattern match OR user email match
                whereConditions.Add(@"(
                    (o.CustomerId = @GuestUserId AND o.Notes LIKE @GuestPattern)
                    OR EXISTS (SELECT 1 FROM Users u WHERE u.Id = o.CustomerId AND u.Email = @Email)
                )");
                parameters.Add("GuestUserId", SystemGuestUserId);
                var guestPattern = $"[GUEST:{email}|%";
                parameters.Add("GuestPattern", guestPattern);
            }

            var sql = $@"
                SELECT
                    o.Id, o.OrderNumber, o.CustomerId as UserId, o.SubTotal as TotalAmount,
                    o.ShippingCost as ShippingAmount, o.Tax as TaxAmount, o.DiscountAmount, o.PromoCode,
                    o.TotalAmount as FinalAmount, o.Status as OrderStatus,
                    o.PaymentStatus, o.PaymentMethod, o.Notes as CustomerNotes, o.OrderDate, o.Source,
                    o.ConfirmedAt, o.ProcessingAt, o.ShippedAt, o.DeliveredAt, o.CancelledAt, o.DeliveryAgentId,
                    a.FullName || ', ' || a.AddressLine1 || ', ' || a.City || ', ' || a.State || ' ' || a.PostalCode as ShippingAddress,
                    COALESCE(u.FirstName || ' ' || u.LastName, a.FullName, 'Guest') as UserName,
                    COALESCE(u.Email, @Email, '') as UserEmail
                FROM Orders o
                LEFT JOIN Addresses a ON o.ShippingAddressId = a.Id
                LEFT JOIN Users u ON o.CustomerId = u.Id AND o.CustomerId != @SystemGuestId
                WHERE {string.Join(" AND ", whereConditions)}
                ORDER BY o.OrderDate DESC
                LIMIT 1";

            parameters.Add("SystemGuestId", SystemGuestUserId);

            var order = await connection.QueryFirstOrDefaultAsync<OrderDto>(sql, parameters);

            if (order != null)
            {
                order.OrderItems = (await GetOrderItemsAsync(order.Id)).ToList();
                // Clean up the Notes field to remove guest info prefix for display
                if (!string.IsNullOrEmpty(order.CustomerNotes) && order.CustomerNotes.StartsWith("[GUEST:"))
                {
                    var endIndex = order.CustomerNotes.IndexOf(']');
                    if (endIndex > 0 && endIndex < order.CustomerNotes.Length - 1)
                    {
                        order.CustomerNotes = order.CustomerNotes.Substring(endIndex + 1).TrimStart();
                    }
                    else if (endIndex > 0)
                    {
                        order.CustomerNotes = null;
                    }
                }
            }

            return order;
        }

        private string GenerateOrderNumber()
        {
            return $"ORD-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N").Substring(0, 8).ToUpper()}";
        }

        private string FormatAddress(dynamic address)
        {
            if (address == null) return string.Empty;

            return $"{address.FullName}\n{address.AddressLine1}\n" +
                   $"{(address.AddressLine2 != null ? address.AddressLine2 + "\n" : "")}" +
                   $"{address.City}, {address.State} {address.PostalCode}\n" +
                   $"{address.Country}\nPhone: {address.PhoneNumber}";
        }

        private string FormatCheckoutAddress(CheckoutAddressDto address)
        {
            if (address == null) return string.Empty;

            return $"{address.FullName}\n{address.AddressLine1}\n" +
                   $"{(!string.IsNullOrEmpty(address.AddressLine2) ? address.AddressLine2 + "\n" : "")}" +
                   $"{address.City}, {address.State} {address.PostalCode}\n" +
                   $"{address.Country}\nPhone: {address.PhoneNumber}";
        }
    }
}
