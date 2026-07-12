using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class PaymentGatewayRepo : IPaymentGateway
    {
        private readonly DapperContext _context;
        private readonly IPaymentSecretProtector _protector;
        private readonly ILogger<PaymentGatewayRepo> _logger;

        public PaymentGatewayRepo(
            DapperContext context,
            IPaymentSecretProtector protector,
            ILogger<PaymentGatewayRepo> logger)
        {
            _context = context;
            _protector = protector;
            _logger = logger;
        }

        public async Task<IEnumerable<PaymentGatewayDto>> GetAllAsync()
        {
            using var connection = _context.CreateConnection();
            var rows = await connection.QueryAsync<dynamic>(@"
                SELECT Id, Provider, DisplayName, IsEnabled, IsDefault, Mode, KeyId,
                       KeySecret, WebhookSecret, Config::text AS Config,
                       CreatedAt, UpdatedAt
                FROM PaymentGateways
                ORDER BY IsDefault DESC, IsEnabled DESC, Provider ASC, Mode ASC");
            return rows.Select(MapRowToDto);
        }

        public async Task<PaymentGatewayDto?> GetByIdAsync(Guid id)
        {
            using var connection = _context.CreateConnection();
            var row = await connection.QueryFirstOrDefaultAsync<dynamic>(@"
                SELECT Id, Provider, DisplayName, IsEnabled, IsDefault, Mode, KeyId,
                       KeySecret, WebhookSecret, Config::text AS Config,
                       CreatedAt, UpdatedAt
                FROM PaymentGateways
                WHERE Id = @Id",
                new { Id = id });
            return row == null ? null : MapRowToDto(row);
        }

        public async Task<IEnumerable<EnabledGatewayDto>> GetEnabledForCheckoutAsync()
        {
            using var connection = _context.CreateConnection();
            return await connection.QueryAsync<EnabledGatewayDto>(@"
                SELECT Id, Provider, DisplayName, IsDefault, Mode, KeyId
                FROM PaymentGateways
                WHERE IsEnabled = true
                ORDER BY IsDefault DESC, DisplayName ASC");
        }

        public async Task<PaymentGatewayDto?> CreateAsync(PaymentGatewaySaveDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Provider) ||
                string.IsNullOrWhiteSpace(dto.DisplayName) ||
                string.IsNullOrWhiteSpace(dto.KeyId) ||
                string.IsNullOrWhiteSpace(dto.KeySecret))
            {
                return null;
            }

            using var connection = _context.CreateConnection();
            connection.Open();
            using var tx = connection.BeginTransaction();

            // Only one default at a time — if the new row claims default, clear
            // the flag elsewhere first.
            if (dto.IsDefault)
            {
                await connection.ExecuteAsync(
                    "UPDATE PaymentGateways SET IsDefault = false WHERE IsDefault = true",
                    transaction: tx);
            }

            var id = Guid.NewGuid();
            var now = DateTime.UtcNow;

            await connection.ExecuteAsync(@"
                INSERT INTO PaymentGateways
                    (Id, Provider, DisplayName, IsEnabled, IsDefault, Mode,
                     KeyId, KeySecret, WebhookSecret, Config, CreatedAt, UpdatedAt)
                VALUES
                    (@Id, @Provider, @DisplayName, @IsEnabled, @IsDefault, @Mode,
                     @KeyId, @KeySecret, @WebhookSecret, @Config::jsonb, @CreatedAt, @UpdatedAt)",
                new
                {
                    Id = id,
                    Provider = dto.Provider.ToLowerInvariant(),
                    dto.DisplayName,
                    dto.IsEnabled,
                    dto.IsDefault,
                    Mode = string.IsNullOrWhiteSpace(dto.Mode) ? "test" : dto.Mode.ToLowerInvariant(),
                    dto.KeyId,
                    KeySecret = _protector.Protect(dto.KeySecret),
                    WebhookSecret = string.IsNullOrWhiteSpace(dto.WebhookSecret)
                        ? null : _protector.Protect(dto.WebhookSecret),
                    Config = string.IsNullOrWhiteSpace(dto.Config) ? "{}" : dto.Config,
                    CreatedAt = now,
                    UpdatedAt = now
                }, transaction: tx);

            tx.Commit();
            return await GetByIdAsync(id);
        }

        public async Task<bool> UpdateAsync(Guid id, PaymentGatewaySaveDto dto)
        {
            using var connection = _context.CreateConnection();
            connection.Open();
            using var tx = connection.BeginTransaction();

            if (dto.IsDefault)
            {
                await connection.ExecuteAsync(
                    "UPDATE PaymentGateways SET IsDefault = false WHERE IsDefault = true AND Id <> @Id",
                    new { Id = id }, transaction: tx);
            }

            // KeySecret is preserved when caller leaves it blank — the dynamic
            // SQL below only includes the column when a new value was provided.
            var sets = new List<string>
            {
                "DisplayName   = @DisplayName",
                "IsEnabled     = @IsEnabled",
                "IsDefault     = @IsDefault",
                "Mode          = @Mode",
                "KeyId         = @KeyId",
                "Config        = @Config::jsonb",
                "UpdatedAt     = @UpdatedAt"
            };

            var parameters = new DynamicParameters();
            parameters.Add("Id", id);
            parameters.Add("DisplayName", dto.DisplayName);
            parameters.Add("IsEnabled", dto.IsEnabled);
            parameters.Add("IsDefault", dto.IsDefault);
            parameters.Add("Mode", string.IsNullOrWhiteSpace(dto.Mode) ? "test" : dto.Mode.ToLowerInvariant());
            parameters.Add("KeyId", dto.KeyId);
            parameters.Add("Config", string.IsNullOrWhiteSpace(dto.Config) ? "{}" : dto.Config);
            parameters.Add("UpdatedAt", DateTime.UtcNow);

            if (!string.IsNullOrWhiteSpace(dto.KeySecret))
            {
                sets.Add("KeySecret = @KeySecret");
                parameters.Add("KeySecret", _protector.Protect(dto.KeySecret));
            }

            if (dto.WebhookSecret != null)
            {
                // Empty string explicitly clears the webhook secret.
                sets.Add("WebhookSecret = @WebhookSecret");
                parameters.Add("WebhookSecret", string.IsNullOrWhiteSpace(dto.WebhookSecret)
                    ? null : _protector.Protect(dto.WebhookSecret));
            }

            var sql = $"UPDATE PaymentGateways SET {string.Join(", ", sets)} WHERE Id = @Id";
            var rows = await connection.ExecuteAsync(sql, parameters, transaction: tx);
            tx.Commit();
            return rows > 0;
        }

        public async Task<bool> DeleteAsync(Guid id)
        {
            using var connection = _context.CreateConnection();
            var rows = await connection.ExecuteAsync(
                "DELETE FROM PaymentGateways WHERE Id = @Id",
                new { Id = id });
            return rows > 0;
        }

        public async Task<bool> SetDefaultAsync(Guid id)
        {
            using var connection = _context.CreateConnection();
            connection.Open();
            using var tx = connection.BeginTransaction();

            await connection.ExecuteAsync(
                "UPDATE PaymentGateways SET IsDefault = false WHERE IsDefault = true AND Id <> @Id",
                new { Id = id }, transaction: tx);

            var rows = await connection.ExecuteAsync(
                "UPDATE PaymentGateways SET IsDefault = true, UpdatedAt = @UpdatedAt WHERE Id = @Id",
                new { Id = id, UpdatedAt = DateTime.UtcNow },
                transaction: tx);

            tx.Commit();
            return rows > 0;
        }

        public async Task<(PaymentGatewayDto? Gateway, PaymentGatewayCredentials? Credentials)>
            GetWithCredentialsAsync(Guid id)
        {
            using var connection = _context.CreateConnection();
            var row = await connection.QueryFirstOrDefaultAsync<dynamic>(@"
                SELECT Id, Provider, DisplayName, IsEnabled, IsDefault, Mode, KeyId,
                       KeySecret, WebhookSecret, Config::text AS Config,
                       CreatedAt, UpdatedAt
                FROM PaymentGateways
                WHERE Id = @Id",
                new { Id = id });

            if (row == null) return (null, null);

            var gateway = MapRowToDto(row);

            try
            {
                var creds = new PaymentGatewayCredentials
                {
                    KeyId = (string)row.keyid,
                    KeySecret = _protector.Unprotect((string)row.keysecret),
                    WebhookSecret = row.webhooksecret == null
                        ? null
                        : _protector.Unprotect((string)row.webhooksecret),
                    Mode = (string?)row.mode ?? "test"
                };
                return (gateway, creds);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to decrypt payment-gateway secret for {Id}", id);
                return (gateway, null);
            }
        }

        // ---------- helpers ----------

        // Maps a dynamic row (lowercase Postgres column names) to a DTO and
        // erases secret payloads while exposing only HasKeySecret/HasWebhookSecret.
        private static PaymentGatewayDto MapRowToDto(dynamic row)
        {
            string? keySecret = row.keysecret;
            string? webhookSecret = row.webhooksecret;

            return new PaymentGatewayDto
            {
                Id = row.id,
                Provider = row.provider,
                DisplayName = row.displayname,
                IsEnabled = row.isenabled,
                IsDefault = row.isdefault,
                Mode = row.mode,
                KeyId = row.keyid,
                HasKeySecret = !string.IsNullOrEmpty(keySecret),
                HasWebhookSecret = !string.IsNullOrEmpty(webhookSecret),
                Config = row.config,
                CreatedAt = row.createdat,
                UpdatedAt = row.updatedat
            };
        }
    }
}
