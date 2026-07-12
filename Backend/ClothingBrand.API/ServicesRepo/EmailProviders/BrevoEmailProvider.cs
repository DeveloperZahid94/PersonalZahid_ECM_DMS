using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace ClothingBrand.API.ServicesRepo.EmailProviders
{
    /// <summary>
    /// Brevo (formerly Sendinblue) email provider implementation
    /// API Documentation: https://developers.brevo.com/reference/sendtransacemail
    /// </summary>
    public class BrevoEmailProvider : IEmailProvider
    {
        private readonly ILogger<BrevoEmailProvider> _logger;
        private readonly HttpClient _httpClient;
        private string _apiKey = string.Empty;
        private string _senderEmail = string.Empty;
        private string _senderName = string.Empty;

        public string ProviderName => "Brevo";

        public BrevoEmailProvider(ILogger<BrevoEmailProvider> logger, IHttpClientFactory httpClientFactory)
        {
            _logger = logger;
            _httpClient = httpClientFactory.CreateClient("Brevo");
            _httpClient.BaseAddress = new Uri("https://api.brevo.com/v3/");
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
                    ErrorMessage = "Brevo API key not configured",
                    Provider = ProviderName
                };
            }

            try
            {
                var request = new HttpRequestMessage(HttpMethod.Post, "smtp/email");
                request.Headers.Add("api-key", _apiKey);
                request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));

                var payload = new
                {
                    sender = new { email = _senderEmail, name = _senderName },
                    to = new[] { new { email = to } },
                    subject,
                    htmlContent = htmlBody,
                    textContent = textBody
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
                    var messageId = result.TryGetProperty("messageId", out var mid) ? mid.GetString() : null;

                    _logger.LogInformation("Brevo email sent successfully to {To}, MessageId: {MessageId}", to, messageId);

                    return new SendEmailResult
                    {
                        Success = true,
                        MessageId = messageId,
                        Provider = ProviderName
                    };
                }

                _logger.LogError("Brevo email failed: {StatusCode} - {Response}", response.StatusCode, responseContent);

                // Parse error message from Brevo response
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
                    ErrorMessage = $"Brevo API error ({response.StatusCode}): {errorMessage}",
                    Provider = ProviderName
                };
            }
            catch (HttpRequestException ex)
            {
                _logger.LogError(ex, "Network error sending email via Brevo to {To}", to);
                return new SendEmailResult
                {
                    Success = false,
                    ErrorMessage = $"Network error: {ex.Message}",
                    Provider = ProviderName
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Exception sending email via Brevo to {To}", to);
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
                var request = new HttpRequestMessage(HttpMethod.Get, "account");
                request.Headers.Add("api-key", _apiKey);

                var response = await _httpClient.SendAsync(request);

                if (response.IsSuccessStatusCode)
                {
                    _logger.LogInformation("Brevo API key validation successful");
                    return true;
                }

                _logger.LogWarning("Brevo API key validation failed: {StatusCode}", response.StatusCode);
                return false;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error validating Brevo configuration");
                return false;
            }
        }
    }
}
