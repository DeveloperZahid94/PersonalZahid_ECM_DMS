using System.Data;
using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;
using ClothingBrand.API.Data;
using ClothingBrand.API.Demo;
using ClothingBrand.API.DTO;
using ClothingBrand.API.Services;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Dapper;
using Microsoft.AspNetCore.DataProtection;
using Npgsql;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public partial class MessagingRepo : IMessaging
    {
        private const string Now = "(NOW() AT TIME ZONE 'UTC')";
        private const int MaxAttempts = 4;
        private const int MaxTextLength = 900;

        private static readonly string[] WhatsAppProviders = ["Meta", "Twilio"];
        private static readonly string[] SmsProviders = ["Msg91", "Twilio"];

        /// <summary>The blanks a message can use, with the values a test message shows.</summary>
        private static readonly Dictionary<string, string> Sample = new()
        {
            ["customer"] = "Ayesha", ["order"] = "ORD-1001", ["amount"] = "Rs. 1,250", ["brand"] = "", ["phone"] = "9876543210",
            ["items"] = "Almonds 500g x 1, Honey 250g x 2", ["payment"] = "Cash on delivery", ["city"] = "Srinagar"
        };

        private readonly DapperContext _context;
        private readonly IBrandSettings _brand;
        private readonly MessageSender _sender;
        private readonly MessageSignal _signal;
        private readonly IDataProtector _protector;
        private readonly ILogger<MessagingRepo> _logger;

        public MessagingRepo(DapperContext context, IBrandSettings brand, MessageSender sender, MessageSignal signal, IDataProtectionProvider protection, ILogger<MessagingRepo> logger)
        {
            _context = context;
            _brand = brand;
            _sender = sender;
            _signal = signal;
            _protector = protection.CreateProtector("ClothingBrand.Messaging.Secret.v1");
            _logger = logger;
        }

        // ---------------------------------------------------------------- queue

        public async Task QueueOrderEventAsync(Guid orderId, string orderEvent, string? reference = null)
        {
            // Sample orders must never message a real person.
            if (DemoMode.IsActive) return;

            try
            {
                using var connection = _context.CreateConnection();
                var settings = await ReadSettingsAsync(connection);
                if (settings == null || !(settings.WhatsAppEnabled || settings.SmsEnabled)) return;

                var templates = (await connection.QueryAsync<MessageTemplateDto>(
                    "SELECT * FROM MessageTemplates WHERE Event = @orderEvent AND (WhatsAppOn OR SmsOn)", new { orderEvent })).ToList();
                if (templates.Count == 0) return;

                var order = await connection.QueryFirstOrDefaultAsync<OrderFacts>(@"
                    SELECT o.OrderNumber, o.TotalAmount, o.PaymentMethod, a.FullName, a.PhoneNumber, a.City, u.PhoneNumber AS AccountPhone
                    FROM Orders o
                    LEFT JOIN Addresses a ON a.Id = o.ShippingAddressId
                    LEFT JOIN Users u ON u.Id = o.CustomerId
                    WHERE o.Id = @orderId", new { orderId });
                if (order == null) return;

                var lines = (await connection.QueryAsync<(string Name, string? Size, int Quantity)>(
                    "SELECT ProductName, Size, Quantity FROM OrderItems WHERE OrderId = @orderId ORDER BY ProductName", new { orderId })).ToList();

                var values = new Dictionary<string, string>
                {
                    ["customer"] = FirstName(order.FullName),
                    ["order"] = order.OrderNumber,
                    ["amount"] = Rupees(order.TotalAmount),
                    ["brand"] = await BrandNameAsync(),
                    ["phone"] = order.PhoneNumber ?? order.AccountPhone ?? "",
                    ["items"] = Items(lines),
                    ["payment"] = Payment(order.PaymentMethod),
                    ["city"] = order.City ?? ""
                };

                var queued = 0;
                foreach (var template in templates)
                {
                    var forOwner = template.Audience == "owner";
                    // The owner calls people by their whole name.
                    var own = forOwner ? new Dictionary<string, string>(values) { ["customer"] = order.FullName?.Trim() ?? "" } : values;
                    var numbers = forOwner
                        ? SplitNumbers(settings.OwnerNumbers)
                        : [order.PhoneNumber is { Length: > 0 } phone ? phone : order.AccountPhone ?? ""];

                    foreach (var number in numbers)
                    {
                        var to = NormalizeNumber(number, settings.CountryCode);
                        if (settings.WhatsAppEnabled && template.WhatsAppOn) queued += await AddAsync(connection, template, "whatsapp", to, number, own, order.OrderNumber, reference ?? orderId.ToString());
                        if (settings.SmsEnabled && template.SmsOn) queued += await AddAsync(connection, template, "sms", to, number, own, order.OrderNumber, reference ?? orderId.ToString());
                    }
                }
                if (queued > 0) _signal.Wake();
            }
            catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UndefinedTable)
            {
                // Migration not run yet: there is nothing to send with.
            }
            catch (Exception ex)
            {
                // The order is already saved. A message must never undo or delay that.
                _logger.LogError(ex, "Could not queue {Event} messages for order {OrderId}", orderEvent, orderId);
            }
        }

        private static Task<int> AddAsync(IDbConnection connection, MessageTemplateDto template, string channel, string? to, string typed, Dictionary<string, string> values, string orderNumber, string reference)
        {
            var (text, ordered) = Fill(template.Text, values);
            return connection.ExecuteAsync(@"
                INSERT INTO MessageLogs (Reference, OrderNumber, Event, Audience, Channel, Recipient, Text, Params, Status, Error)
                VALUES (@reference, @orderNumber, @Event, @Audience, @channel, @recipient, @text, @parameters::jsonb, @status, @error)
                ON CONFLICT DO NOTHING",
                new
                {
                    reference, orderNumber, template.Event, template.Audience, channel, text,
                    recipient = to ?? typed[..Math.Min(typed.Length, 20)],
                    parameters = JsonSerializer.Serialize(ordered),
                    status = to == null ? "Failed" : "Queued",
                    error = to == null ? "This is not a complete phone number." : null
                });
        }

        public async Task<bool> SendWaitingAsync(CancellationToken stop)
        {
            using var connection = _context.CreateConnection();
            try
            {
                while (!stop.IsCancellationRequested)
                {
                    // Taken one at a time, and skipped when another copy of the API has it. A message left
                    // in "Sending" for ten minutes was cut off by a restart, so it gets another try.
                    var next = await connection.QueryFirstOrDefaultAsync<Waiting>($@"
                        UPDATE MessageLogs SET Status = 'Sending', Attempts = Attempts + 1, NextAttemptAt = {Now} + INTERVAL '10 minutes'
                        WHERE Id = (SELECT Id FROM MessageLogs WHERE Status IN ('Queued', 'Sending') AND NextAttemptAt <= {Now} ORDER BY CreatedAt LIMIT 1 FOR UPDATE SKIP LOCKED)
                        RETURNING Id, Event, Audience, Channel, Recipient, Text, Params::text AS Params, Attempts");
                    if (next == null) return true;

                    var (result, provider) = await SendOneAsync(connection, next, stop);
                    var again = !result.Ok && result.TryLater && next.Attempts < MaxAttempts;
                    await connection.ExecuteAsync($@"
                        UPDATE MessageLogs SET Status = @status, Provider = @provider, ProviderMessageId = @MessageId, Error = @Error,
                               SentAt = CASE WHEN @Ok THEN {Now} END,
                               NextAttemptAt = {Now} + (@minutes * INTERVAL '1 minute')
                        WHERE Id = @Id",
                        new { next.Id, status = result.Ok ? "Sent" : again ? "Queued" : "Failed", provider, result.MessageId, result.Error, result.Ok, minutes = again ? Math.Pow(5, next.Attempts - 1) : 0 });
                }
                return true;
            }
            catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UndefinedTable)
            {
                return false;
            }
        }

        private async Task<(SendResult Result, string Provider)> SendOneAsync(IDbConnection connection, Waiting message, CancellationToken stop)
        {
            var settings = await ReadSettingsAsync(connection);
            var whatsApp = message.Channel == "whatsapp";
            var provider = whatsApp ? settings!.WhatsAppProvider : settings!.SmsProvider;
            if (!(whatsApp ? settings.WhatsAppEnabled : settings.SmsEnabled))
                return (new SendResult(false, Error: $"{(whatsApp ? "WhatsApp" : "SMS")} was switched off before this was sent."), provider);

            var template = await connection.QueryFirstOrDefaultAsync<MessageTemplateDto>(
                "SELECT * FROM MessageTemplates WHERE Event = @Event AND Audience = @Audience", new { message.Event, message.Audience });
            return (await SendAsync(settings, message.Channel, message.Recipient, message.Text, JsonSerializer.Deserialize<List<string>>(message.Params) ?? [], template, stop), provider);
        }

        private Task<SendResult> SendAsync(Settings settings, string channel, string recipient, string text, List<string> values, MessageTemplateDto? template, CancellationToken stop)
        {
            MessageKeys keys;
            try
            {
                keys = new MessageKeys(settings.MetaPhoneNumberId, Open(settings.MetaAccessToken), settings.TwilioAccountSid, Open(settings.TwilioAuthToken),
                    settings.TwilioWhatsAppFrom, settings.TwilioSmsFrom, Open(settings.Msg91AuthKey));
            }
            catch (System.Security.Cryptography.CryptographicException)
            {
                // Happens when the site moves to another server without its key files.
                return Task.FromResult(new SendResult(false, Error: "The saved key cannot be read on this server. Enter it again under Setup."));
            }

            var whatsApp = channel == "whatsapp";
            return _sender.SendAsync(channel, whatsApp ? settings.WhatsAppProvider : settings.SmsProvider, keys,
                new OutgoingMessage(recipient, text, values, (whatsApp ? template?.WhatsAppTemplate : template?.SmsTemplateId) ?? "", template?.WhatsAppLanguage ?? "en"), stop);
        }

        // ---------------------------------------------------------------- settings

        public async Task<MessagingSettingsDto?> GetSettingsAsync()
        {
            using var connection = _context.CreateConnection();
            try
            {
                var s = await ReadSettingsAsync(connection);
                return s == null ? new MessagingSettingsDto() : new MessagingSettingsDto
                {
                    WhatsAppEnabled = s.WhatsAppEnabled, WhatsAppProvider = s.WhatsAppProvider, SmsEnabled = s.SmsEnabled, SmsProvider = s.SmsProvider,
                    OwnerNumbers = s.OwnerNumbers, CountryCode = s.CountryCode, MetaPhoneNumberId = s.MetaPhoneNumberId, HasMetaAccessToken = Has(s.MetaAccessToken),
                    TwilioAccountSid = s.TwilioAccountSid, HasTwilioAuthToken = Has(s.TwilioAuthToken), TwilioWhatsAppFrom = s.TwilioWhatsAppFrom, TwilioSmsFrom = s.TwilioSmsFrom,
                    HasMsg91AuthKey = Has(s.Msg91AuthKey)
                };
            }
            catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UndefinedTable)
            {
                return null;
            }
        }

        public async Task<string?> SaveSettingsAsync(MessagingSettingsSaveDto n)
        {
            if (!WhatsAppProviders.Contains(n.WhatsAppProvider)) return "Choose who sends your WhatsApp messages.";
            if (!SmsProviders.Contains(n.SmsProvider)) return "Choose who sends your SMS.";

            var country = new string((n.CountryCode ?? "").Where(char.IsAsciiDigit).ToArray());
            if (country.Length is < 1 or > 3) return "Enter the country code, such as 91.";

            var owners = SplitNumbers(n.OwnerNumbers);
            if (owners.Count > 5) return "Use up to five owner numbers.";
            foreach (var number in owners)
                if (NormalizeNumber(number, country) == null) return $"{number} is not a complete phone number.";

            using var connection = _context.CreateConnection();
            var old = await ReadSettingsAsync(connection) ?? new Settings();
            var next = new Settings
            {
                WhatsAppEnabled = n.WhatsAppEnabled, WhatsAppProvider = n.WhatsAppProvider, SmsEnabled = n.SmsEnabled, SmsProvider = n.SmsProvider,
                OwnerNumbers = string.Join(", ", owners), CountryCode = country,
                MetaPhoneNumberId = Clean(n.MetaPhoneNumberId), MetaAccessToken = Keep(n.MetaAccessToken, old.MetaAccessToken),
                TwilioAccountSid = Clean(n.TwilioAccountSid), TwilioAuthToken = Keep(n.TwilioAuthToken, old.TwilioAuthToken),
                TwilioWhatsAppFrom = Clean(n.TwilioWhatsAppFrom), TwilioSmsFrom = Clean(n.TwilioSmsFrom),
                Msg91AuthKey = Keep(n.Msg91AuthKey, old.Msg91AuthKey)
            };
            if (next.WhatsAppEnabled && Missing(next, "whatsapp") is { } w) return $"To turn on WhatsApp, {w}";
            if (next.SmsEnabled && Missing(next, "sms") is { } m) return $"To turn on SMS, {m}";

            await connection.ExecuteAsync(@"
                INSERT INTO MessagingSettings (Id, WhatsAppEnabled, WhatsAppProvider, SmsEnabled, SmsProvider, OwnerNumbers, CountryCode, MetaPhoneNumberId, MetaAccessToken,
                    TwilioAccountSid, TwilioAuthToken, TwilioWhatsAppFrom, TwilioSmsFrom, Msg91AuthKey, UpdatedAt)
                VALUES (1, @WhatsAppEnabled, @WhatsAppProvider, @SmsEnabled, @SmsProvider, @OwnerNumbers, @CountryCode, @MetaPhoneNumberId, @MetaAccessToken,
                    @TwilioAccountSid, @TwilioAuthToken, @TwilioWhatsAppFrom, @TwilioSmsFrom, @Msg91AuthKey, CURRENT_TIMESTAMP)
                ON CONFLICT (Id) DO UPDATE SET WhatsAppEnabled = EXCLUDED.WhatsAppEnabled, WhatsAppProvider = EXCLUDED.WhatsAppProvider, SmsEnabled = EXCLUDED.SmsEnabled,
                    SmsProvider = EXCLUDED.SmsProvider, OwnerNumbers = EXCLUDED.OwnerNumbers, CountryCode = EXCLUDED.CountryCode, MetaPhoneNumberId = EXCLUDED.MetaPhoneNumberId,
                    MetaAccessToken = EXCLUDED.MetaAccessToken, TwilioAccountSid = EXCLUDED.TwilioAccountSid, TwilioAuthToken = EXCLUDED.TwilioAuthToken,
                    TwilioWhatsAppFrom = EXCLUDED.TwilioWhatsAppFrom, TwilioSmsFrom = EXCLUDED.TwilioSmsFrom, Msg91AuthKey = EXCLUDED.Msg91AuthKey, UpdatedAt = EXCLUDED.UpdatedAt", next);
            return null;
        }

        /// <summary>What the chosen provider still needs, as the end of a sentence, or null.</summary>
        private static string? Missing(Settings s, string channel) => (channel, channel == "whatsapp" ? s.WhatsAppProvider : s.SmsProvider) switch
        {
            ("whatsapp", "Meta") when !Has(s.MetaPhoneNumberId) || !Has(s.MetaAccessToken) => "enter the phone number ID and access token from Meta.",
            ("whatsapp", "Twilio") when !Has(s.TwilioAccountSid) || !Has(s.TwilioAuthToken) || !Has(s.TwilioWhatsAppFrom) => "enter the Twilio account SID, auth token and WhatsApp number.",
            ("sms", "Twilio") when !Has(s.TwilioAccountSid) || !Has(s.TwilioAuthToken) || !Has(s.TwilioSmsFrom) => "enter the Twilio account SID, auth token and SMS sender.",
            ("sms", "Msg91") when !Has(s.Msg91AuthKey) => "enter the auth key from MSG91.",
            _ => null
        };

        // ---------------------------------------------------------------- messages

        public async Task<List<MessageTemplateDto>> GetTemplatesAsync()
        {
            using var connection = _context.CreateConnection();
            return (await connection.QueryAsync<MessageTemplateDto>("SELECT * FROM MessageTemplates ORDER BY Audience, SortOrder")).ToList();
        }

        public async Task<string?> SaveTemplateAsync(MessageTemplateDto t)
        {
            var text = (t.Text ?? "").Trim();
            if (text.Length == 0) return "Write the message.";
            if (text.Length > MaxTextLength) return $"Keep the message under {MaxTextLength} characters.";
            var unknown = Blank().Matches(text).Select(m => m.Groups[1].Value).FirstOrDefault(name => !Sample.ContainsKey(name));
            if (unknown != null) return $"{{{{{unknown}}}}} is not something a message can fill in.";
            // WhatsApp turns down templates like this, so it is better said here.
            if (text.StartsWith("{{") || text.EndsWith("}}")) return "A message cannot start or end with a blank. Add a word or a full stop.";

            using var connection = _context.CreateConnection();
            var saved = await connection.ExecuteAsync(@"
                UPDATE MessageTemplates SET Text = @text, WhatsAppOn = @WhatsAppOn, SmsOn = @SmsOn, WhatsAppTemplate = @whatsAppTemplate,
                    WhatsAppLanguage = @language, SmsTemplateId = @smsTemplateId, UpdatedAt = CURRENT_TIMESTAMP
                WHERE Event = @Event AND Audience = @Audience",
                new { text, t.WhatsAppOn, t.SmsOn, whatsAppTemplate = Clean(t.WhatsAppTemplate) ?? "", language = Clean(t.WhatsAppLanguage) ?? "en", smsTemplateId = Clean(t.SmsTemplateId) ?? "", t.Event, t.Audience });
            return saved > 0 ? null : "This message does not exist.";
        }

        public async Task<(bool Ok, string Message)> SendTestAsync(MessageTestDto test)
        {
            if (test.Channel is not ("whatsapp" or "sms")) return (false, "Choose WhatsApp or SMS.");
            using var connection = _context.CreateConnection();
            var settings = await ReadSettingsAsync(connection) ?? new Settings();
            if (Missing(settings, test.Channel) is { } missing) return (false, $"First {missing}");
            var to = NormalizeNumber(test.Phone, settings.CountryCode);
            if (to == null) return (false, "Enter a complete phone number.");
            var template = await connection.QueryFirstOrDefaultAsync<MessageTemplateDto>("SELECT * FROM MessageTemplates WHERE Event = @Event AND Audience = @Audience", new { test.Event, test.Audience });
            if (template == null) return (false, "Choose a message.");

            var (text, values) = Fill(template.Text, new Dictionary<string, string>(Sample) { ["brand"] = await BrandNameAsync() });
            var result = await SendAsync(settings, test.Channel, to, text, values, template, CancellationToken.None);
            await connection.ExecuteAsync($@"
                INSERT INTO MessageLogs (OrderNumber, Event, Audience, Channel, Recipient, Text, Params, Status, Provider, ProviderMessageId, Error, Attempts, SentAt)
                VALUES ('Test', @Event, @Audience, @Channel, @to, @text, @parameters::jsonb, @status, @provider, @MessageId, @Error, 1, CASE WHEN @Ok THEN {Now} END)",
                new { test.Event, test.Audience, test.Channel, to, text, parameters = JsonSerializer.Serialize(values), status = result.Ok ? "Sent" : "Failed", provider = test.Channel == "whatsapp" ? settings.WhatsAppProvider : settings.SmsProvider, result.MessageId, result.Error, result.Ok });
            return result.Ok ? (true, $"Sent to +{to}. Check the phone.") : (false, result.Error ?? "The message was not sent.");
        }

        public async Task<(bool WhatsApp, bool Sms)> GetCustomerChannelsAsync()
        {
            using var connection = _context.CreateConnection();
            try
            {
                return await connection.QueryFirstOrDefaultAsync<(bool, bool)>(@"
                    SELECT s.WhatsAppEnabled AND t.WhatsAppOn, s.SmsEnabled AND t.SmsOn
                    FROM MessagingSettings s JOIN MessageTemplates t ON t.Event = 'order_placed' AND t.Audience = 'customer'");
            }
            catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UndefinedTable)
            {
                return (false, false);
            }
        }

        // ---------------------------------------------------------------- history

        public async Task<MessageLogPageDto> GetLogsAsync(string? status, string? search, int page, int pageSize)
        {
            using var connection = _context.CreateConnection();
            const string where = @"WHERE (@status = '' OR Status = @status OR (@status = 'Queued' AND Status = 'Sending'))
                AND (@search = '' OR OrderNumber ILIKE @like OR Recipient LIKE @like)";
            search = (search ?? "").Trim();
            var args = new { status = status ?? "", search, like = $"%{search.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_")}%", take = pageSize, skip = (page - 1) * pageSize };

            var result = new MessageLogPageDto
            {
                Items = (await connection.QueryAsync<MessageLogDto>($"SELECT * FROM MessageLogs {where} ORDER BY CreatedAt DESC LIMIT @take OFFSET @skip", args)).ToList(),
                Total = await connection.ExecuteScalarAsync<int>($"SELECT COUNT(*) FROM MessageLogs {where}", args)
            };
            (result.Sent24h, result.Failed24h, result.Waiting) = await connection.QuerySingleAsync<(int, int, int)>($@"
                SELECT COUNT(*) FILTER (WHERE Status = 'Sent' AND CreatedAt > {Now} - INTERVAL '1 day')::int,
                       COUNT(*) FILTER (WHERE Status = 'Failed' AND CreatedAt > {Now} - INTERVAL '1 day')::int,
                       COUNT(*) FILTER (WHERE Status IN ('Queued', 'Sending'))::int
                FROM MessageLogs");
            foreach (var item in result.Items)
            {
                // Stored as UTC without saying so; the browser needs to know to show local time.
                item.CreatedAt = DateTime.SpecifyKind(item.CreatedAt, DateTimeKind.Utc);
                if (item.SentAt is { } sent) item.SentAt = DateTime.SpecifyKind(sent, DateTimeKind.Utc);
            }
            return result;
        }

        public async Task<bool> SendAgainAsync(Guid id)
        {
            using var connection = _context.CreateConnection();
            var settings = await ReadSettingsAsync(connection) ?? new Settings();
            // Read again from what was saved, so a corrected number or country code counts.
            var recipient = await connection.ExecuteScalarAsync<string>("SELECT Recipient FROM MessageLogs WHERE Id = @id AND Status = 'Failed' AND Reference IS NOT NULL", new { id });
            if (recipient == null || NormalizeNumber(recipient, settings.CountryCode) == null) return false;
            var queued = await connection.ExecuteAsync($"UPDATE MessageLogs SET Status = 'Queued', Attempts = 0, Error = NULL, NextAttemptAt = {Now} WHERE Id = @id AND Status = 'Failed'", new { id }) > 0;
            if (queued) _signal.Wake();
            return queued;
        }

        // ---------------------------------------------------------------- helpers

        private static Task<Settings?> ReadSettingsAsync(IDbConnection connection)
            => connection.QueryFirstOrDefaultAsync<Settings>("SELECT * FROM MessagingSettings WHERE Id = 1");

        private async Task<string> BrandNameAsync() => (await _brand.GetActiveThemeAsync())?.BrandName is { Length: > 0 } name ? name : "our store";

        /// <summary>The finished text, and the same values in the order the blanks appear, which is how providers want them.</summary>
        private static (string Text, List<string> Values) Fill(string template, IReadOnlyDictionary<string, string> values)
        {
            var ordered = new List<string>();
            var text = Blank().Replace(template, m =>
            {
                var value = values.GetValueOrDefault(m.Groups[1].Value, "");
                ordered.Add(value);
                return value;
            });
            return (text, ordered);
        }

        /// <summary>Digits with the country code, or null when it cannot be a phone number.</summary>
        internal static string? NormalizeNumber(string? typed, string countryCode)
        {
            typed = (typed ?? "").Trim();
            var digits = new string(typed.Where(char.IsAsciiDigit).ToArray());
            var international = typed.StartsWith('+') || digits.StartsWith("00");
            digits = digits.TrimStart('0');
            if (!international && digits.Length == 10) digits = countryCode + digits;
            return digits.Length is >= 11 and <= 15 ? digits : null;
        }

        private static List<string> SplitNumbers(string? numbers)
            => (numbers ?? "").Split([',', ';', '\n'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).Distinct().ToList();

        private static string FirstName(string? fullName) => fullName?.Split(' ', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? "there";

        // "Rs." and not the rupee sign: one such character makes an SMS cost up to three times as much.
        private static string Rupees(decimal amount) => "Rs. " + amount.ToString(amount == Math.Truncate(amount) ? "N0" : "N2", CultureInfo.GetCultureInfo("en-IN"));

        private static string Items(List<(string Name, string? Size, int Quantity)> lines)
        {
            var shown = string.Join(", ", lines.Take(3).Select(l => $"{l.Name}{(string.IsNullOrEmpty(l.Size) ? "" : " " + l.Size)} x {l.Quantity}"));
            return lines.Count > 3 ? $"{shown} and {lines.Count - 3} more" : shown;
        }

        private static string Payment(string? method) => method?.Replace(" ", "").ToLowerInvariant() switch
        {
            null or "" => "Not given",
            "cod" or "cashondelivery" => "Cash on delivery",
            _ => method
        };

        private string? Open(string? secret) => Has(secret) ? _protector.Unprotect(secret!) : null;
        private string? Keep(string? typed, string? saved) => Clean(typed) is { } secret ? _protector.Protect(secret) : saved;
        private static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
        private static bool Has(string? s) => !string.IsNullOrEmpty(s);

        [GeneratedRegex(@"\{\{\s*([a-zA-Z_]+)\s*\}\}")]
        private static partial Regex Blank();

        private sealed class Settings
        {
            public bool WhatsAppEnabled { get; set; }
            public string WhatsAppProvider { get; set; } = "Meta";
            public bool SmsEnabled { get; set; }
            public string SmsProvider { get; set; } = "Msg91";
            public string OwnerNumbers { get; set; } = "";
            public string CountryCode { get; set; } = "91";
            public string? MetaPhoneNumberId { get; set; }
            public string? MetaAccessToken { get; set; }
            public string? TwilioAccountSid { get; set; }
            public string? TwilioAuthToken { get; set; }
            public string? TwilioWhatsAppFrom { get; set; }
            public string? TwilioSmsFrom { get; set; }
            public string? Msg91AuthKey { get; set; }
        }

        private sealed class OrderFacts
        {
            public string OrderNumber { get; set; } = "";
            public decimal TotalAmount { get; set; }
            public string? PaymentMethod { get; set; }
            public string? FullName { get; set; }
            public string? PhoneNumber { get; set; }
            public string? City { get; set; }
            public string? AccountPhone { get; set; }
        }

        private sealed class Waiting
        {
            public Guid Id { get; set; }
            public string Event { get; set; } = "";
            public string Audience { get; set; } = "";
            public string Channel { get; set; } = "";
            public string Recipient { get; set; } = "";
            public string Text { get; set; } = "";
            public string Params { get; set; } = "[]";
            public int Attempts { get; set; }
        }
    }
}
