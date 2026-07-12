using ClothingBrand.API.Attributes;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class EmailServiceController : ApiControllerBase
    {
        private readonly IEmailService _emailService;
        private readonly IBrandSettings _brandSettingsService;
        private readonly ILogger<EmailServiceController> _logger;

        public EmailServiceController(
            IEmailService emailService,
            IBrandSettings brandSettingsService,
            ILogger<EmailServiceController> logger)
        {
            _emailService = emailService;
            _brandSettingsService = brandSettingsService;
            _logger = logger;
        }

        #region Settings

        /// <summary>
        /// Get email service settings (SuperAdmin only)
        /// </summary>
        [HttpGet("settings")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> GetSettings()
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var settings = await _emailService.GetSettingsAsync();

                if (settings == null)
                {
                    return NotFound(new { success = false, message = "Email settings not found" });
                }

                return Ok(new { success = true, data = settings });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching email settings");
                return await LogErrorAndReturn(ex, "Error fetching email settings");
            }
        }

        /// <summary>
        /// Update email service settings (SuperAdmin only)
        /// </summary>
        [HttpPut("settings")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> UpdateSettings([FromBody] EmailServiceSettingsSaveDto settings)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                // Validate active provider
                var validProviders = new[] { "Brevo", "Resend" };
                if (!validProviders.Contains(settings.ActiveProvider))
                {
                    return BadRequest(new { success = false, message = "Invalid provider. Must be 'Brevo' or 'Resend'" });
                }

                // Validate fallback provider if enabled
                if (settings.EnableFallback && !string.IsNullOrEmpty(settings.FallbackProvider))
                {
                    if (!validProviders.Contains(settings.FallbackProvider))
                    {
                        return BadRequest(new { success = false, message = "Invalid fallback provider" });
                    }

                    if (settings.FallbackProvider == settings.ActiveProvider)
                    {
                        return BadRequest(new { success = false, message = "Fallback provider cannot be the same as active provider" });
                    }
                }

                var success = await _emailService.UpdateSettingsAsync(settings, "SuperAdmin");

                if (!success)
                {
                    return BadRequest(new { success = false, message = "Failed to update email settings" });
                }

                _logger.LogInformation("Email service settings updated by SuperAdmin");

                return Ok(new { success = true, message = "Email settings updated successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating email settings");
                return await LogErrorAndReturn(ex, "Error updating email settings");
            }
        }

        /// <summary>
        /// Send a test email (SuperAdmin only)
        /// </summary>
        [HttpPost("test")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> SendTestEmail([FromBody] TestEmailDto testDto)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                if (string.IsNullOrWhiteSpace(testDto.RecipientEmail))
                {
                    return BadRequest(new { success = false, message = "Recipient email is required" });
                }

                // Basic email validation
                if (!testDto.RecipientEmail.Contains('@') || !testDto.RecipientEmail.Contains('.'))
                {
                    return BadRequest(new { success = false, message = "Invalid email address format" });
                }

                _logger.LogInformation("Sending test email to {Email}", testDto.RecipientEmail);

                var result = await _emailService.SendTestEmailAsync(testDto);

                return Ok(new
                {
                    success = result.Success,
                    message = result.Success ? "Test email sent successfully" : result.ErrorMessage,
                    data = new
                    {
                        provider = result.Provider,
                        messageId = result.MessageId
                    }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error sending test email");
                return await LogErrorAndReturn(ex, "Error sending test email");
            }
        }

        /// <summary>
        /// Check if email service is enabled (public endpoint for other services)
        /// </summary>
        [HttpGet("status")]
        public async Task<IActionResult> GetStatus()
        {
            try
            {
                var isEnabled = await _emailService.IsEmailServiceEnabledAsync();

                return Ok(new
                {
                    success = true,
                    data = new { isEnabled }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error checking email service status");
                return Ok(new
                {
                    success = true,
                    data = new { isEnabled = false }
                });
            }
        }

        #endregion

        #region Templates

        /// <summary>
        /// Get all email templates (SuperAdmin only)
        /// </summary>
        [HttpGet("templates")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> GetTemplates()
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var templates = await _emailService.GetAllTemplatesAsync();

                return Ok(new { success = true, data = templates });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching email templates");
                return await LogErrorAndReturn(ex, "Error fetching templates");
            }
        }

        /// <summary>
        /// Get single email template by key (SuperAdmin only)
        /// </summary>
        [HttpGet("templates/{templateKey}")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> GetTemplate(string templateKey)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var template = await _emailService.GetTemplateByKeyAsync(templateKey);

                if (template == null)
                {
                    return NotFound(new { success = false, message = "Template not found" });
                }

                return Ok(new { success = true, data = template });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching email template: {TemplateKey}", templateKey);
                return await LogErrorAndReturn(ex, "Error fetching template");
            }
        }

        /// <summary>
        /// Update email template (SuperAdmin only)
        /// </summary>
        [HttpPut("templates/{templateKey}")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> UpdateTemplate(string templateKey, [FromBody] EmailTemplateSaveDto template)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                if (string.IsNullOrWhiteSpace(template.Subject))
                {
                    return BadRequest(new { success = false, message = "Subject is required" });
                }

                if (string.IsNullOrWhiteSpace(template.HtmlBody))
                {
                    return BadRequest(new { success = false, message = "HTML body is required" });
                }

                var success = await _emailService.UpdateTemplateAsync(templateKey, template);

                if (!success)
                {
                    return NotFound(new { success = false, message = "Template not found or update failed" });
                }

                _logger.LogInformation("Email template {TemplateKey} updated by SuperAdmin", templateKey);

                return Ok(new { success = true, message = "Template updated successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating email template: {TemplateKey}", templateKey);
                return await LogErrorAndReturn(ex, "Error updating template");
            }
        }

        /// <summary>
        /// Preview email template with sample data (SuperAdmin only)
        /// </summary>
        [HttpGet("templates/{templateKey}/preview")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> PreviewTemplate(string templateKey)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var template = await _emailService.GetTemplateByKeyAsync(templateKey);

                if (template == null)
                {
                    return NotFound(new { success = false, message = "Template not found" });
                }

                // Sample data for preview
                var sampleData = new Dictionary<string, string>
                {
                    ["userName"] = "John Doe",
                    ["resetCode"] = "123456",
                    ["otpCode"] = "789012",
                    ["expiryMinutes"] = "60",
                    ["brandName"] = "Sample Brand",
                    ["primaryColor"] = "#53d22d",
                    ["primaryDark"] = "#3ba821",
                    ["copyrightText"] = "© 2026 Sample Brand. All rights reserved.",
                    ["shopUrl"] = "https://example.com"
                };

                var previewHtml = template.HtmlBody;
                var previewSubject = template.Subject;

                foreach (var (key, value) in sampleData)
                {
                    previewHtml = previewHtml.Replace($"{{{{{key}}}}}", value);
                    previewSubject = previewSubject.Replace($"{{{{{key}}}}}", value);
                }

                return Ok(new
                {
                    success = true,
                    data = new
                    {
                        subject = previewSubject,
                        htmlBody = previewHtml,
                        variables = template.Variables
                    }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error previewing email template: {TemplateKey}", templateKey);
                return await LogErrorAndReturn(ex, "Error previewing template");
            }
        }

        #endregion

        #region Logs

        /// <summary>
        /// Get email logs with filtering and pagination (SuperAdmin only)
        /// </summary>
        [HttpGet("logs")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> GetLogs(
            [FromQuery] string? provider = null,
            [FromQuery] string? emailType = null,
            [FromQuery] string? status = null,
            [FromQuery] string? recipientEmail = null,
            [FromQuery] DateTime? fromDate = null,
            [FromQuery] DateTime? toDate = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 50)
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                var filter = new EmailLogFilterDto
                {
                    Provider = provider,
                    EmailType = emailType,
                    Status = status,
                    RecipientEmail = recipientEmail,
                    FromDate = fromDate,
                    ToDate = toDate,
                    Page = page,
                    PageSize = Math.Min(pageSize, 100) // Max 100 per page
                };

                var logs = await _emailService.GetEmailLogsAsync(filter);
                var totalCount = await _emailService.GetEmailLogsTotalCountAsync(filter);

                return Ok(new
                {
                    success = true,
                    data = logs,
                    pagination = new
                    {
                        page,
                        pageSize = filter.PageSize,
                        totalCount,
                        totalPages = (int)Math.Ceiling((double)totalCount / filter.PageSize)
                    }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching email logs");
                return await LogErrorAndReturn(ex, "Error fetching email logs");
            }
        }

        /// <summary>
        /// Get email log statistics (SuperAdmin only)
        /// </summary>
        [HttpGet("logs/stats")]
        [SuperAdminAuthorization]
        public async Task<IActionResult> GetLogStats()
        {
            try
            {
                var token = HttpContext.Items["SuperAdminToken"]?.ToString();

                if (string.IsNullOrEmpty(token) ||
                    !await _brandSettingsService.ValidateSuperAdminTokenAsync(token))
                {
                    return Unauthorized(new { success = false, message = "Invalid session" });
                }

                // Get counts by status for last 24 hours
                var filter24h = new EmailLogFilterDto
                {
                    FromDate = DateTime.UtcNow.AddDays(-1),
                    PageSize = 0 // We just want counts
                };

                var filterSent = new EmailLogFilterDto { Status = "Sent", FromDate = DateTime.UtcNow.AddDays(-1) };
                var filterFailed = new EmailLogFilterDto { Status = "Failed", FromDate = DateTime.UtcNow.AddDays(-1) };

                var sentCount = await _emailService.GetEmailLogsTotalCountAsync(filterSent);
                var failedCount = await _emailService.GetEmailLogsTotalCountAsync(filterFailed);
                var totalCount = await _emailService.GetEmailLogsTotalCountAsync(filter24h);

                // Get counts by provider
                var filterBrevo = new EmailLogFilterDto { Provider = "Brevo", FromDate = DateTime.UtcNow.AddDays(-1) };
                var filterResend = new EmailLogFilterDto { Provider = "Resend", FromDate = DateTime.UtcNow.AddDays(-1) };

                var brevoCount = await _emailService.GetEmailLogsTotalCountAsync(filterBrevo);
                var resendCount = await _emailService.GetEmailLogsTotalCountAsync(filterResend);

                return Ok(new
                {
                    success = true,
                    data = new
                    {
                        last24Hours = new
                        {
                            total = totalCount,
                            sent = sentCount,
                            failed = failedCount,
                            successRate = totalCount > 0 ? Math.Round((double)sentCount / totalCount * 100, 1) : 0
                        },
                        byProvider = new
                        {
                            brevo = brevoCount,
                            resend = resendCount
                        }
                    }
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching email log stats");
                return await LogErrorAndReturn(ex, "Error fetching email stats");
            }
        }

        #endregion
    }
}
