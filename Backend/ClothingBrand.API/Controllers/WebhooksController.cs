using System.IO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    /// <summary>
    /// Webhook receivers for async gateway events (refunds, disputes, payment
    /// status flips that the synchronous "verify" call didn't capture). This is
    /// a stub — it verifies the signature and acknowledges, but the actual
    /// "update my Orders table" logic depends on how you want refunds/disputes
    /// reflected and is intentionally left out of v1.
    /// </summary>
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class WebhooksController : ApiControllerBase
    {
        private readonly IPaymentGateway _gatewayService;
        private readonly IPaymentProviderFactory _providerFactory;
        private readonly ILogger<WebhooksController> _logger;

        public WebhooksController(
            IPaymentGateway gatewayService,
            IPaymentProviderFactory providerFactory,
            ILogger<WebhooksController> logger)
        {
            _gatewayService = gatewayService;
            _providerFactory = providerFactory;
            _logger = logger;
        }

        /// <summary>
        /// Razorpay webhook receiver. Configure this URL + the webhook secret in
        /// the Razorpay dashboard. The body is verified with HMAC-SHA256 using
        /// the per-gateway webhook secret; mismatches are dropped silently.
        /// </summary>
        /// <remarks>
        /// Route is parameterized by gatewayId so multiple gateways (test/live,
        /// multiple providers) can share the same controller and each have its
        /// own webhook signing secret without colliding.
        /// </remarks>
        [HttpPost("razorpay/{gatewayId}")]
        public async Task<IActionResult> RazorpayWebhook(Guid gatewayId)
        {
            try
            {
                // Read the raw body — HMAC must run against the exact bytes the
                // gateway signed, before any deserialization.
                Request.EnableBuffering();
                using var reader = new StreamReader(Request.Body, leaveOpen: true);
                var body = await reader.ReadToEndAsync();
                Request.Body.Position = 0;

                var signature = Request.Headers["X-Razorpay-Signature"].FirstOrDefault() ?? "";

                var (gateway, credentials) = await _gatewayService.GetWithCredentialsAsync(gatewayId);
                if (gateway == null || credentials == null)
                {
                    // Don't 404 — that would advertise the gateway list to the
                    // public. Return 200 so a misconfigured webhook stops retrying.
                    _logger.LogWarning("Razorpay webhook received for unknown gateway {Id}", gatewayId);
                    return Ok();
                }

                var provider = _providerFactory.GetByProviderId(gateway.Provider);
                if (provider == null) return Ok();

                if (!provider.VerifyWebhookSignature(body, signature, credentials))
                {
                    _logger.LogWarning("Razorpay webhook signature verification failed for gateway {Id}", gatewayId);
                    return Unauthorized();
                }

                _logger.LogInformation("Razorpay webhook accepted for gateway {Id} ({Bytes} bytes)", gatewayId, body.Length);

                // TODO: parse `event` field and dispatch — payment.captured,
                // payment.failed, refund.processed, etc. For v1 we just ACK so
                // Razorpay marks the webhook delivered.
                return Ok(new { received = true });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error handling Razorpay webhook");
                return await LogErrorAndReturn(ex, "Error handling webhook");
            }
        }
    }
}
