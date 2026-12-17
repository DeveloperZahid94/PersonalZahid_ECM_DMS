using ClothingBrand.API.DTO;
using ClothingBrand.API.ServicesRepo.IServiceRepo;

namespace ClothingBrand.API.Services
{
    /// <summary>What is known about the payment of an order that is about to be placed.</summary>
    /// <param name="Error">Why the order cannot be placed, or null.</param>
    /// <param name="Amount">What the gateway says was paid; null when it was not asked or did not answer.</param>
    /// <param name="Trusted">The payment counts without comparing amounts: only the practice payment used while developing.</param>
    public sealed record PaymentCheck(string? Error = null, decimal? Amount = null, bool Trusted = false);

    /// <summary>Checks with the payment gateway that an order placed as "paid online" really was.</summary>
    public class OnlinePayments
    {
        private readonly IPaymentGateway _gateways;
        private readonly IPaymentProviderFactory _providers;
        private readonly IHostEnvironment _environment;
        private readonly ILogger<OnlinePayments> _logger;

        public OnlinePayments(IPaymentGateway gateways, IPaymentProviderFactory providers, IHostEnvironment environment, ILogger<OnlinePayments> logger)
        {
            _gateways = gateways;
            _providers = providers;
            _environment = environment;
            _logger = logger;
        }

        public async Task<PaymentCheck> CheckAsync(string? paymentId, PaymentProofDto? proof)
        {
            if (proof == null || string.IsNullOrWhiteSpace(paymentId))
            {
                // Without a gateway the checkout shows a practice payment, which must never count in a real shop.
                if (_environment.IsDevelopment() && !(await _gateways.GetEnabledForCheckoutAsync()).Any())
                    return new PaymentCheck(Trusted: true);
                return new PaymentCheck("This payment could not be confirmed. Please try again or choose cash on delivery.");
            }

            var (gateway, credentials) = await _gateways.GetWithCredentialsAsync(proof.GatewayId);
            var provider = gateway is { IsEnabled: true } && credentials != null ? _providers.GetByProviderId(gateway.Provider) : null;
            if (provider == null || !provider.VerifyPaymentSignature(proof.ProviderOrderId, paymentId, proof.Signature, credentials!))
            {
                _logger.LogWarning("Order refused: payment {PaymentId} has no valid signature", paymentId);
                return new PaymentCheck("This payment could not be confirmed. If money was taken, please contact us with the payment number.");
            }

            var payment = await provider.GetPaymentAsync(paymentId, credentials!);
            if (payment == null) return new PaymentCheck(); // Signed, but the amount is unknown: the order waits for the owner to check.
            if (payment.ProviderOrderId != proof.ProviderOrderId || !payment.IsPaid)
                return new PaymentCheck("This payment was not completed. Please try again.");
            return new PaymentCheck(Amount: payment.Amount);
        }
    }
}
