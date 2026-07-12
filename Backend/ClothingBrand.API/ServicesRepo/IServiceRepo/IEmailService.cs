using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    /// <summary>
    /// Main email service interface - orchestrates sending through providers
    /// </summary>
    public interface IEmailService
    {
        // Core sending methods
        Task<SendEmailResult> SendEmailAsync(SendEmailRequest request);
        Task<SendEmailResult> SendPasswordResetEmailAsync(string email, string userName, string resetCode);
        Task<SendEmailResult> SendOtpLoginEmailAsync(string email, string otpCode);
        Task<SendEmailResult> SendWelcomeEmailAsync(string email, string userName);
        Task<SendEmailResult> SendOrderConfirmationEmailAsync(OrderEmailDto orderDetails);
        Task<SendEmailResult> SendOrderDeliveredEmailAsync(OrderEmailDto orderDetails);

        // Settings management
        Task<EmailServiceSettingsDto?> GetSettingsAsync();
        Task<bool> UpdateSettingsAsync(EmailServiceSettingsSaveDto settings, string? updatedBy = null);
        Task<bool> IsEmailServiceEnabledAsync();

        // Template management
        Task<List<EmailTemplateDto>> GetAllTemplatesAsync();
        Task<EmailTemplateDto?> GetTemplateByKeyAsync(string templateKey);
        Task<bool> UpdateTemplateAsync(string templateKey, EmailTemplateSaveDto template);

        // Logs
        Task<List<EmailLogDto>> GetEmailLogsAsync(EmailLogFilterDto filter);
        Task<int> GetEmailLogsTotalCountAsync(EmailLogFilterDto filter);

        // Testing
        Task<SendEmailResult> SendTestEmailAsync(TestEmailDto testDto);
    }

    /// <summary>
    /// Interface for individual email providers (Strategy pattern)
    /// </summary>
    public interface IEmailProvider
    {
        string ProviderName { get; }
        Task<SendEmailResult> SendAsync(string to, string subject, string htmlBody, string? textBody);
        Task<bool> ValidateConfigurationAsync();
        void Configure(string apiKey, string senderEmail, string senderName);
    }
}
