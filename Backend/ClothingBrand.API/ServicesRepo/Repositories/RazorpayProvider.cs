using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;

namespace ClothingBrand.API.ServicesRepo.Repositories
{
    /// <summary>
    /// Razorpay implementation. Talks to the public REST API at
    /// https://api.razorpay.com/v1/ using HTTP Basic auth (key_id : key_secret).
    /// No external SDK needed — the surface we use is just a few endpoints.
    ///
    /// Payment-success signature scheme:
    ///   HMAC_SHA256( razorpay_order_id + "|" + razorpay_payment_id, key_secret )
    /// returned as lowercase hex. The frontend posts {order_id, payment_id,
    /// signature} after the Razorpay JS checkout reports success; we recompute
    /// and constant-time compare.
    ///
    /// Webhook signature scheme:
    ///   HMAC_SHA256( raw_request_body, webhook_secret )
    /// returned in the "X-Razorpay-Signature" header. Note this uses a different
    /// secret than the payment signature.
    /// </summary>
    public class RazorpayProvider : IPaymentProvider
    {
        private const string ApiBase = "https://api.razorpay.com/v1";

        private readonly IHttpClientFactory _httpClientFactory;
        private readonly ILogger<RazorpayProvider> _logger;

        public RazorpayProvider(IHttpClientFactory httpClientFactory, ILogger<RazorpayProvider> logger)
        {
            _httpClientFactory = httpClientFactory;
            _logger = logger;
        }

        public string ProviderId => "razorpay";

        public async Task<CreatePaymentOrderResponseDto> CreateOrderAsync(
            CreatePaymentOrderRequestDto request,
            PaymentGatewayCredentials credentials)
        {
            // Razorpay expects amount in the currency's smallest unit (paise for INR).
            // Multiplying decimals → ints is a frequent source of bugs; do it carefully.
            var smallestUnit = (long)Math.Round(request.Amount * 100m, MidpointRounding.AwayFromZero);

            if (smallestUnit <= 0)
            {
                _logger.LogWarning("Order creation failed: invalid amount {Amount}", request.Amount);
                return new CreatePaymentOrderResponseDto
                {
                    Success = false,
                    Message = "Amount must be greater than zero."
                };
            }

            var payload = new Dictionary<string, object?>
            {
                ["amount"]          = smallestUnit,
                ["currency"]        = string.IsNullOrWhiteSpace(request.Currency) ? "INR" : request.Currency,
                ["receipt"]         = request.Receipt,
                ["payment_capture"] = 1,   // auto-capture on success — typical for e-commerce
                ["notes"]           = request.Notes ?? new Dictionary<string, string>()
            };

            using var http = _httpClientFactory.CreateClient();
            http.BaseAddress = new Uri(ApiBase + "/");
            http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
                "Basic",
                Convert.ToBase64String(Encoding.UTF8.GetBytes($"{credentials.KeyId}:{credentials.KeySecret}")));

            using var content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");

            try
            {
                _logger.LogInformation("Creating Razorpay order: Amount={Amount} {Currency}, Receipt={Receipt}",
                    request.Amount, request.Currency, request.Receipt);

                var response = await http.PostAsync("orders", content);
                var body = await response.Content.ReadAsStringAsync();

                if (!response.IsSuccessStatusCode)
                {
                    _logger.LogWarning("Razorpay order creation failed: {Status} {Body}", response.StatusCode, body);
                    return new CreatePaymentOrderResponseDto
                    {
                        Success = false,
                        Message = ExtractRazorpayErrorMessage(body) ?? "Razorpay rejected the order request."
                    };
                }

                using var doc = JsonDocument.Parse(body);
                var orderId = doc.RootElement.GetProperty("id").GetString();

                _logger.LogInformation("Razorpay order created successfully: OrderId={OrderId}", orderId);

                return new CreatePaymentOrderResponseDto
                {
                    Success = true,
                    ProviderOrderId = orderId,
                    KeyId = credentials.KeyId,
                    Amount = request.Amount,
                    Currency = (string?)payload["currency"] ?? "INR",
                    Provider = ProviderId,
                    Message = "Order created"
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Razorpay order creation threw");
                return new CreatePaymentOrderResponseDto
                {
                    Success = false,
                    Message = "Could not reach Razorpay. Check connectivity and try again."
                };
            }
        }

        public bool VerifyPaymentSignature(
            string providerOrderId,
            string providerPaymentId,
            string signature,
            PaymentGatewayCredentials credentials)
        {
            if (string.IsNullOrEmpty(providerOrderId) ||
                string.IsNullOrEmpty(providerPaymentId) ||
                string.IsNullOrEmpty(signature) ||
                string.IsNullOrEmpty(credentials.KeySecret))
            {
                _logger.LogWarning(
                    "Payment signature verification missing required fields: OrderId={OrderId}, PaymentId={PaymentId}, SignatureLen={SignatureLen}, HasSecret={HasSecret}",
                    string.IsNullOrEmpty(providerOrderId) ? "MISSING" : "OK",
                    string.IsNullOrEmpty(providerPaymentId) ? "MISSING" : "OK",
                    signature?.Length ?? 0,
                    !string.IsNullOrEmpty(credentials.KeySecret));
                return false;
            }

            var message = $"{providerOrderId}|{providerPaymentId}";
            var expected = ComputeHmacSha256Hex(message, credentials.KeySecret);
            var receivedLower = signature.ToLowerInvariant();

            var result = CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(expected),
                Encoding.UTF8.GetBytes(receivedLower));

            if (!result)
            {
                // The right signature is never logged: anyone who read it could use it.
                _logger.LogWarning("Payment signature mismatch for {OrderId} / {PaymentId}", providerOrderId, providerPaymentId);
            }

            return result;
        }

        public async Task<GatewayPayment?> GetPaymentAsync(string providerPaymentId, PaymentGatewayCredentials credentials)
        {
            try
            {
                using var http = _httpClientFactory.CreateClient();
                http.Timeout = TimeSpan.FromSeconds(15);
                http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
                    "Basic",
                    Convert.ToBase64String(Encoding.UTF8.GetBytes($"{credentials.KeyId}:{credentials.KeySecret}")));

                using var response = await http.GetAsync($"{ApiBase}/payments/{Uri.EscapeDataString(providerPaymentId)}");
                if (!response.IsSuccessStatusCode)
                {
                    _logger.LogWarning("Razorpay did not return payment {PaymentId}: {Status}", providerPaymentId, response.StatusCode);
                    return null;
                }

                using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
                var payment = doc.RootElement;
                return new GatewayPayment(
                    payment.GetProperty("order_id").GetString(),
                    payment.GetProperty("amount").GetInt64() / 100m,
                    payment.GetProperty("status").GetString() is "captured" or "authorized");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Could not ask Razorpay about payment {PaymentId}", providerPaymentId);
                return null;
            }
        }

        public bool VerifyWebhookSignature(
            string requestBody,
            string signatureHeader,
            PaymentGatewayCredentials credentials)
        {
            if (string.IsNullOrEmpty(credentials.WebhookSecret) ||
                string.IsNullOrEmpty(signatureHeader))
            {
                return false;
            }

            var expected = ComputeHmacSha256Hex(requestBody, credentials.WebhookSecret);
            return CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(expected),
                Encoding.UTF8.GetBytes(signatureHeader.ToLowerInvariant()));
        }

        private static string ComputeHmacSha256Hex(string message, string key)
        {
            using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(key));
            var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(message));
            return Convert.ToHexString(hash).ToLowerInvariant();
        }

        // Razorpay error responses are shaped like { "error": { "code": "...", "description": "...", ... } }
        private static string? ExtractRazorpayErrorMessage(string body)
        {
            try
            {
                using var doc = JsonDocument.Parse(body);
                if (doc.RootElement.TryGetProperty("error", out var err) &&
                    err.TryGetProperty("description", out var desc))
                {
                    return desc.GetString();
                }
            }
            catch
            {
                // ignore
            }
            return null;
        }
    }
}
