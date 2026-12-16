using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    /// <summary>
    /// Backs the "Notify me when available" flow. Customers register on the
    /// product detail page when stock is 0; admin manually triggers email
    /// broadcasts from /stock-notifications once a product is restocked.
    /// </summary>
    public class StockNotificationRepo : IStockNotification
    {
        private readonly DapperContext _context;
        private readonly ILogger<StockNotificationRepo> _logger;
        private readonly IEmailService _emailService;

        public StockNotificationRepo(
            DapperContext context,
            ILogger<StockNotificationRepo> logger,
            IEmailService emailService)
        {
            _context = context;
            _logger = logger;
            _emailService = emailService;
        }

        public async Task<StockNotificationRegisterResult> RegisterAsync(Guid productId, string email, Guid? userId)
        {
            using var connection = _context.CreateConnection();

            // Confirm the product exists AND is actually out of stock — registering
            // on an in-stock product is a misuse of the form and we want to send the
            // customer back to the regular Add to Cart path.
            var product = await connection.QueryFirstOrDefaultAsync<(Guid id, int stock)?>(
                "SELECT id, stock FROM products WHERE id = @Id LIMIT 1",
                new { Id = productId });

            if (product == null)
                return new StockNotificationRegisterResult { Status = StockNotificationRegisterStatus.ProductNotFound };

            if (product.Value.stock > 0)
                return new StockNotificationRegisterResult { Status = StockNotificationRegisterStatus.ProductInStock };

            // Insert as pending. The partial unique index on (productid, lower(email))
            // WHERE notifiedat IS NULL prevents duplicate pending rows, so we let
            // Postgres do the conflict detection and translate to AlreadyRegistered.
            var insertSql = @"
                INSERT INTO stocknotifications (productid, email, userid)
                VALUES (@ProductId, @Email, @UserId)
                ON CONFLICT (productid, lower(email)) WHERE notifiedat IS NULL
                DO NOTHING
                RETURNING id";

            var inserted = await connection.ExecuteScalarAsync<Guid?>(insertSql, new
            {
                ProductId = productId,
                Email = email.Trim(),
                UserId = userId
            });

            return new StockNotificationRegisterResult
            {
                Status = inserted.HasValue
                    ? StockNotificationRegisterStatus.Registered
                    : StockNotificationRegisterStatus.AlreadyRegistered
            };
        }

        public async Task<List<StockNotificationGroupDto>> GetPendingGroupedAsync()
        {
            using var connection = _context.CreateConnection();

            // Aggregate pending requests per product and pull the primary image
            // (DisplayOrder = 0 by convention) so the admin list shows a thumb.
            var sql = @"
                SELECT
                    p.id                    AS ProductId,
                    p.name                  AS ProductName,
                    p.slug                  AS ProductSlug,
                    img.imageurl            AS ProductImage,
                    p.stock                 AS StockQuantity,
                    COUNT(sn.id)::int       AS PendingCount,
                    MIN(sn.createdat)       AS OldestRequestAt,
                    MAX(sn.createdat)       AS NewestRequestAt
                FROM stocknotifications sn
                JOIN products p ON p.id = sn.productid
                LEFT JOIN LATERAL (
                    SELECT imageurl
                    FROM productimages
                    WHERE productid = p.id
                    ORDER BY displayorder, createdat
                    LIMIT 1
                ) img ON TRUE
                WHERE sn.notifiedat IS NULL
                GROUP BY p.id, p.name, p.slug, img.imageurl, p.stock
                ORDER BY MIN(sn.createdat) ASC";

            var rows = await connection.QueryAsync<StockNotificationGroupDto>(sql);
            return rows.ToList();
        }

        public async Task<StockNotificationSendResultDto> SendNotificationsForProductAsync(Guid productId, string brandName)
        {
            using var connection = _context.CreateConnection();

            // Load product + pending emails in one round trip each.
            var product = await connection.QueryFirstOrDefaultAsync<(Guid id, string name, string slug, int stock)?>(
                "SELECT id, name, slug, stock FROM products WHERE id = @Id LIMIT 1",
                new { Id = productId });

            if (product == null)
                return new StockNotificationSendResultDto();

            var stillOos = product.Value.stock <= 0;

            var pending = (await connection.QueryAsync<(Guid id, string email)>(@"
                SELECT id, email
                FROM stocknotifications
                WHERE productid = @ProductId AND notifiedat IS NULL",
                new { ProductId = productId })).ToList();

            if (pending.Count == 0)
                return new StockNotificationSendResultDto { ProductStillOutOfStock = stillOos };

            var subject = $"{product.Value.name} is back in stock!";
            var textBody = BuildPlainTextBody(product.Value.name, brandName);
            var htmlBody = BuildHtmlBody(product.Value.name, product.Value.slug, brandName);

            var sentIds = new List<Guid>();
            var failed = 0;

            foreach (var row in pending)
            {
                var result = await _emailService.SendEmailAsync(new SendEmailRequest
                {
                    To = row.email,
                    Subject = subject,
                    HtmlBody = htmlBody,
                    TextBody = textBody,
                    EmailType = "stock_notification"
                });

                if (result.Success)
                {
                    sentIds.Add(row.id);
                }
                else
                {
                    failed++;
                    _logger.LogWarning("Failed stock notification to {Email} for product {ProductId}: {Error}",
                        row.email, productId, result.ErrorMessage);
                }
            }

            // Mark only the rows we successfully emailed. Failed rows stay pending
            // so the admin can retry without spamming users who already got it.
            if (sentIds.Count > 0)
            {
                await connection.ExecuteAsync(@"
                    UPDATE stocknotifications
                    SET notifiedat = CURRENT_TIMESTAMP
                    WHERE id = ANY(@Ids)",
                    new { Ids = sentIds.ToArray() });
            }

            _logger.LogInformation(
                "Stock notifications for product {ProductId}: {Sent} sent, {Failed} failed",
                productId, sentIds.Count, failed);

            return new StockNotificationSendResultDto
            {
                SentCount = sentIds.Count,
                FailedCount = failed,
                ProductStillOutOfStock = stillOos
            };
        }

        private static string BuildPlainTextBody(string productName, string brandName)
        {
            return
                $"Good news — {productName} is back in stock at {brandName}!\n\n" +
                "You asked us to let you know when it's available again. Head back to the store to grab one before it sells out.\n\n" +
                $"— {brandName}";
        }

        private static string BuildHtmlBody(string productName, string productSlug, string brandName)
        {
            return $@"
<div style=""font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color:#0f172a; line-height:1.55; max-width:560px;"">
  <h2 style=""margin:0 0 1rem; color:#0f172a; font-size:1.25rem;"">It's back in stock 🎉</h2>
  <p style=""margin:0 0 1rem;""><strong>{EncodeHtml(productName)}</strong> is available again at {EncodeHtml(brandName)}.</p>
  <p style=""margin:0 0 1.25rem; color:#475569;"">You asked us to let you know when this came back — grab one before it sells out.</p>
  <p style=""margin:0 0 1.5rem; color:#94a3b8; font-size:0.875rem;"">— {EncodeHtml(brandName)}</p>
</div>";
        }

        private static string EncodeHtml(string? s)
        {
            if (string.IsNullOrEmpty(s)) return string.Empty;
            return System.Net.WebUtility.HtmlEncode(s);
        }
    }
}
