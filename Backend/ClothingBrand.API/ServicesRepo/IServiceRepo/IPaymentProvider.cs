using ClothingBrand.API.DTO;

namespace ClothingBrand.API.ServicesRepo.IServiceRepo
{
    /// <summary>
    /// Abstraction over a payment-gateway provider (Razorpay, Stripe, PayU, ...).
    /// Implementations are stateless aside from the gateway config they're
    /// constructed with (or handed via the create/verify methods). The factory
    /// (<see cref="IPaymentProviderFactory"/>) hydrates them from the
    /// PaymentGateways row, decrypts the secret, and hands the result here.
    /// </summary>
    public interface IPaymentProvider
    {
        /// <summary>Lowercase identifier, e.g. "razorpay". Matches PaymentGateways.Provider.</summary>
        string ProviderId { get; }

        /// <summary>Create an order on the gateway and return its identifier for the frontend SDK.</summary>
        Task<CreatePaymentOrderResponseDto> CreateOrderAsync(
            CreatePaymentOrderRequestDto request,
            PaymentGatewayCredentials credentials);

        /// <summary>
        /// Verify the signature returned by the gateway's success callback. This
        /// is the critical check that prevents a malicious client from
        /// fabricating a "paid" response. Returns true only if the HMAC matches.
        /// </summary>
        bool VerifyPaymentSignature(
            string providerOrderId,
            string providerPaymentId,
            string signature,
            PaymentGatewayCredentials credentials);

        /// <summary>Ask the gateway about a payment. Null when it could not be reached.</summary>
        Task<GatewayPayment?> GetPaymentAsync(string providerPaymentId, PaymentGatewayCredentials credentials);

        /// <summary>
        /// Verify an inbound webhook payload's signature (separate from the
        /// payment-success signature above — uses the WebhookSecret).
        /// </summary>
        bool VerifyWebhookSignature(
            string requestBody,
            string signatureHeader,
            PaymentGatewayCredentials credentials);
    }

    /// <summary>A payment as the gateway knows it.</summary>
    public sealed record GatewayPayment(string? ProviderOrderId, decimal Amount, bool IsPaid);

    /// <summary>
    /// Decrypted credentials handed to a provider. Held only in-memory during
    /// a request — never serialized, never returned to the frontend.
    /// </summary>
    public class PaymentGatewayCredentials
    {
        public string KeyId { get; set; } = string.Empty;
        public string KeySecret { get; set; } = string.Empty;
        public string? WebhookSecret { get; set; }
        public string Mode { get; set; } = "test";
    }
}
