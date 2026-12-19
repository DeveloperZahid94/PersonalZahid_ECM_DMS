using ClothingBrand.API.Data;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using ClothingBrand.API.ServicesRepo.EmailProviders;
using Dapper;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    public class EmailServiceRepo : IEmailService
    {
        private readonly DapperContext _context;
        private readonly ILogger<EmailServiceRepo> _logger;
        private readonly IBrandSettings _brandSettings;
        private readonly BrevoEmailProvider _brevoProvider;
        private readonly ResendEmailProvider _resendProvider;
        private readonly string _encryptionKey;
        private readonly string _shopUrl;

        public EmailServiceRepo(
            DapperContext context,
            ILogger<EmailServiceRepo> logger,
            IBrandSettings brandSettings,
            BrevoEmailProvider brevoProvider,
            ResendEmailProvider resendProvider,
            IConfiguration configuration)
        {
            _context = context;
            _logger = logger;
            _brandSettings = brandSettings;
            _brevoProvider = brevoProvider;
            _resendProvider = resendProvider;
            _encryptionKey = configuration["EmailService:EncryptionKey"]
                ?? "DefaultEncryptionKey32CharsLong!";
            // RENDER_EXTERNAL_URL is the shop's address on Render, set by Render itself.
            _shopUrl = (configuration["PublicUrl"] ?? configuration["RENDER_EXTERNAL_URL"] ?? "http://localhost:4200").TrimEnd('/');
        }

        #region Core Email Sending

        public async Task<SendEmailResult> SendEmailAsync(SendEmailRequest request)
        {
            var settings = await GetSettingsInternalAsync();

            if (settings == null || !settings.isemailserviceenabled)
            {
                _logger.LogWarning("Email service is disabled. Email to {To} not sent.", request.To);
                return new SendEmailResult
                {
                    Success = false,
                    ErrorMessage = "Email service is disabled",
                    Provider = "None"
                };
            }

            string activeProvider = settings.activeprovider;
            var provider = GetConfiguredProvider(activeProvider, settings);

            if (provider == null)
            {
                _logger.LogError("Active provider {Provider} is not configured", activeProvider);
                return new SendEmailResult
                {
                    Success = false,
                    ErrorMessage = $"Provider {activeProvider} is not configured",
                    Provider = activeProvider
                };
            }

            // Try to send with active provider
            var result = await provider.SendAsync(request.To, request.Subject, request.HtmlBody, request.TextBody);

            // If failed and fallback is enabled, try fallback provider
            if (!result.Success && settings.enablefallback && !string.IsNullOrEmpty((string?)settings.fallbackprovider))
            {
                string fallbackProvider = settings.fallbackprovider;
                _logger.LogWarning("Primary provider {Primary} failed, attempting fallback to {Fallback}",
                    activeProvider, fallbackProvider);

                var fallback = GetConfiguredProvider(fallbackProvider, settings);
                if (fallback != null)
                {
                    result = await fallback.SendAsync(request.To, request.Subject, request.HtmlBody, request.TextBody);
                }
            }

            // Log the email attempt
            await LogEmailAsync(result.Provider, request.EmailType, request.To, request.Subject,
                result.Success ? "Sent" : "Failed", result.ErrorMessage, result.MessageId);

            return result;
        }

        public async Task<SendEmailResult> SendPasswordResetEmailAsync(string email, string userName, string resetCode)
        {
            var template = await GetTemplateByKeyInternalAsync("password_reset");
            if (template == null)
            {
                _logger.LogError("Password reset email template not found");
                return new SendEmailResult { Success = false, ErrorMessage = "Password reset template not found", Provider = "None" };
            }

            var brandTheme = await _brandSettings.GetActiveThemeAsync();

            var variables = new Dictionary<string, string>
            {
                ["userName"] = userName,
                ["resetCode"] = resetCode,
                ["expiryMinutes"] = "60",
                ["brandName"] = brandTheme?.BrandName ?? "Our Store",
                ["primaryColor"] = brandTheme?.PrimaryColor ?? "#53d22d",
                ["primaryDark"] = brandTheme?.PrimaryDark ?? "#3ba821",
                ["copyrightText"] = brandTheme?.CopyrightText ?? ""
            };

            var subject = ReplaceVariables(template.subject, variables);
            var htmlBody = ReplaceVariables(template.htmlbody, variables);
            var textBody = template.textbody != null ? ReplaceVariables((string)template.textbody, variables) : null;

            return await SendEmailAsync(new SendEmailRequest
            {
                To = email,
                Subject = subject,
                HtmlBody = htmlBody,
                TextBody = textBody,
                EmailType = "PasswordReset"
            });
        }

        public async Task<SendEmailResult> SendOtpLoginEmailAsync(string email, string otpCode)
        {
            var template = await GetTemplateByKeyInternalAsync("otp_login");
            if (template == null)
            {
                _logger.LogError("OTP login email template not found");
                return new SendEmailResult { Success = false, ErrorMessage = "OTP login template not found", Provider = "None" };
            }

            var brandTheme = await _brandSettings.GetActiveThemeAsync();

            var variables = new Dictionary<string, string>
            {
                ["otpCode"] = otpCode,
                ["expiryMinutes"] = "10",
                ["brandName"] = brandTheme?.BrandName ?? "Our Store",
                ["primaryColor"] = brandTheme?.PrimaryColor ?? "#53d22d",
                ["primaryDark"] = brandTheme?.PrimaryDark ?? "#3ba821",
                ["copyrightText"] = brandTheme?.CopyrightText ?? ""
            };

            var subject = ReplaceVariables(template.subject, variables);
            var htmlBody = ReplaceVariables(template.htmlbody, variables);
            var textBody = template.textbody != null ? ReplaceVariables((string)template.textbody, variables) : null;

            return await SendEmailAsync(new SendEmailRequest
            {
                To = email,
                Subject = subject,
                HtmlBody = htmlBody,
                TextBody = textBody,
                EmailType = "OTPLogin"
            });
        }

        public async Task<SendEmailResult> SendWelcomeEmailAsync(string email, string userName)
        {
            var template = await GetTemplateByKeyInternalAsync("welcome");
            if (template == null)
            {
                _logger.LogWarning("Welcome email template not found");
                return new SendEmailResult { Success = false, ErrorMessage = "Welcome template not found", Provider = "None" };
            }

            var brandTheme = await _brandSettings.GetActiveThemeAsync();

            var variables = new Dictionary<string, string>
            {
                ["userName"] = userName,
                ["brandName"] = brandTheme?.BrandName ?? "Our Store",
                ["primaryColor"] = brandTheme?.PrimaryColor ?? "#53d22d",
                ["primaryDark"] = brandTheme?.PrimaryDark ?? "#3ba821",
                ["copyrightText"] = brandTheme?.CopyrightText ?? "",
                ["shopUrl"] = _shopUrl
            };

            var subject = ReplaceVariables(template.subject, variables);
            var htmlBody = ReplaceVariables(template.htmlbody, variables);
            var textBody = template.textbody != null ? ReplaceVariables((string)template.textbody, variables) : null;

            return await SendEmailAsync(new SendEmailRequest
            {
                To = email,
                Subject = subject,
                HtmlBody = htmlBody,
                TextBody = textBody,
                EmailType = "Welcome"
            });
        }

        public async Task<SendEmailResult> SendOrderConfirmationEmailAsync(OrderEmailDto orderDetails)
        {
            var template = await GetTemplateByKeyInternalAsync("order_confirmation");
            if (template == null)
            {
                _logger.LogError("Order confirmation email template not found");
                return new SendEmailResult { Success = false, ErrorMessage = "Order confirmation template not found", Provider = "None" };
            }

            var brandTheme = await _brandSettings.GetActiveThemeAsync();

            var variables = new Dictionary<string, string>
            {
                ["customerName"] = orderDetails.CustomerName,
                ["orderId"] = orderDetails.OrderId,
                ["orderDate"] = orderDetails.OrderDate.ToString("MMMM dd, yyyy"),
                ["totalAmount"] = orderDetails.TotalAmount.ToString("C", System.Globalization.CultureInfo.GetCultureInfo("en-IN")),
                ["paymentMethod"] = orderDetails.PaymentMethod,
                ["shippingAddress"] = orderDetails.ShippingAddress,
                ["trackOrderUrl"] = orderDetails.TrackOrderUrl ?? $"{_shopUrl}/shop/track-order?order={Uri.EscapeDataString(orderDetails.OrderId)}",
                ["brandName"] = brandTheme?.BrandName ?? "Our Store",
                ["primaryColor"] = brandTheme?.PrimaryColor ?? "#53d22d",
                ["primaryDark"] = brandTheme?.PrimaryDark ?? "#3ba821",
                ["copyrightText"] = brandTheme?.CopyrightText ?? ""
            };

            var subject = ReplaceVariables(template.subject, variables);
            var htmlBody = ReplaceVariables(template.htmlbody, variables);
            var textBody = template.textbody != null ? ReplaceVariables((string)template.textbody, variables) : null;

            return await SendEmailAsync(new SendEmailRequest
            {
                To = orderDetails.CustomerEmail,
                Subject = subject,
                HtmlBody = htmlBody,
                TextBody = textBody,
                EmailType = "OrderConfirmation"
            });
        }

        public async Task<SendEmailResult> SendOrderDeliveredEmailAsync(OrderEmailDto orderDetails)
        {
            var template = await GetTemplateByKeyInternalAsync("order_delivered");
            if (template == null)
            {
                _logger.LogError("Order delivered email template not found");
                return new SendEmailResult { Success = false, ErrorMessage = "Order delivered template not found", Provider = "None" };
            }

            var brandTheme = await _brandSettings.GetActiveThemeAsync();

            var variables = new Dictionary<string, string>
            {
                ["customerName"] = orderDetails.CustomerName,
                ["orderId"] = orderDetails.OrderId,
                ["deliveryDate"] = (orderDetails.DeliveryDate ?? DateTime.UtcNow).ToString("MMMM dd, yyyy"),
                ["shippingAddress"] = orderDetails.ShippingAddress,
                ["shopUrl"] = orderDetails.ShopUrl ?? _shopUrl,
                ["brandName"] = brandTheme?.BrandName ?? "Our Store",
                ["primaryColor"] = brandTheme?.PrimaryColor ?? "#53d22d",
                ["primaryDark"] = brandTheme?.PrimaryDark ?? "#3ba821",
                ["copyrightText"] = brandTheme?.CopyrightText ?? ""
            };

            var subject = ReplaceVariables(template.subject, variables);
            var htmlBody = ReplaceVariables(template.htmlbody, variables);
            var textBody = template.textbody != null ? ReplaceVariables((string)template.textbody, variables) : null;

            return await SendEmailAsync(new SendEmailRequest
            {
                To = orderDetails.CustomerEmail,
                Subject = subject,
                HtmlBody = htmlBody,
                TextBody = textBody,
                EmailType = "OrderDelivered"
            });
        }

        public async Task<SendEmailResult> SendTestEmailAsync(TestEmailDto testDto)
        {
            var settings = await GetSettingsInternalAsync();

            if (settings == null)
            {
                return new SendEmailResult { Success = false, ErrorMessage = "Email settings not found", Provider = "None" };
            }

            string providerName = testDto.Provider ?? settings.activeprovider;
            var provider = GetConfiguredProvider(providerName, settings);

            if (provider == null)
            {
                return new SendEmailResult
                {
                    Success = false,
                    ErrorMessage = $"Provider {providerName} is not configured",
                    Provider = providerName
                };
            }

            var brandTheme = await _brandSettings.GetActiveThemeAsync();
            var brandName = brandTheme?.BrandName ?? "Our Store";

            var subject = $"Test Email from {brandName}";
            var htmlBody = $@"
                <html>
                <body style='font-family: Arial, sans-serif; padding: 20px;'>
                    <h2>Test Email</h2>
                    <p>This is a test email from <strong>{brandName}</strong>.</p>
                    <p>If you received this email, your email service is configured correctly!</p>
                    <p><strong>Provider:</strong> {providerName}</p>
                    <p><strong>Sent at:</strong> {DateTime.UtcNow:yyyy-MM-dd HH:mm:ss} UTC</p>
                </body>
                </html>";

            var result = await provider.SendAsync(testDto.RecipientEmail, subject, htmlBody, null);

            await LogEmailAsync(result.Provider, "Test", testDto.RecipientEmail, subject,
                result.Success ? "Sent" : "Failed", result.ErrorMessage, result.MessageId);

            return result;
        }

        #endregion

        #region Settings Management

        public async Task<EmailServiceSettingsDto?> GetSettingsAsync()
        {
            var settings = await GetSettingsInternalAsync();

            if (settings == null)
                return null;

            return new EmailServiceSettingsDto
            {
                Id = settings.id,
                IsEmailServiceEnabled = settings.isemailserviceenabled,
                ActiveProvider = settings.activeprovider,

                BrevoIsConfigured = settings.brevoisconfigured,
                BrevoSenderEmail = settings.brevosenderemail,
                BrevoSenderName = settings.brevosendername,
                BrevoHasApiKey = !string.IsNullOrEmpty((string?)settings.brevoapikey),

                ResendIsConfigured = settings.resendisconfigured,
                ResendSenderEmail = settings.resendsenderemail,
                ResendSenderName = settings.resendsendername,
                ResendHasApiKey = !string.IsNullOrEmpty((string?)settings.resendapikey),

                EnableFallback = settings.enablefallback,
                FallbackProvider = settings.fallbackprovider,

                MaxEmailsPerMinute = settings.maxemailsperminute,
                MaxEmailsPerHour = settings.maxemailsperhour,

                UpdatedAt = settings.updatedat
            };
        }

        public async Task<bool> UpdateSettingsAsync(EmailServiceSettingsSaveDto settings, string? updatedBy = null)
        {
            using var connection = _context.CreateConnection();

            // Build dynamic SQL to only update provided fields
            var sqlParts = new List<string>
            {
                "IsEmailServiceEnabled = @IsEmailServiceEnabled",
                "ActiveProvider = @ActiveProvider",
                "EnableFallback = @EnableFallback",
                "FallbackProvider = @FallbackProvider",
                "MaxEmailsPerMinute = @MaxEmailsPerMinute",
                "MaxEmailsPerHour = @MaxEmailsPerHour",
                "UpdatedAt = CURRENT_TIMESTAMP"
            };

            // Brevo settings
            if (!string.IsNullOrEmpty(settings.BrevoSenderEmail))
                sqlParts.Add("BrevoSenderEmail = @BrevoSenderEmail");
            if (!string.IsNullOrEmpty(settings.BrevoSenderName))
                sqlParts.Add("BrevoSenderName = @BrevoSenderName");

            // Only update API key if new one is provided
            string? encryptedBrevoKey = null;
            if (!string.IsNullOrEmpty(settings.BrevoApiKey))
            {
                encryptedBrevoKey = EncryptApiKey(settings.BrevoApiKey);
                sqlParts.Add("BrevoApiKey = @BrevoApiKey");
            }

            // Resend settings
            if (!string.IsNullOrEmpty(settings.ResendSenderEmail))
                sqlParts.Add("ResendSenderEmail = @ResendSenderEmail");
            if (!string.IsNullOrEmpty(settings.ResendSenderName))
                sqlParts.Add("ResendSenderName = @ResendSenderName");

            string? encryptedResendKey = null;
            if (!string.IsNullOrEmpty(settings.ResendApiKey))
            {
                encryptedResendKey = EncryptApiKey(settings.ResendApiKey);
                sqlParts.Add("ResendApiKey = @ResendApiKey");
            }

            // In an UPDATE a column still has its old value, so look at what is being saved first.
            sqlParts.Add("BrevoIsConfigured = COALESCE(NULLIF(@BrevoApiKey::text, ''), BrevoApiKey) IS NOT NULL AND COALESCE(NULLIF(@BrevoSenderEmail::text, ''), BrevoSenderEmail) IS NOT NULL");
            sqlParts.Add("ResendIsConfigured = COALESCE(NULLIF(@ResendApiKey::text, ''), ResendApiKey) IS NOT NULL AND COALESCE(NULLIF(@ResendSenderEmail::text, ''), ResendSenderEmail) IS NOT NULL");

            if (!string.IsNullOrEmpty(updatedBy))
                sqlParts.Add("UpdatedBy = @UpdatedBy");

            var sql = $"UPDATE EmailServiceSettings SET {string.Join(", ", sqlParts)}";

            var rowsAffected = await connection.ExecuteAsync(sql, new
            {
                settings.IsEmailServiceEnabled,
                settings.ActiveProvider,
                settings.EnableFallback,
                settings.FallbackProvider,
                settings.MaxEmailsPerMinute,
                settings.MaxEmailsPerHour,
                settings.BrevoSenderEmail,
                settings.BrevoSenderName,
                BrevoApiKey = encryptedBrevoKey,
                settings.ResendSenderEmail,
                settings.ResendSenderName,
                ResendApiKey = encryptedResendKey,
                UpdatedBy = updatedBy
            });

            _logger.LogInformation("Email service settings updated by {UpdatedBy}", updatedBy ?? "System");
            return rowsAffected > 0;
        }

        public async Task<bool> IsEmailServiceEnabledAsync()
        {
            using var connection = _context.CreateConnection();
            var sql = "SELECT IsEmailServiceEnabled FROM EmailServiceSettings LIMIT 1";
            return await connection.QueryFirstOrDefaultAsync<bool>(sql);
        }

        #endregion

        #region Template Management

        public async Task<List<EmailTemplateDto>> GetAllTemplatesAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT Id, TemplateKey, TemplateName, Subject, HtmlBody, TextBody, IsActive, Variables, UpdatedAt
                FROM EmailTemplates
                ORDER BY TemplateName";

            var templates = await connection.QueryAsync<dynamic>(sql);

            return templates.Select(t => new EmailTemplateDto
            {
                Id = t.id,
                TemplateKey = t.templatekey,
                TemplateName = t.templatename,
                Subject = t.subject,
                HtmlBody = t.htmlbody,
                TextBody = t.textbody,
                IsActive = t.isactive,
                Variables = ParseVariables(t.variables),
                UpdatedAt = t.updatedat
            }).ToList();
        }

        public async Task<EmailTemplateDto?> GetTemplateByKeyAsync(string templateKey)
        {
            var template = await GetTemplateByKeyInternalAsync(templateKey);

            if (template == null)
                return null;

            return new EmailTemplateDto
            {
                Id = template.id,
                TemplateKey = template.templatekey,
                TemplateName = template.templatename,
                Subject = template.subject,
                HtmlBody = template.htmlbody,
                TextBody = template.textbody,
                IsActive = template.isactive,
                Variables = ParseVariables(template.variables),
                UpdatedAt = template.updatedat
            };
        }

        public async Task<bool> UpdateTemplateAsync(string templateKey, EmailTemplateSaveDto template)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                UPDATE EmailTemplates SET
                    Subject = @Subject,
                    HtmlBody = @HtmlBody,
                    TextBody = @TextBody,
                    IsActive = @IsActive,
                    UpdatedAt = CURRENT_TIMESTAMP
                WHERE TemplateKey = @TemplateKey";

            var rowsAffected = await connection.ExecuteAsync(sql, new
            {
                TemplateKey = templateKey,
                template.Subject,
                template.HtmlBody,
                template.TextBody,
                template.IsActive
            });

            _logger.LogInformation("Email template {TemplateKey} updated", templateKey);
            return rowsAffected > 0;
        }

        #endregion

        #region Logs

        public async Task<List<EmailLogDto>> GetEmailLogsAsync(EmailLogFilterDto filter)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT Id, Provider, EmailType, RecipientEmail, Subject, Status, ErrorMessage, RetryCount, SentAt, CreatedAt
                FROM EmailLogs
                WHERE 1=1";

            var parameters = new DynamicParameters();

            if (!string.IsNullOrEmpty(filter.Provider))
            {
                sql += " AND Provider = @Provider";
                parameters.Add("Provider", filter.Provider);
            }

            if (!string.IsNullOrEmpty(filter.EmailType))
            {
                sql += " AND EmailType = @EmailType";
                parameters.Add("EmailType", filter.EmailType);
            }

            if (!string.IsNullOrEmpty(filter.Status))
            {
                sql += " AND Status = @Status";
                parameters.Add("Status", filter.Status);
            }

            if (!string.IsNullOrEmpty(filter.RecipientEmail))
            {
                sql += " AND RecipientEmail ILIKE @RecipientEmail";
                parameters.Add("RecipientEmail", $"%{filter.RecipientEmail}%");
            }

            if (filter.FromDate.HasValue)
            {
                sql += " AND CreatedAt >= @FromDate";
                parameters.Add("FromDate", filter.FromDate.Value);
            }

            if (filter.ToDate.HasValue)
            {
                sql += " AND CreatedAt <= @ToDate";
                parameters.Add("ToDate", filter.ToDate.Value);
            }

            sql += " ORDER BY CreatedAt DESC";
            sql += " LIMIT @PageSize OFFSET @Offset";

            parameters.Add("PageSize", filter.PageSize);
            parameters.Add("Offset", (filter.Page - 1) * filter.PageSize);

            var logs = await connection.QueryAsync<dynamic>(sql, parameters);

            return logs.Select(l => new EmailLogDto
            {
                Id = l.id,
                Provider = l.provider,
                EmailType = l.emailtype,
                RecipientEmail = l.recipientemail,
                Subject = l.subject,
                Status = l.status,
                ErrorMessage = l.errormessage,
                RetryCount = l.retrycount,
                SentAt = l.sentat,
                CreatedAt = l.createdat,
                TimeAgo = GetTimeAgo(l.createdat)
            }).ToList();
        }

        public async Task<int> GetEmailLogsTotalCountAsync(EmailLogFilterDto filter)
        {
            using var connection = _context.CreateConnection();

            var sql = "SELECT COUNT(*) FROM EmailLogs WHERE 1=1";
            var parameters = new DynamicParameters();

            if (!string.IsNullOrEmpty(filter.Provider))
            {
                sql += " AND Provider = @Provider";
                parameters.Add("Provider", filter.Provider);
            }

            if (!string.IsNullOrEmpty(filter.EmailType))
            {
                sql += " AND EmailType = @EmailType";
                parameters.Add("EmailType", filter.EmailType);
            }

            if (!string.IsNullOrEmpty(filter.Status))
            {
                sql += " AND Status = @Status";
                parameters.Add("Status", filter.Status);
            }

            if (!string.IsNullOrEmpty(filter.RecipientEmail))
            {
                sql += " AND RecipientEmail ILIKE @RecipientEmail";
                parameters.Add("RecipientEmail", $"%{filter.RecipientEmail}%");
            }

            if (filter.FromDate.HasValue)
            {
                sql += " AND CreatedAt >= @FromDate";
                parameters.Add("FromDate", filter.FromDate.Value);
            }

            if (filter.ToDate.HasValue)
            {
                sql += " AND CreatedAt <= @ToDate";
                parameters.Add("ToDate", filter.ToDate.Value);
            }

            return await connection.QueryFirstOrDefaultAsync<int>(sql, parameters);
        }

        #endregion

        #region Private Helpers

        private async Task<dynamic?> GetSettingsInternalAsync()
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT
                    Id, IsEmailServiceEnabled, ActiveProvider,
                    BrevoApiKey, BrevoSenderEmail, BrevoSenderName, BrevoIsConfigured,
                    ResendApiKey, ResendSenderEmail, ResendSenderName, ResendIsConfigured,
                    EnableFallback, FallbackProvider,
                    MaxEmailsPerMinute, MaxEmailsPerHour,
                    CreatedAt, UpdatedAt, UpdatedBy
                FROM EmailServiceSettings
                LIMIT 1";

            return await connection.QueryFirstOrDefaultAsync<dynamic>(sql);
        }

        private async Task<dynamic?> GetTemplateByKeyInternalAsync(string templateKey)
        {
            using var connection = _context.CreateConnection();

            var sql = @"
                SELECT Id, TemplateKey, TemplateName, Subject, HtmlBody, TextBody, IsActive, Variables, UpdatedAt
                FROM EmailTemplates
                WHERE TemplateKey = @TemplateKey AND IsActive = true";

            return await connection.QueryFirstOrDefaultAsync<dynamic>(sql, new { TemplateKey = templateKey });
        }

        private IEmailProvider? GetConfiguredProvider(string providerName, dynamic settings)
        {
            switch (providerName)
            {
                case "Brevo":
                    if (!settings.brevoisconfigured || string.IsNullOrEmpty((string?)settings.brevoapikey))
                        return null;

                    _brevoProvider.Configure(
                        DecryptApiKey(settings.brevoapikey),
                        settings.brevosenderemail,
                        settings.brevosendername ?? "No Reply"
                    );
                    return _brevoProvider;

                case "Resend":
                    if (!settings.resendisconfigured || string.IsNullOrEmpty((string?)settings.resendapikey))
                        return null;

                    _resendProvider.Configure(
                        DecryptApiKey(settings.resendapikey),
                        settings.resendsenderemail,
                        settings.resendsendername ?? "No Reply"
                    );
                    return _resendProvider;

                default:
                    _logger.LogWarning("Unknown email provider: {Provider}", providerName);
                    return null;
            }
        }

        private async Task LogEmailAsync(string provider, string emailType, string recipient,
            string? subject, string status, string? errorMessage, string? messageId)
        {
            try
            {
                using var connection = _context.CreateConnection();

                var sql = @"
                    INSERT INTO EmailLogs (Provider, EmailType, RecipientEmail, Subject, Status, ErrorMessage, ProviderMessageId, SentAt, CreatedAt)
                    VALUES (@Provider, @EmailType, @RecipientEmail, @Subject, @Status, @ErrorMessage, @ProviderMessageId,
                            CASE WHEN @Status = 'Sent' THEN CURRENT_TIMESTAMP ELSE NULL END, CURRENT_TIMESTAMP)";

                await connection.ExecuteAsync(sql, new
                {
                    Provider = provider,
                    EmailType = emailType,
                    RecipientEmail = recipient,
                    Subject = subject,
                    Status = status,
                    ErrorMessage = errorMessage,
                    ProviderMessageId = messageId
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to log email to database");
            }
        }

        private string ReplaceVariables(string template, Dictionary<string, string> variables)
        {
            foreach (var (key, value) in variables)
            {
                template = template.Replace($"{{{{{key}}}}}", value);
            }
            return template;
        }

        private List<string> ParseVariables(string? variablesJson)
        {
            if (string.IsNullOrEmpty(variablesJson))
                return new List<string>();

            try
            {
                return JsonSerializer.Deserialize<List<string>>(variablesJson) ?? new List<string>();
            }
            catch
            {
                return new List<string>();
            }
        }

        private string EncryptApiKey(string plainText)
        {
            using var aes = Aes.Create();
            aes.Key = Encoding.UTF8.GetBytes(_encryptionKey.PadRight(32).Substring(0, 32));
            aes.GenerateIV();

            using var encryptor = aes.CreateEncryptor();
            var plainBytes = Encoding.UTF8.GetBytes(plainText);
            var cipherBytes = encryptor.TransformFinalBlock(plainBytes, 0, plainBytes.Length);

            var result = new byte[aes.IV.Length + cipherBytes.Length];
            Buffer.BlockCopy(aes.IV, 0, result, 0, aes.IV.Length);
            Buffer.BlockCopy(cipherBytes, 0, result, aes.IV.Length, cipherBytes.Length);

            return Convert.ToBase64String(result);
        }

        private string DecryptApiKey(string cipherText)
        {
            try
            {
                var fullCipher = Convert.FromBase64String(cipherText);

                using var aes = Aes.Create();
                aes.Key = Encoding.UTF8.GetBytes(_encryptionKey.PadRight(32).Substring(0, 32));

                var iv = new byte[16];
                var cipher = new byte[fullCipher.Length - 16];
                Buffer.BlockCopy(fullCipher, 0, iv, 0, iv.Length);
                Buffer.BlockCopy(fullCipher, iv.Length, cipher, 0, cipher.Length);

                aes.IV = iv;
                using var decryptor = aes.CreateDecryptor();
                var plainBytes = decryptor.TransformFinalBlock(cipher, 0, cipher.Length);

                return Encoding.UTF8.GetString(plainBytes);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to decrypt API key");
                return cipherText; // Return as-is if decryption fails (might be unencrypted)
            }
        }

        private string GetTimeAgo(DateTime dateTime)
        {
            var timeSpan = DateTime.UtcNow - dateTime;

            if (timeSpan.TotalSeconds < 60)
                return "just now";
            if (timeSpan.TotalMinutes < 60)
                return $"{(int)timeSpan.TotalMinutes}m ago";
            if (timeSpan.TotalHours < 24)
                return $"{(int)timeSpan.TotalHours}h ago";
            if (timeSpan.TotalDays < 7)
                return $"{(int)timeSpan.TotalDays}d ago";
            if (timeSpan.TotalDays < 30)
                return $"{(int)(timeSpan.TotalDays / 7)}w ago";
            if (timeSpan.TotalDays < 365)
                return $"{(int)(timeSpan.TotalDays / 30)}mo ago";

            return $"{(int)(timeSpan.TotalDays / 365)}y ago";
        }

        #endregion
    }
}
