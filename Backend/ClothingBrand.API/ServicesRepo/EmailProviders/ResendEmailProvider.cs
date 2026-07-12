using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace ClothingBrand.API.ServicesRepo.EmailProviders
{
    /// <summary>
    /// Resend email provider implementation
    /// API Documentation: https://resend.com/docs/api-reference/emails/send-email
    /// </summary>
    public class ResendEmailProvider : IEmailProvider
    {
        private readonly ILogger<ResendEmailProvider> _logger;
        private readonly HttpClient _httpClient;
        private string _apiKey = string.Empty;
        private string _senderEmail = string.Empty;
        private string _senderName = string.Empty;

        public string ProviderName => "Resend";

        public ResendEmailProvider(ILogger<ResendEmailProvider> logger, IHttpClientFactory httpClientFactory)
        {
            _logger = logger;
            _httpClient = httpClientFactory.CreateClient("Resend");
            _httpClient.BaseAddress = new Uri("https://api.resend.com/");
        }

        public void Configure(string apiKey, string senderEmail, string senderName)
        {
            _apiKey = apiKey;
            _senderEmail = senderEmail;
            _senderName = senderName;
        }

        public async Task<SendEmailResult> SendAsync(string to, string subject, string htmlBody, string? textBody)
        {
            if (string.IsNullOrEmpty(_apiKey))
            {
                return new SendEmailResult
                {
                    Success = false,
                    ErrorMessage = "Resend API key not configured",
                    Provider = ProviderName
                };
            }

            try
            {
                var request = new HttpRequestMessage(HttpMethod.Post, "emails");
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _apiKey);

                // Resend uses "Name <email>" format for from field
                var fromAddress = string.IsNullOrEmpty(_senderName)
                    ? _senderEmail
                    : $"{_senderName} <{_senderEmail}>";

                var payload = new
                {
                    from = fromAddress,
                    to = new[] { to },
                    subject,
                    html = htmlBody,
                    text = textBody
                };

                request.Content = new StringContent(
                    JsonSerializer.Serialize(payload),
                    Encoding.UTF8,
                    "application/json"
                );

                var response = await _httpClient.SendAsync(request);
                var responseContent = await response.Content.ReadAsStringAsync();

                if (response.IsSuccessStatusCode)
                {
                    var result = JsonSerializer.Deserialize<JsonElement>(responseContent);
                    var messageId = result.TryGetProperty("id", out var mid) ? mid.GetString() : null;

                    _logger.LogInformation("Resend email sent successfully to {To}, MessageId: {MessageId}", to, messageId);

                    return new SendEmailResult
                    {
                        Success = true,
                        MessageId = messageId,
                        Provider = ProviderName
                    };
                }

                _logger.LogError("Resend email failed: {StatusCode} - {Response}", response.StatusCode, responseContent);

                // Parse error message from Resend response
                string errorMessage;
                try
                {
                    var errorJson = JsonSerializer.Deserialize<JsonElement>(responseContent);
                    errorMessage = errorJson.TryGetProperty("message", out var msg) ? msg.GetString() ?? responseContent : responseContent;
                }
                catch
                {
                    errorMessage = responseContent;
                }

                return new SendEmailResult
                {
                    Success = false,
                    ErrorMessage = $"Resend API error ({response.StatusCode}): {errorMessage}",
                    Provider = ProviderName
                };
            }
            catch (HttpRequestException ex)
            {
                _logger.LogError(ex, "Network error sending email via Resend to {To}", to);
                return new SendEmailResult
                {
                    Success = false,
                    ErrorMessage = $"Network error: {ex.Message}",
                    Provider = ProviderName
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Exception sending email via Resend to {To}", to);
                return new SendEmailResult
                {
                    Success = false,
                    ErrorMessage = ex.Message,
                    Provider = ProviderName
                };
            }
        }

        public async Task<bool> ValidateConfigurationAsync()
        {
            if (string.IsNullOrEmpty(_apiKey) || string.IsNullOrEmpty(_senderEmail))
                return false;

            try
            {
                // Resend doesn't have an explicit account validation endpoint,
                // so we'll try to list domains which requires valid auth
                var request = new HttpRequestMessage(HttpMethod.Get, "domains");
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _apiKey);

                var response = await _httpClient.SendAsync(request);

                if (response.IsSuccessStatusCode)
                {
                    _logger.LogInformation("Resend API key validation successful");
                    return true;
                }

                _logger.LogWarning("Resend API key validation failed: {StatusCode}", response.StatusCode);
                return false;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error validating Resend configuration");
                return false;
            }
        }
    }
}
