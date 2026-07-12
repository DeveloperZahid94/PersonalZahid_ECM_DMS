using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;
using Microsoft.AspNetCore.Mvc;

namespace ClothingBrand.API.Controllers
{
    /// <summary>
    /// Customer-facing payment endpoints. All endpoints here are reachable
    /// without SuperAdmin auth — the secret never leaves the server, only the
    /// publishable key id is sent down for the gateway's JS SDK to use.
    /// </summary>
    [ApiController]
    [Route("api/[controller]")]
    [Produces("application/json")]
    public class PaymentsController : ApiControllerBase
    {
        private readonly IPaymentGateway _gatewayService;
        private readonly IPaymentProviderFactory _providerFactory;
        private readonly ILogger<PaymentsController> _logger;

        public PaymentsController(
            IPaymentGateway gatewayService,
            IPaymentProviderFactory providerFactory,
            ILogger<PaymentsController> logger)
        {
            _gatewayService = gatewayService;
            _providerFactory = providerFactory;
            _logger = logger;
        }

        /// <summary>
        /// Enabled gateways for the checkout dropdown. Only safe-to-expose
        /// fields (display name, mode, publishable key id). No secrets.
        /// </summary>
        [HttpGet("enabled-gateways")]
        public async Task<IActionResult> GetEnabledGateways()
        {
            try
            {
                var data = await _gatewayService.GetEnabledForCheckoutAsync();
                return Ok(new { success = true, data });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching enabled gateways");
                return await LogErrorAndReturn(ex, "Error fetching enabled gateways");
            }
        }

        /// <summary>
        /// Open a payment session on the gateway. Frontend passes the returned
        /// providerOrderId + keyId into the gateway's JS SDK (e.g. Razorpay
        /// Checkout) to actually collect payment.
        /// </summary>
        [HttpPost("create-order")]
        public async Task<IActionResult> CreateOrder([FromBody] CreatePaymentOrderRequestDto request)
        {
            try
            {
                if (request.GatewayId == Guid.Empty || request.Amount <= 0)
                {
                    return BadRequest(new { success = false, message = "GatewayId and Amount are required" });
                }

                var (gateway, credentials) = await _gatewayService.GetWithCredentialsAsync(request.GatewayId);
                if (gateway == null || credentials == null)
                {
                    return NotFound(new { success = false, message = "Payment gateway not found or credentials are unavailable" });
                }
                if (!gateway.IsEnabled)
                {
                    return BadRequest(new { success = false, message = "Payment gateway is not enabled" });
                }

                var provider = _providerFactory.GetByProviderId(gateway.Provider);
                if (provider == null)
                {
                    return BadRequest(new { success = false, message = $"No backend implementation for provider '{gateway.Provider}'" });
                }

                var result = await provider.CreateOrderAsync(request, credentials);
                if (!result.Success)
                {
                    return BadRequest(new { success = false, message = result.Message });
                }

                return Ok(new { success = true, data = result });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating payment order");
                return await LogErrorAndReturn(ex, "Error creating payment order");
            }
        }

        /// <summary>
        /// Verify the signature the gateway's JS posted back on success. This is
        /// THE security check — without a verified signature we can't trust that
        /// payment actually happened, no matter what the client claims. Callers
        /// should only mark their order paid after a 200 from here.
        /// </summary>
        [HttpPost("verify")]
        public async Task<IActionResult> Verify([FromBody] VerifyPaymentRequestDto request)
        {
            try
            {
                if (request.GatewayId == Guid.Empty ||
                    string.IsNullOrWhiteSpace(request.ProviderOrderId) ||
                    string.IsNullOrWhiteSpace(request.ProviderPaymentId) ||
                    string.IsNullOrWhiteSpace(request.Signature))
                {
                    _logger.LogWarning("Payment verification failed: missing required fields");
                    return BadRequest(new VerifyPaymentResponseDto 
                    { 
                        Success = false, 
                        Message = "Order id, payment id, and signature are required" 
                    });
                }

                var (gateway, credentials) = await _gatewayService.GetWithCredentialsAsync(request.GatewayId);
                if (gateway == null || credentials == null)
                {
                    _logger.LogWarning("Payment verification failed: gateway {GatewayId} not found or credentials unavailable", request.GatewayId);
                    return NotFound(new VerifyPaymentResponseDto 
                    { 
                        Success = false, 
                        Message = "Payment gateway not found or credentials are unavailable" 
                    });
                }

                var provider = _providerFactory.GetByProviderId(gateway.Provider);
                if (provider == null)
                {
                    _logger.LogWarning("Payment verification failed: no provider implementation for {Provider}", gateway.Provider);
                    return BadRequest(new VerifyPaymentResponseDto 
                    { 
                        Success = false, 
                        Message = $"No backend implementation for provider '{gateway.Provider}'" 
                    });
                }

                var ok = provider.VerifyPaymentSignature(
                    request.ProviderOrderId,
                    request.ProviderPaymentId,
                    request.Signature,
                    credentials);

                if (!ok)
                {
                    _logger.LogWarning(
                        "Payment signature verification FAILED for gateway {Gateway} order {Order} payment {Payment}",
                        gateway.Provider, request.ProviderOrderId, request.ProviderPaymentId);
                    return Ok(new VerifyPaymentResponseDto
                    {
                        Success = false,
                        Message = "Signature verification failed. Payment cannot be confirmed."
                    });
                }

                _logger.LogInformation(
                    "Payment verified successfully: gateway {Gateway} order {Order} payment {Payment}",
                    gateway.Provider, request.ProviderOrderId, request.ProviderPaymentId);

                return Ok(new VerifyPaymentResponseDto
                {
                    Success = true,
                    Message = "Payment verified",
                    ProviderPaymentId = request.ProviderPaymentId
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error verifying payment");
                return await LogErrorAndReturn(ex, "Error verifying payment");
            }
        }
    }
}
