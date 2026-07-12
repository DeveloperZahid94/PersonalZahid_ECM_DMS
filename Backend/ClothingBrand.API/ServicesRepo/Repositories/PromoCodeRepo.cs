using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class PromoCodeRepo : IPromoCode
    {
        private readonly DapperContext _context;
        private readonly IBrandSettings _brandSettingsService;
        private readonly ILogger<PromoCodeRepo> _logger;

        public PromoCodeRepo(
            DapperContext context,
            IBrandSettings brandSettingsService,
            ILogger<PromoCodeRepo> logger)
        {
            _context = context;
            _brandSettingsService = brandSettingsService;
            _logger = logger;
        }

        public async Task<IEnumerable<PromoCodeDto>> GetByProductIdAsync(Guid productId)
        {
            using var connection = _context.CreateConnection();
            return await connection.QueryAsync<PromoCodeDto>(@"
                SELECT Id, Code, ProductId, DiscountType, DiscountValue,
                       IsActive, StartDate, EndDate, CreatedAt, UpdatedAt
                FROM ProductPromoCodes
                WHERE ProductId = @ProductId
                ORDER BY CreatedAt DESC",
                new { ProductId = productId });
        }

        public async Task<IEnumerable<PromoCodeDto>> GetActiveByProductIdAsync(Guid productId)
        {
            // Respect the store-wide feature flag.
            var theme = await _brandSettingsService.GetActiveThemeAsync();
            if (theme?.EnablePromoCodes != true)
            {
                return Enumerable.Empty<PromoCodeDto>();
            }

            using var connection = _context.CreateConnection();
            var now = DateTime.UtcNow;
            return await connection.QueryAsync<PromoCodeDto>(@"
                SELECT Id, Code, ProductId, DiscountType, DiscountValue,
                       IsActive, StartDate, EndDate, CreatedAt, UpdatedAt
                FROM ProductPromoCodes
                WHERE ProductId = @ProductId
                  AND IsActive = TRUE
                  AND (StartDate IS NULL OR StartDate <= @Now)
                  AND (EndDate   IS NULL OR EndDate   >= @Now)
                ORDER BY CreatedAt DESC",
                new { ProductId = productId, Now = now });
        }

        public async Task<PromoCodeDto?> CreateAsync(PromoCodeSaveDto dto)
        {
            if (!IsValidSaveDto(dto, out var error))
            {
                _logger.LogWarning("Promo code create rejected: {Error}", error);
                return null;
            }

            using var connection = _context.CreateConnection();

            var id = Guid.NewGuid();
            var now = DateTime.UtcNow;

            await connection.ExecuteAsync(@"
                INSERT INTO ProductPromoCodes
                    (Id, Code, ProductId, DiscountType, DiscountValue,
                     IsActive, StartDate, EndDate, CreatedAt, UpdatedAt)
                VALUES
                    (@Id, @Code, @ProductId, @DiscountType, @DiscountValue,
                     @IsActive, @StartDate, @EndDate, @CreatedAt, @UpdatedAt)",
                new
                {
                    Id = id,
                    Code = dto.Code.Trim(),
                    dto.ProductId,
                    DiscountType = dto.DiscountType.ToLowerInvariant(),
                    dto.DiscountValue,
                    dto.IsActive,
                    dto.StartDate,
                    dto.EndDate,
                    CreatedAt = now,
                    UpdatedAt = now
                });

            return await GetByIdAsync(id);
        }

        public async Task<bool> UpdateAsync(Guid id, PromoCodeSaveDto dto)
        {
            if (!IsValidSaveDto(dto, out var error))
            {
                _logger.LogWarning("Promo code update rejected: {Error}", error);
                return false;
            }

            using var connection = _context.CreateConnection();
            var rows = await connection.ExecuteAsync(@"
                UPDATE ProductPromoCodes
                SET Code           = @Code,
                    DiscountType   = @DiscountType,
                    DiscountValue  = @DiscountValue,
                    IsActive       = @IsActive,
                    StartDate      = @StartDate,
                    EndDate        = @EndDate,
                    UpdatedAt      = @UpdatedAt
                WHERE Id = @Id",
                new
                {
                    Id = id,
                    Code = dto.Code.Trim(),
                    DiscountType = dto.DiscountType.ToLowerInvariant(),
                    dto.DiscountValue,
                    dto.IsActive,
                    dto.StartDate,
                    dto.EndDate,
                    UpdatedAt = DateTime.UtcNow
                });
            return rows > 0;
        }

        public async Task<bool> DeleteAsync(Guid id)
        {
            using var connection = _context.CreateConnection();
            var rows = await connection.ExecuteAsync(
                "DELETE FROM ProductPromoCodes WHERE Id = @Id",
                new { Id = id });
            return rows > 0;
        }

        public async Task<ApplyPromoCodeResponseDto> ApplyCodeAsync(ApplyPromoCodeRequestDto request)
        {
            // Feature flag — when SuperAdmin disables the system, refuse every code.
            var theme = await _brandSettingsService.GetActiveThemeAsync();
            if (theme?.EnablePromoCodes != true)
            {
                return Reject("Promo codes are currently disabled.");
            }

            var code = (request.Code ?? string.Empty).Trim();
            if (string.IsNullOrEmpty(code))
            {
                return Reject("Please enter a promo code.");
            }

            using var connection = _context.CreateConnection();

            // Case-insensitive lookup. Joining Products so we can return the
            // product name in the response (UI shows "25% off Black T-shirt").
            var row = await connection.QueryFirstOrDefaultAsync<dynamic>(@"
                SELECT
                    pc.Id, pc.Code, pc.ProductId, pc.DiscountType, pc.DiscountValue,
                    pc.IsActive, pc.StartDate, pc.EndDate,
                    p.Name AS ProductName
                FROM ProductPromoCodes pc
                LEFT JOIN Products p ON p.Id = pc.ProductId
                WHERE LOWER(pc.Code) = LOWER(@Code)
                LIMIT 1",
                new { Code = code });

            if (row == null)
            {
                return Reject("That promo code is not valid.");
            }

            if (!(bool)row.isactive)
            {
                return Reject("That promo code is currently inactive.");
            }

            var now = DateTime.UtcNow;
            DateTime? start = row.startdate;
            DateTime? end   = row.enddate;
            if (start.HasValue && now < start.Value)
            {
                return Reject($"This code is valid from {start.Value:dd MMM yyyy}.");
            }
            if (end.HasValue && now > end.Value)
            {
                return Reject("This promo code has expired.");
            }

            // Find matching cart line(s). One product may appear once in a
            // well-formed cart, but be defensive and aggregate.
            Guid productId = row.productid;
            var matchingLines = request.Items?
                .Where(i => i.ProductId == productId)
                .ToList() ?? new List<PromoCodeCartItemDto>();

            if (!matchingLines.Any())
            {
                return Reject($"This code only applies to \"{row.productname}\", which isn't in your cart.");
            }

            // Compute discount per-line then sum. Discount is capped at the line
            // total so a flat-amount code never produces a negative line.
            string discountType = ((string)row.discounttype).ToLowerInvariant();
            decimal discountValue = (decimal)row.discountvalue;
            decimal totalDiscount = 0;
            foreach (var line in matchingLines)
            {
                decimal lineTotal = line.UnitPrice * line.Quantity;
                decimal lineDiscount = discountType == "percent"
                    ? Math.Round(lineTotal * (discountValue / 100m), 2, MidpointRounding.AwayFromZero)
                    : Math.Min(discountValue * line.Quantity, lineTotal);
                if (lineDiscount > lineTotal) lineDiscount = lineTotal;
                totalDiscount += lineDiscount;
            }

            return new ApplyPromoCodeResponseDto
            {
                Valid = true,
                Message = discountType == "percent"
                    ? $"{discountValue}% off {row.productname}"
                    : $"₹{discountValue} off {row.productname}",
                Code = (string)row.code,
                ProductId = productId,
                ProductName = (string?)row.productname,
                DiscountType = discountType,
                DiscountValue = discountValue,
                DiscountAmount = totalDiscount
            };
        }

        // ---------- helpers ----------

        private async Task<PromoCodeDto?> GetByIdAsync(Guid id)
        {
            using var connection = _context.CreateConnection();
            return await connection.QueryFirstOrDefaultAsync<PromoCodeDto>(@"
                SELECT Id, Code, ProductId, DiscountType, DiscountValue,
                       IsActive, StartDate, EndDate, CreatedAt, UpdatedAt
                FROM ProductPromoCodes
                WHERE Id = @Id",
                new { Id = id });
        }

        private static bool IsValidSaveDto(PromoCodeSaveDto dto, out string error)
        {
            error = "";
            if (string.IsNullOrWhiteSpace(dto.Code))
            {
                error = "Code is required";
                return false;
            }
            if (dto.ProductId == Guid.Empty)
            {
                error = "ProductId is required";
                return false;
            }
            var t = (dto.DiscountType ?? "").ToLowerInvariant();
            if (t != "percent" && t != "amount")
            {
                error = "DiscountType must be 'percent' or 'amount'";
                return false;
            }
            if (dto.DiscountValue <= 0)
            {
                error = "DiscountValue must be greater than zero";
                return false;
            }
            if (t == "percent" && dto.DiscountValue > 100)
            {
                error = "Percent discount cannot exceed 100";
                return false;
            }
            if (dto.StartDate.HasValue && dto.EndDate.HasValue && dto.EndDate < dto.StartDate)
            {
                error = "End date must be after start date";
                return false;
            }
            return true;
        }

        private static ApplyPromoCodeResponseDto Reject(string message) =>
            new() { Valid = false, Message = message };
    }
}
