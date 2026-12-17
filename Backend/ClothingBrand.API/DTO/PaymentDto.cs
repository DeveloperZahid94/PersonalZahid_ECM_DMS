namespace ClothingBrand.API.DTO
{
    /// <summary>Row representation for the SuperAdmin admin UI. Never includes the secret.</summary>
    public class PaymentGatewayDto
    {
        public Guid Id { get; set; }
        public string Provider { get; set; } = string.Empty;
        public string DisplayName { get; set; } = string.Empty;
        public bool IsEnabled { get; set; }
        public bool IsDefault { get; set; }
        public string Mode { get; set; } = "test";
        public string KeyId { get; set; } = string.Empty;
        // Indicates whether a key secret is currently stored, without revealing it.
        // Lets the UI show "Secret is set, leave blank to keep" on edit.
        public bool HasKeySecret { get; set; }
        public bool HasWebhookSecret { get; set; }
        public string? Config { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }

    /// <summary>SuperAdmin payload for create/update.</summary>
    public class PaymentGatewaySaveDto
    {
        public string Provider { get; set; } = string.Empty;
        public string DisplayName { get; set; } = string.Empty;
        public bool IsEnabled { get; set; }
        public bool IsDefault { get; set; }
        public string Mode { get; set; } = "test";
        public string KeyId { get; set; } = string.Empty;
        // On update: leave null/empty to keep the existing secret. On create: required.
        public string? KeySecret { get; set; }
        public string? WebhookSecret { get; set; }
        public string? Config { get; set; }
    }

    /// <summary>Public-facing row used by the customer checkout dropdown — no secrets, no IDs they don't need.</summary>
    public class EnabledGatewayDto
    {
        public Guid Id { get; set; }
        public string Provider { get; set; } = string.Empty;
        public string DisplayName { get; set; } = string.Empty;
        public bool IsDefault { get; set; }
        public string Mode { get; set; } = "test";
        // The publishable key (Razorpay Key ID, Stripe pk_...). Safe to expose to
        // the browser — it's what the gateway's JS SDK needs to identify the
        // merchant when opening checkout.
        public string KeyId { get; set; } = string.Empty;
    }

    public class CreatePaymentOrderRequestDto
    {
        public Guid GatewayId { get; set; }
        public decimal Amount { get; set; }
        public string Currency { get; set; } = "INR";
        // App-side reference (cart id, order draft id, etc.) — surfaced on the
        // gateway dashboard so finance can reconcile.
        public string? Receipt { get; set; }
        // Free-form metadata forwarded to the gateway (customer email/phone, etc.).
        public Dictionary<string, string>? Notes { get; set; }
    }

    public class CreatePaymentOrderResponseDto
    {
        public bool Success { get; set; }
        public string Message { get; set; } = string.Empty;
        // Razorpay returns "order_xxxx"; Stripe returns "pi_xxxx" — leave it
        // provider-shaped, the frontend just hands it back to the gateway's JS.
        public string? ProviderOrderId { get; set; }
        public string? KeyId { get; set; }
        public decimal Amount { get; set; }
        public string Currency { get; set; } = "INR";
        public string Provider { get; set; } = string.Empty;
    }

    /// <summary>What the gateway gave the browser after paying. Checked again when the order is placed.</summary>
    public class PaymentProofDto
    {
        public Guid GatewayId { get; set; }
        public string ProviderOrderId { get; set; } = string.Empty;
        public string Signature { get; set; } = string.Empty;
    }

    public class VerifyPaymentRequestDto
    {
        public Guid GatewayId { get; set; }
        public string ProviderOrderId { get; set; } = string.Empty;
        public string ProviderPaymentId { get; set; } = string.Empty;
        public string Signature { get; set; } = string.Empty;
    }

    public class VerifyPaymentResponseDto
    {
        public bool Success { get; set; }
        public string Message { get; set; } = string.Empty;
        public string? ProviderPaymentId { get; set; }
    }

    /// <summary>Request body for the SuperAdmin "checkout flags" toggle endpoint.</summary>
    public class CheckoutPaymentFlagsDto
    {
        public bool AllowCod { get; set; } = true;
        public bool AllowOnlinePayment { get; set; } = true;
        public bool EnablePromoCodes { get; set; } = false;
    }
}
