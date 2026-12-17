using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.Services;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;
using System.Data;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class ReturnRepo : IReturn
    {
        private readonly DapperContext _context;
        private readonly IOrder _orderService;
        private readonly IEmailService _emailService;
        private readonly IMessaging _messaging;
        private readonly CodeAttempts _attempts;
        private readonly ILogger<ReturnRepo> _logger;

        // Shared synthetic account that owns all guest orders.
        private static readonly Guid SystemGuestUserId = new Guid("00000000-0000-0000-0000-000000000001");

        // Returns whose items still "reserve" quantity against the order
        // (i.e. not rejected/cancelled). Used so a customer can't return more
        // than they ordered across multiple requests.
        private const string ActiveStatusesSql = "('Requested','Approved','PickupScheduled','PickedUp','Received','Refunded')";

        public ReturnRepo(DapperContext context, IOrder orderService, IEmailService emailService, IMessaging messaging, CodeAttempts attempts, ILogger<ReturnRepo> logger)
        {
            _context = context;
            _orderService = orderService;
            _emailService = emailService;
            _messaging = messaging;
            _attempts = attempts;
            _logger = logger;
        }

        // --- Brand settings (return policy) -------------------------------
        private async Task<(bool Enabled, int WindowDays)> GetReturnPolicyAsync(IDbConnection connection)
        {
            var row = await connection.QueryFirstOrDefaultAsync<(bool enablereturns, int returnwindowdays)>(
                @"SELECT EnableReturns, ReturnWindowDays
                  FROM BrandSettings
                  WHERE IsActive = true
                  ORDER BY UpdatedAt DESC
                  LIMIT 1");
            // Default to 7-day window if no active settings row exists.
            return (row.enablereturns, row.returnwindowdays > 0 ? row.returnwindowdays : 7);
        }

        // ==================================================================
        // ELIGIBILITY
        // ==================================================================
        public async Task<ReturnEligibilityDto> GetEligibilityAsync(Guid orderId, Guid customerId)
        {
            using var connection = _context.CreateConnection();
            var (enabled, windowDays) = await GetReturnPolicyAsync(connection);

            var result = new ReturnEligibilityDto { ReturnWindowDays = windowDays };

            if (!enabled)
            {
                result.IsEligible = false;
                result.Reason = "Returns are currently not accepted.";
                return result;
            }

            var order = await connection.QueryFirstOrDefaultAsync<(Guid id, Guid customerid, string status, DateTime? deliveredat)>(
                "SELECT Id, CustomerId, Status, DeliveredAt FROM Orders WHERE Id = @OrderId",
                new { OrderId = orderId });

            if (order.id == Guid.Empty || order.customerid != customerId)
            {
                result.IsEligible = false;
                result.Reason = "Order not found.";
                return result;
            }

            if (!string.Equals(order.status, "Delivered", StringComparison.OrdinalIgnoreCase))
            {
                result.IsEligible = false;
                result.Reason = "This order is not delivered yet. Returns can be requested only after delivery.";
                return result;
            }

            var deliveredAt = order.deliveredat ?? DateTime.UtcNow;
            result.WindowEndsAt = deliveredAt.AddDays(windowDays);
            if (DateTime.UtcNow > result.WindowEndsAt)
            {
                result.IsEligible = false;
                result.Reason = $"The {windowDays}-day return window for this order has expired.";
                // still return item info below so the UI can show greyed-out items if desired
            }

            // Order items + how much has already been requested for return.
            var items = (await connection.QueryAsync<ReturnEligibleItemDto>(
                $@"SELECT
                    oi.Id              AS OrderItemId,
                    oi.ProductId       AS ProductId,
                    oi.ProductName     AS ProductName,
                    COALESCE(oi.Size, pv.Size)   AS Size,
                    COALESCE(oi.Color, pv.Color) AS Color,
                    oi.UnitPrice       AS UnitPrice,
                    oi.Quantity        AS OrderedQuantity,
                    COALESCE((
                        SELECT SUM(rri.Quantity)
                        FROM ReturnRequestItems rri
                        JOIN ReturnRequests rr ON rri.ReturnRequestId = rr.Id
                        WHERE rri.OrderItemId = oi.Id
                          AND rr.Status IN {ActiveStatusesSql}
                    ), 0) AS AlreadyReturnedQuantity,
                    (SELECT ImageUrl FROM ProductImages WHERE ProductId = oi.ProductId AND IsPrimary = true LIMIT 1) AS ProductImage
                  FROM OrderItems oi
                  LEFT JOIN ProductVariants pv ON oi.ProductVariantId = pv.Id
                  WHERE oi.OrderId = @OrderId",
                new { OrderId = orderId })).ToList();

            foreach (var it in items)
            {
                it.ReturnableQuantity = Math.Max(0, it.OrderedQuantity - it.AlreadyReturnedQuantity);
            }

            result.Items = items;
            result.HasExistingRequest = items.Any(i => i.AlreadyReturnedQuantity > 0);

            // Eligible only if within window AND there's something left to return.
            if (result.Reason == null)
            {
                if (items.All(i => i.ReturnableQuantity <= 0))
                {
                    result.IsEligible = false;
                    result.Reason = "All items in this order have already been requested for return.";
                }
                else
                {
                    result.IsEligible = true;
                }
            }

            return result;
        }

        // ==================================================================
        // CREATE
        // ==================================================================
        public Task<(Guid? Id, string? Error)> CreateReturnAsync(Guid customerId, ReturnCreateDto dto)
            => CreateReturnInternalAsync(customerId, dto, null);

        private async Task<(Guid? Id, string? Error)> CreateReturnInternalAsync(Guid customerId, ReturnCreateDto dto, string? guestEmail)
        {
            if (dto.Items == null || dto.Items.Count == 0)
                return (null, "Select at least one item to return.");

            // Re-validate eligibility server-side (never trust the client).
            var eligibility = await GetEligibilityAsync(dto.OrderId, customerId);
            if (!eligibility.IsEligible)
                return (null, eligibility.Reason ?? "This order is not eligible for return.");

            var eligibleByItem = eligibility.Items.ToDictionary(i => i.OrderItemId);

            // Validate every requested item against what's returnable.
            var validatedItems = new List<ReturnRequestItemDto>();
            foreach (var req in dto.Items)
            {
                if (req.Quantity <= 0) continue;
                if (!eligibleByItem.TryGetValue(req.OrderItemId, out var elig))
                    return (null, "One of the selected items does not belong to this order.");
                if (req.Quantity > elig.ReturnableQuantity)
                    return (null, $"You can return at most {elig.ReturnableQuantity} of \"{elig.ProductName}\".");

                validatedItems.Add(new ReturnRequestItemDto
                {
                    OrderItemId = req.OrderItemId,
                    ProductId = elig.ProductId,
                    ProductName = elig.ProductName,
                    Quantity = req.Quantity,
                    UnitPrice = elig.UnitPrice,
                    LineTotal = elig.UnitPrice * req.Quantity,
                    Reason = req.Reason
                });
            }

            if (validatedItems.Count == 0)
                return (null, "Select at least one item with a quantity greater than zero.");

            var refundAmount = validatedItems.Sum(i => i.LineTotal);
            var returnId = Guid.NewGuid();
            var now = DateTime.UtcNow;
            var returnNumber = $"RET-{now:yyyyMMddHHmmss}-{returnId.ToString("N")[..4].ToUpperInvariant()}";

            using var connection = _context.CreateConnection();
            connection.Open();
            using var tx = connection.BeginTransaction();
            try
            {
                await connection.ExecuteAsync(
                    @"INSERT INTO ReturnRequests
                        (Id, ReturnNumber, OrderId, CustomerId, GuestEmail, Status, Reason, RefundAmount, CreatedAt, UpdatedAt)
                      VALUES
                        (@Id, @ReturnNumber, @OrderId, @CustomerId, @GuestEmail, 'Requested', @Reason, @RefundAmount, @Now, @Now)",
                    new { Id = returnId, ReturnNumber = returnNumber, dto.OrderId, CustomerId = customerId, GuestEmail = guestEmail, dto.Reason, RefundAmount = refundAmount, Now = now },
                    tx);

                foreach (var it in validatedItems)
                {
                    await connection.ExecuteAsync(
                        @"INSERT INTO ReturnRequestItems
                            (Id, ReturnRequestId, OrderItemId, ProductId, ProductName, Quantity, UnitPrice, Reason, CreatedAt)
                          VALUES
                            (@Id, @ReturnRequestId, @OrderItemId, @ProductId, @ProductName, @Quantity, @UnitPrice, @Reason, @Now)",
                        new
                        {
                            Id = Guid.NewGuid(),
                            ReturnRequestId = returnId,
                            it.OrderItemId,
                            it.ProductId,
                            it.ProductName,
                            it.Quantity,
                            it.UnitPrice,
                            it.Reason,
                            Now = now
                        },
                        tx);
                }

                tx.Commit();
                // One order can have several returns, so each is its own piece of news.
                await _messaging.QueueOrderEventAsync(dto.OrderId, OrderEvents.ReturnRequested, returnId.ToString());
                return (returnId, null);
            }
            catch (Exception ex)
            {
                tx.Rollback();
                _logger.LogError(ex, "Failed to create return request for order {OrderId}", dto.OrderId);
                return (null, "Could not create the return request. Please try again.");
            }
        }

        // ==================================================================
        // GUEST (verified by order number + email, gated by emailed OTP)
        // ==================================================================

        /// <summary>
        /// Verify the email actually owns the order, returning the order if so.
        /// Reuses the existing guest-order lookup (email matched against the
        /// guest marker in Orders.Notes, or a registered user's email).
        /// </summary>
        private async Task<OrderDto?> VerifyGuestOrderAsync(string orderNumber, string email)
        {
            if (string.IsNullOrWhiteSpace(orderNumber) || string.IsNullOrWhiteSpace(email))
                return null;
            return await _orderService.GetGuestOrderAsync(email.Trim(), orderNumber.Trim());
        }

        public async Task<ReturnEligibilityDto> GetGuestEligibilityAsync(string orderNumber, string email)
        {
            var order = await VerifyGuestOrderAsync(orderNumber, email);
            if (order == null)
                return new ReturnEligibilityDto { IsEligible = false, Reason = "Order not found for that email and order number." };

            // The order's own customer id satisfies the ownership check inside
            // GetEligibilityAsync (guest orders are owned by the shared guest account).
            return await GetEligibilityAsync(order.Id, order.UserId);
        }

        public async Task<(bool Ok, string? Error)> RequestGuestOtpAsync(string orderNumber, string email)
        {
            var order = await VerifyGuestOrderAsync(orderNumber, email);
            if (order == null)
                return (false, "Order not found for that email and order number.");

            // Only bother sending a code if there's actually something to return.
            var eligibility = await GetEligibilityAsync(order.Id, order.UserId);
            if (!eligibility.IsEligible)
                return (false, eligibility.Reason ?? "This order is not eligible for return.");

            var otp = CodeAttempts.NewCode();
            var expiry = DateTime.UtcNow.AddMinutes(10);
            var normalizedEmail = email.Trim();

            using (var connection = _context.CreateConnection())
            {
                // Replace any previous code for this (order, email).
                await connection.ExecuteAsync(
                    "DELETE FROM GuestReturnOtps WHERE OrderId = @OrderId AND Email = @Email",
                    new { OrderId = order.Id, Email = normalizedEmail });
                await connection.ExecuteAsync(
                    @"INSERT INTO GuestReturnOtps (Id, OrderId, Email, OtpCode, OtpExpiry, CreatedAt)
                      VALUES (@Id, @OrderId, @Email, @OtpCode, @OtpExpiry, @Now)",
                    new { Id = Guid.NewGuid(), OrderId = order.Id, Email = normalizedEmail, OtpCode = otp, OtpExpiry = expiry, Now = DateTime.UtcNow });
                _attempts.Clear("return", $"{order.Id}/{normalizedEmail}");
            }

            var emailResult = await _emailService.SendEmailAsync(new SendEmailRequest
            {
                To = normalizedEmail,
                Subject = $"Your return verification code for order {order.OrderNumber}",
                EmailType = "GuestReturnOtp",
                HtmlBody = await ReturnCodeEmailAsync(order.OrderNumber, otp),
                TextBody = $"Your return verification code for order {order.OrderNumber} is {otp}. It expires in 10 minutes."
            });

            if (!emailResult.Success)
            {
                _logger.LogWarning("Failed to send guest return OTP to {Email}: {Error}", normalizedEmail, emailResult.ErrorMessage);
                return (false, "We couldn't send the verification code. Please try again shortly.");
            }

            return (true, null);
        }

        /// <summary>Looks like the other emails of the shop (see the otp_login template).</summary>
        private async Task<string> ReturnCodeEmailAsync(string orderNumber, string code)
        {
            using var connection = _context.CreateConnection();
            var (name, color, dark, copyright) = await connection.QueryFirstOrDefaultAsync<(string? name, string? color, string? dark, string? copyright)>(
                "SELECT BrandName, PrimaryColor, PrimaryDark, CopyrightText FROM BrandSettings WHERE IsActive = true ORDER BY UpdatedAt DESC LIMIT 1");
            static string Safe(string? text) => System.Net.WebUtility.HtmlEncode(text ?? "");
            color = Safe(color ?? "#53d22d");
            return $@"<!DOCTYPE html>
<html><head><meta charset=""utf-8""><meta name=""viewport"" content=""width=device-width, initial-scale=1.0""></head>
<body style=""font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 0; background-color: #f5f5f5;"">
  <div style=""background: linear-gradient(135deg, {color} 0%, {Safe(dark ?? "#3ba821")} 100%); padding: 30px 20px; text-align: center;""><h1 style=""color: white; margin: 0; font-size: 28px;"">{Safe(name ?? "Our Store")}</h1></div>
  <div style=""padding: 40px 30px; background: white;"">
    <h2 style=""color: #333; margin-top: 0;"">Confirm your return</h2>
    <p style=""color: #666; font-size: 16px; line-height: 1.6;"">Use this code to confirm the return for order <strong>{Safe(orderNumber)}</strong>:</p>
    <div style=""background: #f8f9fa; border: 2px dashed {color}; padding: 25px; text-align: center; margin: 30px 0; border-radius: 8px;""><span style=""font-size: 36px; font-weight: bold; letter-spacing: 8px; color: {color};"">{code}</span></div>
    <p style=""color: #666; font-size: 14px; line-height: 1.6;"">The code works for <strong>10 minutes</strong>. If you did not ask for a return, you can ignore this email.</p>
  </div>
  <div style=""padding: 20px; text-align: center; background: #f8f9fa; border-top: 1px solid #eee;""><p style=""color: #999; font-size: 12px; margin: 0;"">{Safe(copyright)}</p></div>
</body></html>";
        }

        public async Task<(Guid? Id, string? Error)> CreateGuestReturnAsync(GuestReturnCreateDto dto)
        {
            var order = await VerifyGuestOrderAsync(dto.OrderNumber, dto.Email);
            if (order == null)
                return (null, "Order not found for that email and order number.");

            var normalizedEmail = dto.Email.Trim();

            // Validate the OTP.
            using (var connection = _context.CreateConnection())
            {
                var row = await connection.QueryFirstOrDefaultAsync<(string otpcode, DateTime otpexpiry)>(
                    @"SELECT OtpCode, OtpExpiry FROM GuestReturnOtps
                      WHERE OrderId = @OrderId AND Email = @Email
                      ORDER BY CreatedAt DESC LIMIT 1",
                    new { OrderId = order.Id, Email = normalizedEmail });

                var owner = $"{order.Id}/{normalizedEmail}";
                if (_attempts.Exhausted("return", owner))
                    return (null, "Too many wrong codes. Please request a new one.");
                if (string.IsNullOrEmpty(row.otpcode) || row.otpcode != dto.Otp?.Trim())
                {
                    _attempts.Wrong("return", owner);
                    return (null, "Invalid verification code.");
                }
                if (row.otpexpiry < DateTime.UtcNow)
                    return (null, "Your verification code has expired. Please request a new one.");
            }

            var createDto = new ReturnCreateDto
            {
                OrderId = order.Id,
                Reason = dto.Reason,
                Items = dto.Items
            };

            var result = await CreateReturnInternalAsync(order.UserId, createDto, normalizedEmail);

            // Burn the OTP once a return is successfully created.
            if (result.Id != null)
            {
                using var connection = _context.CreateConnection();
                await connection.ExecuteAsync(
                    "DELETE FROM GuestReturnOtps WHERE OrderId = @OrderId AND Email = @Email",
                    new { OrderId = order.Id, Email = normalizedEmail });
            }

            return result;
        }

        // ==================================================================
        // READ
        // ==================================================================
        private const string ReturnSelectSql = @"
            SELECT
                rr.Id, rr.ReturnNumber, rr.OrderId, o.OrderNumber,
                rr.CustomerId,
                CASE WHEN rr.GuestEmail IS NOT NULL THEN COALESCE((SELECT ga.FullName FROM Orders go JOIN Addresses ga ON ga.Id = go.ShippingAddressId WHERE go.Id = rr.OrderId), 'Guest') ELSE u.FirstName || ' ' || u.LastName END AS CustomerName,
                COALESCE(rr.GuestEmail, u.Email) AS CustomerEmail,
                rr.Status, rr.Reason, rr.AdminNotes, rr.RefundAmount,
                rr.PickupScheduledDate, rr.ProcessedAt, rr.CreatedAt, rr.UpdatedAt
            FROM ReturnRequests rr
            JOIN Orders o ON rr.OrderId = o.Id
            JOIN Users u ON rr.CustomerId = u.Id";

        private async Task<List<ReturnRequestDto>> HydrateItemsAsync(IDbConnection connection, List<ReturnRequestDto> returns)
        {
            if (returns.Count == 0) return returns;

            var ids = returns.Select(r => r.Id).ToArray();
            var items = await connection.QueryAsync<ReturnRequestItemDto, Guid, (ReturnRequestItemDto Item, Guid ReturnId)>(
                @"SELECT
                    Id, OrderItemId, ProductId, ProductName, Quantity, UnitPrice,
                    (UnitPrice * Quantity) AS LineTotal, Reason, ReturnRequestId
                  FROM ReturnRequestItems
                  WHERE ReturnRequestId = ANY(@Ids)",
                (item, returnId) => (item, returnId),
                new { Ids = ids },
                splitOn: "ReturnRequestId");

            var byReturn = items.GroupBy(x => x.ReturnId).ToDictionary(g => g.Key, g => g.Select(x => x.Item).ToList());
            foreach (var r in returns)
                r.Items = byReturn.TryGetValue(r.Id, out var its) ? its : new List<ReturnRequestItemDto>();

            return returns;
        }

        public async Task<IEnumerable<ReturnRequestDto>> GetReturnsByCustomerAsync(Guid customerId)
        {
            using var connection = _context.CreateConnection();
            var returns = (await connection.QueryAsync<ReturnRequestDto>(
                ReturnSelectSql + " WHERE rr.CustomerId = @CustomerId ORDER BY rr.CreatedAt DESC",
                new { CustomerId = customerId })).ToList();
            return await HydrateItemsAsync(connection, returns);
        }

        public async Task<ReturnRequestDto?> GetReturnByIdAsync(Guid id)
        {
            using var connection = _context.CreateConnection();
            var returns = (await connection.QueryAsync<ReturnRequestDto>(
                ReturnSelectSql + " WHERE rr.Id = @Id",
                new { Id = id })).ToList();
            var hydrated = await HydrateItemsAsync(connection, returns);
            return hydrated.FirstOrDefault();
        }

        public async Task<IEnumerable<ReturnRequestDto>> GetAllReturnsAsync()
        {
            using var connection = _context.CreateConnection();
            var returns = (await connection.QueryAsync<ReturnRequestDto>(
                ReturnSelectSql + " ORDER BY rr.CreatedAt DESC")).ToList();
            return await HydrateItemsAsync(connection, returns);
        }

        public async Task<IEnumerable<ReturnRequestDto>> GetReturnsByStatusAsync(string status)
        {
            using var connection = _context.CreateConnection();
            var returns = (await connection.QueryAsync<ReturnRequestDto>(
                ReturnSelectSql + " WHERE rr.Status = @Status ORDER BY rr.CreatedAt DESC",
                new { Status = status })).ToList();
            return await HydrateItemsAsync(connection, returns);
        }

        // ==================================================================
        // ADMIN STATUS UPDATE
        // ==================================================================
        public async Task<bool> UpdateStatusAsync(Guid id, Guid adminId, ReturnStatusUpdateDto dto)
        {
            var newStatus = dto.Status?.Trim();
            var allowed = new[] { "Approved", "Rejected", "PickupScheduled", "PickedUp", "Received", "Refunded" };
            if (string.IsNullOrEmpty(newStatus) || !allowed.Contains(newStatus))
                return false;

            // Scheduling a pickup needs a date.
            if (newStatus == "PickupScheduled" && dto.PickupDate == null)
                return false;

            using var connection = _context.CreateConnection();

            var row = await connection.QueryFirstOrDefaultAsync<(string status, Guid orderid)>(
                "SELECT Status, OrderId FROM ReturnRequests WHERE Id = @Id", new { Id = id });
            var current = row.status;
            if (current == null) return false;

            // Real-world return lifecycle (admin-driven):
            //   Requested       -> Approved | Rejected
            //   Approved        -> PickupScheduled | Rejected
            //   PickupScheduled -> PickedUp | Rejected
            //   PickedUp        -> Received
            //   Received        -> Refunded
            var validTransition = (current, newStatus) switch
            {
                ("Requested", "Approved") => true,
                ("Requested", "Rejected") => true,
                ("Approved", "PickupScheduled") => true,
                ("Approved", "Rejected") => true,
                ("PickupScheduled", "PickedUp") => true,
                ("PickupScheduled", "Rejected") => true,
                ("PickedUp", "Received") => true,
                ("Received", "Refunded") => true,
                _ => false
            };
            if (!validTransition) return false;

            var rows = await connection.ExecuteAsync(
                @"UPDATE ReturnRequests
                  SET Status = @Status,
                      AdminNotes = COALESCE(@AdminNotes, AdminNotes),
                      PickupScheduledDate = CASE WHEN @Status = 'PickupScheduled' THEN @PickupDate ELSE PickupScheduledDate END,
                      ProcessedBy = @AdminId,
                      ProcessedAt = @Now,
                      UpdatedAt = @Now
                  WHERE Id = @Id",
                new { Id = id, Status = newStatus, dto.AdminNotes, PickupDate = dto.PickupDate, AdminId = adminId, Now = DateTime.UtcNow });

            // Once a return is refunded, reflect it on the order's payment status:
            // fully Refunded if every ordered unit has been refunded, else Partially Refunded.
            if (rows > 0 && newStatus == "Refunded")
                await SyncOrderRefundStatusAsync(connection, row.orderid);

            return rows > 0;
        }

        /// <summary>
        /// Sets the order's PaymentStatus to 'Refunded' when all ordered quantities
        /// have been refunded across that order's returns, otherwise 'Partially Refunded'.
        /// </summary>
        private async Task SyncOrderRefundStatusAsync(System.Data.IDbConnection connection, Guid orderId)
        {
            var fullyRefunded = await connection.ExecuteScalarAsync<bool>(@"
                SELECT bool_and(COALESCE(ref.qty, 0) >= oi.Quantity)
                FROM OrderItems oi
                LEFT JOIN (
                    SELECT rri.OrderItemId, SUM(rri.Quantity) AS qty
                    FROM ReturnRequestItems rri
                    JOIN ReturnRequests rr ON rri.ReturnRequestId = rr.Id
                    WHERE rr.Status = 'Refunded'
                    GROUP BY rri.OrderItemId
                ) ref ON ref.OrderItemId = oi.Id
                WHERE oi.OrderId = @OrderId",
                new { OrderId = orderId });

            var paymentStatus = fullyRefunded ? "Refunded" : "Partially Refunded";
            await connection.ExecuteAsync(
                "UPDATE Orders SET PaymentStatus = @PaymentStatus, UpdatedAt = @Now WHERE Id = @OrderId",
                new { PaymentStatus = paymentStatus, OrderId = orderId, Now = DateTime.UtcNow });
        }
    }
}
