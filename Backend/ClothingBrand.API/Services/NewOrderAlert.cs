using System.Globalization;
using System.Net;
using System.Text;
using ClothingBrand.API.Data;
using ClothingBrand.API.Demo;
using ClothingBrand.API.DTO;
using ClothingBrand.API.Hubs;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;
using Microsoft.AspNetCore.SignalR;

namespace ClothingBrand.API.Services
{
    /// <summary>
    /// Tells the shop's admins about a new order: a bell notification for every admin, a live
    /// pop-up on any admin screen that is open, and an email to the business address
    /// (Settings → Contact &amp; Social → Official Email Address, or OrderAlerts:FallbackEmail).
    /// Runs after the order is saved and never holds up or fails the checkout.
    /// </summary>
    public class NewOrderAlert
    {
        private const string DefaultFallbackEmail = "crimsonnuts007@gmail.com";

        private readonly IServiceScopeFactory _scopes;
        private readonly IHubContext<ChatHub> _hub;
        private readonly string _fallbackEmail;
        private readonly string _adminUrl;
        private readonly ILogger<NewOrderAlert> _logger;

        public NewOrderAlert(IServiceScopeFactory scopes, IHubContext<ChatHub> hub, IConfiguration configuration, ILogger<NewOrderAlert> logger)
        {
            _scopes = scopes;
            _hub = hub;
            _logger = logger;
            _fallbackEmail = configuration["OrderAlerts:FallbackEmail"] is { Length: > 0 } email ? email.Trim() : DefaultFallbackEmail;
            _adminUrl = (configuration["PublicUrl"] ?? Environment.GetEnvironmentVariable("RENDER_EXTERNAL_URL") ?? "http://localhost:4200").TrimEnd('/');
        }

        /// <summary>Starts the alerts in the background.</summary>
        public void Raise(Guid orderId)
        {
            // Sample orders must never reach a real person.
            if (DemoMode.IsActive) return;
            _ = Task.Run(() => SendAsync(orderId));
        }

        private async Task SendAsync(Guid orderId)
        {
            try
            {
                using var scope = _scopes.CreateScope();
                var context = scope.ServiceProvider.GetRequiredService<DapperContext>();
                using var connection = context.CreateConnection();

                var order = await connection.QueryFirstOrDefaultAsync<OrderFacts>(@"
                    SELECT o.OrderNumber, o.TotalAmount, o.PaymentMethod, o.PaymentStatus, o.CreatedAt,
                           a.FullName, a.PhoneNumber, a.AddressLine1, a.City, a.State, a.PostalCode,
                           u.FirstName, u.LastName, u.PhoneNumber AS AccountPhone
                    FROM Orders o
                    LEFT JOIN Addresses a ON a.Id = o.ShippingAddressId
                    LEFT JOIN Users u ON u.Id = o.CustomerId
                    WHERE o.Id = @orderId", new { orderId });
                if (order == null) return;

                var lines = (await connection.QueryAsync<Line>(
                    "SELECT ProductName, Size, Quantity, TotalPrice FROM OrderItems WHERE OrderId = @orderId ORDER BY ProductName", new { orderId })).ToList();

                var customer = order.Customer;
                var amount = Rupees(order.TotalAmount);
                var items = lines.Sum(l => l.Quantity);
                var payment = string.IsNullOrWhiteSpace(order.PaymentMethod) ? "Not given" : order.PaymentMethod!;
                var message = $"{customer} ordered {items} item{(items == 1 ? "" : "s")} for {amount} ({payment}).";

                try
                {
                    await connection.ExecuteAsync(@"
                        INSERT INTO Notifications (Id, UserId, Title, Message, Type, IsRead, RelatedEntityType, RelatedEntityId, CreatedAt)
                        SELECT gen_random_uuid(), Id, @title, @message, 'OrderCreated', false, 'Order', @orderId, (NOW() AT TIME ZONE 'UTC')
                        FROM Users WHERE Role = 'Admin' AND IsActive",
                        new { title = $"New order {order.OrderNumber}", message, orderId });
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Could not add the bell notification for order {OrderNumber}", order.OrderNumber);
                }

                try
                {
                    await _hub.Clients.Group(ChatHub.AdminGroup).SendAsync("OrderPlaced", new
                    {
                        orderId,
                        orderNumber = order.OrderNumber,
                        customer,
                        amount,
                        items,
                        paymentMethod = payment
                    });
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Could not show the new order {OrderNumber} on open admin screens", order.OrderNumber);
                }

                var brand = await connection.QueryFirstOrDefaultAsync<BrandFacts>(
                    "SELECT BrandName, SupportEmail FROM BrandSettings ORDER BY IsActive DESC, UpdatedAt DESC LIMIT 1");
                var to = brand?.SupportEmail is { Length: > 0 } business && business.Contains('@') ? business.Trim() : _fallbackEmail;
                var brandName = brand?.BrandName is { Length: > 0 } name ? name : "Your shop";

                var email = scope.ServiceProvider.GetRequiredService<IEmailService>();
                var result = await email.SendEmailAsync(new SendEmailRequest
                {
                    To = to,
                    Subject = $"New order {order.OrderNumber}: {amount} from {customer}",
                    HtmlBody = Html(order, lines, brandName, $"{_adminUrl}/orders/{orderId}"),
                    TextBody = Text(order, lines, $"{_adminUrl}/orders/{orderId}"),
                    EmailType = "NewOrderOwner"
                });
                if (!result.Success)
                    _logger.LogWarning("New order email for {OrderNumber} was not sent: {Error}", order.OrderNumber, result.ErrorMessage);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Could not alert the admins about order {OrderId}", orderId);
            }
        }

        private static string Html(OrderFacts o, List<Line> lines, string brandName, string link)
        {
            static string E(string? s) => WebUtility.HtmlEncode(s ?? "");
            var rows = new StringBuilder();
            foreach (var l in lines)
            {
                rows.Append($@"<tr><td style=""padding:8px 0;border-bottom:1px solid #f0e6e8"">{E(l.ProductName)}{(string.IsNullOrWhiteSpace(l.Size) ? "" : $" <span style=\"color:#8a7378\">({E(l.Size)})</span>")}</td>
<td style=""padding:8px 0;border-bottom:1px solid #f0e6e8;text-align:center"">{l.Quantity}</td>
<td style=""padding:8px 0;border-bottom:1px solid #f0e6e8;text-align:right"">{E(Rupees(l.TotalPrice))}</td></tr>");
            }

            return $@"<!DOCTYPE html><html><body style=""margin:0;background:#f7f1f2;font-family:Segoe UI,Arial,sans-serif;color:#2b1a1e"">
<div style=""max-width:560px;margin:24px auto;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #ecdfe2"">
  <div style=""background:#8e1b2f;color:#fff;padding:20px 24px"">
    <div style=""font-size:13px;opacity:.85"">{E(brandName)}</div>
    <div style=""font-size:22px;font-weight:700;margin-top:4px"">New order received</div>
  </div>
  <div style=""padding:20px 24px"">
    <p style=""margin:0 0 4px;font-size:15px""><strong>{E(o.OrderNumber)}</strong> · {E(o.CreatedAt.ToString("dd MMM yyyy, hh:mm tt", CultureInfo.InvariantCulture))} UTC</p>
    <p style=""margin:0 0 16px;font-size:26px;font-weight:700;color:#8e1b2f"">{E(Rupees(o.TotalAmount))}</p>
    <table style=""width:100%;font-size:14px;margin-bottom:16px"">
      <tr><td style=""color:#8a7378;width:110px"">Customer</td><td>{E(o.Customer)}</td></tr>
      <tr><td style=""color:#8a7378"">Phone</td><td>{E(o.PhoneNumber ?? o.AccountPhone ?? "-")}</td></tr>
      <tr><td style=""color:#8a7378"">Deliver to</td><td>{E(o.Address)}</td></tr>
      <tr><td style=""color:#8a7378"">Payment</td><td>{E(o.PaymentMethod ?? "-")} ({E(o.PaymentStatus ?? "-")})</td></tr>
    </table>
    <table style=""width:100%;font-size:14px;border-collapse:collapse"">
      <tr style=""color:#8a7378;font-size:12px;text-transform:uppercase""><td>Item</td><td style=""text-align:center"">Qty</td><td style=""text-align:right"">Amount</td></tr>
      {rows}
    </table>
    <p style=""margin:22px 0 4px""><a href=""{E(link)}"" style=""display:inline-block;background:#8e1b2f;color:#fff;text-decoration:none;padding:11px 20px;border-radius:10px;font-weight:600"">Open the order</a></p>
  </div>
</div></body></html>";
        }

        private static string Text(OrderFacts o, List<Line> lines, string link)
        {
            var text = new StringBuilder()
                .AppendLine($"New order {o.OrderNumber}: {Rupees(o.TotalAmount)}")
                .AppendLine($"Customer: {o.Customer}, {o.PhoneNumber ?? o.AccountPhone ?? "-"}")
                .AppendLine($"Deliver to: {o.Address}")
                .AppendLine($"Payment: {o.PaymentMethod ?? "-"} ({o.PaymentStatus ?? "-"})")
                .AppendLine();
            foreach (var l in lines)
                text.AppendLine($"{l.Quantity} x {l.ProductName}{(string.IsNullOrWhiteSpace(l.Size) ? "" : $" ({l.Size})")}: {Rupees(l.TotalPrice)}");
            return text.AppendLine().AppendLine($"Open the order: {link}").ToString();
        }

        private static string Rupees(decimal amount)
            => "₹" + amount.ToString(amount == Math.Truncate(amount) ? "N0" : "N2", CultureInfo.GetCultureInfo("en-IN"));

        private sealed class OrderFacts
        {
            public string OrderNumber { get; set; } = "";
            public decimal TotalAmount { get; set; }
            public string? PaymentMethod { get; set; }
            public string? PaymentStatus { get; set; }
            public DateTime CreatedAt { get; set; }
            public string? FullName { get; set; }
            public string? PhoneNumber { get; set; }
            public string? AddressLine1 { get; set; }
            public string? City { get; set; }
            public string? State { get; set; }
            public string? PostalCode { get; set; }
            public string? FirstName { get; set; }
            public string? LastName { get; set; }
            public string? AccountPhone { get; set; }

            public string Customer => FullName?.Trim() is { Length: > 0 } name ? name
                : $"{FirstName} {LastName}".Trim() is { Length: > 0 } account ? account : "A customer";

            public string Address => string.Join(", ", new[] { AddressLine1, City, $"{State} {PostalCode}".Trim() }
                .Where(p => !string.IsNullOrWhiteSpace(p)));
        }

        private sealed class Line
        {
            public string ProductName { get; set; } = "";
            public string? Size { get; set; }
            public int Quantity { get; set; }
            public decimal TotalPrice { get; set; }
        }

        private sealed class BrandFacts
        {
            public string? BrandName { get; set; }
            public string? SupportEmail { get; set; }
        }
    }
}
