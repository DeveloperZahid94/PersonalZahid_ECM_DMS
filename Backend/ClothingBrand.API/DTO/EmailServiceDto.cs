namespace ClothingBrand.API.DTO
{
    #region Settings DTOs

    /// <summary>
    /// Email service settings for API response (API keys masked)
    /// </summary>
    public class EmailServiceSettingsDto
    {
        public Guid Id { get; set; }
        public bool IsEmailServiceEnabled { get; set; }
        public string ActiveProvider { get; set; } = string.Empty;

        // Brevo - Don't expose actual API key
        public bool BrevoIsConfigured { get; set; }
        public string? BrevoSenderEmail { get; set; }
        public string? BrevoSenderName { get; set; }
        public bool BrevoHasApiKey { get; set; }

        // Resend - Don't expose actual API key
        public bool ResendIsConfigured { get; set; }
        public string? ResendSenderEmail { get; set; }
        public string? ResendSenderName { get; set; }
        public bool ResendHasApiKey { get; set; }

        // Fallback
        public bool EnableFallback { get; set; }
        public string? FallbackProvider { get; set; }

        // Rate Limiting
        public int MaxEmailsPerMinute { get; set; }
        public int MaxEmailsPerHour { get; set; }

        public DateTime UpdatedAt { get; set; }
    }

    /// <summary>
    /// Email service settings for saving/updating
    /// </summary>
    public class EmailServiceSettingsSaveDto
    {
        public bool IsEmailServiceEnabled { get; set; }
        public string ActiveProvider { get; set; } = "Brevo";

        // Brevo - Only update API key if provided (not null/empty)
        public string? BrevoApiKey { get; set; }
        public string? BrevoSenderEmail { get; set; }
        public string? BrevoSenderName { get; set; }

        // Resend
        public string? ResendApiKey { get; set; }
        public string? ResendSenderEmail { get; set; }
        public string? ResendSenderName { get; set; }

        // Fallback
        public bool EnableFallback { get; set; } = true;
        public string? FallbackProvider { get; set; }

        // Rate Limiting
        public int MaxEmailsPerMinute { get; set; } = 30;
        public int MaxEmailsPerHour { get; set; } = 500;
    }

    /// <summary>
    /// Test email request
    /// </summary>
    public class TestEmailDto
    {
        public string RecipientEmail { get; set; } = string.Empty;
        public string? Provider { get; set; } // If null, use active provider
    }

    #endregion

    #region Template DTOs

    /// <summary>
    /// Email template for API response
    /// </summary>
    public class EmailTemplateDto
    {
        public Guid Id { get; set; }
        public string TemplateKey { get; set; } = string.Empty;
        public string TemplateName { get; set; } = string.Empty;
        public string Subject { get; set; } = string.Empty;
        public string HtmlBody { get; set; } = string.Empty;
        public string? TextBody { get; set; }
        public bool IsActive { get; set; }
        public List<string> Variables { get; set; } = new();
        public DateTime UpdatedAt { get; set; }
    }

    /// <summary>
    /// Email template for saving/updating
    /// </summary>
    public class EmailTemplateSaveDto
    {
        public string Subject { get; set; } = string.Empty;
        public string HtmlBody { get; set; } = string.Empty;
        public string? TextBody { get; set; }
        public bool IsActive { get; set; } = true;
    }

    #endregion

    #region Log DTOs

    /// <summary>
    /// Email log for API response
    /// </summary>
    public class EmailLogDto
    {
        public Guid Id { get; set; }
        public string Provider { get; set; } = string.Empty;
        public string EmailType { get; set; } = string.Empty;
        public string RecipientEmail { get; set; } = string.Empty;
        public string? Subject { get; set; }
        public string Status { get; set; } = string.Empty;
        public string? ErrorMessage { get; set; }
        public int RetryCount { get; set; }
        public DateTime? SentAt { get; set; }
        public DateTime CreatedAt { get; set; }
        public string TimeAgo { get; set; } = string.Empty;
    }

    /// <summary>
    /// Filter for email logs query
    /// </summary>
    public class EmailLogFilterDto
    {
        public string? Provider { get; set; }
        public string? EmailType { get; set; }
        public string? Status { get; set; }
        public string? RecipientEmail { get; set; }
        public DateTime? FromDate { get; set; }
        public DateTime? ToDate { get; set; }
        public int Page { get; set; } = 1;
        public int PageSize { get; set; } = 50;
    }

    #endregion

    #region Internal Email DTOs

    /// <summary>
    /// Internal request for sending email
    /// </summary>
    public class SendEmailRequest
    {
        public string To { get; set; } = string.Empty;
        public string Subject { get; set; } = string.Empty;
        public string HtmlBody { get; set; } = string.Empty;
        public string? TextBody { get; set; }
        public string EmailType { get; set; } = string.Empty;
        public Dictionary<string, string> TemplateVariables { get; set; } = new();
    }

    /// <summary>
    /// Result of email send operation
    /// </summary>
    public class SendEmailResult
    {
        public bool Success { get; set; }
        public string? MessageId { get; set; }
        public string? ErrorMessage { get; set; }
        public string Provider { get; set; } = string.Empty;
    }

    /// <summary>
    /// Order details for order-related emails (confirmation, delivered)
    /// </summary>
    public class OrderEmailDto
    {
        public string CustomerEmail { get; set; } = string.Empty;
        public string CustomerName { get; set; } = string.Empty;
        public string OrderId { get; set; } = string.Empty;
        public DateTime OrderDate { get; set; }
        public decimal TotalAmount { get; set; }
        public string PaymentMethod { get; set; } = string.Empty;
        public string ShippingAddress { get; set; } = string.Empty;
        public DateTime? DeliveryDate { get; set; }
        public string? TrackOrderUrl { get; set; }
        public string? ShopUrl { get; set; }
    }

    #endregion
}
