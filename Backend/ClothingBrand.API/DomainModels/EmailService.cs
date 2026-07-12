namespace ClothingBrand.API.DomainModels
{
    /// <summary>
    /// Email service configuration settings (single-row pattern)
    /// </summary>
    public class EmailServiceSettings
    {
        public Guid Id { get; set; }

        // Global Settings
        public bool IsEmailServiceEnabled { get; set; }
        public string ActiveProvider { get; set; } = "Brevo";

        // Brevo Provider Settings
        public string? BrevoApiKey { get; set; }
        public string? BrevoSenderEmail { get; set; }
        public string? BrevoSenderName { get; set; }
        public bool BrevoIsConfigured { get; set; }

        // Resend Provider Settings
        public string? ResendApiKey { get; set; }
        public string? ResendSenderEmail { get; set; }
        public string? ResendSenderName { get; set; }
        public bool ResendIsConfigured { get; set; }

        // Fallback Settings
        public bool EnableFallback { get; set; } = true;
        public string? FallbackProvider { get; set; }

        // Rate Limiting
        public int MaxEmailsPerMinute { get; set; } = 30;
        public int MaxEmailsPerHour { get; set; } = 500;

        // Audit
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
        public string? UpdatedBy { get; set; }
    }

    /// <summary>
    /// Email log entry for tracking sent emails
    /// </summary>
    public class EmailLog
    {
        public Guid Id { get; set; }
        public string Provider { get; set; } = string.Empty;
        public string EmailType { get; set; } = string.Empty;
        public string RecipientEmail { get; set; } = string.Empty;
        public string? Subject { get; set; }
        public string Status { get; set; } = "Pending"; // Pending, Sent, Failed
        public string? ErrorMessage { get; set; }
        public string? ProviderMessageId { get; set; }
        public int RetryCount { get; set; }
        public DateTime? SentAt { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    /// <summary>
    /// Email template for customizable email content
    /// </summary>
    public class EmailTemplate
    {
        public Guid Id { get; set; }
        public string TemplateKey { get; set; } = string.Empty;
        public string TemplateName { get; set; } = string.Empty;
        public string Subject { get; set; } = string.Empty;
        public string HtmlBody { get; set; } = string.Empty;
        public string? TextBody { get; set; }
        public bool IsActive { get; set; } = true;
        public string? Variables { get; set; } // JSON array of variable names
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
}
