-- Registry of payment gateways configurable from the SuperAdmin UI. The
-- frontend checkout queries the enabled rows; the SuperAdmin "Payment Gateways"
-- page manages them. KeySecret is encrypted with ASP.NET Data Protection
-- (Microsoft.AspNetCore.DataProtection) and never returned to the frontend.

CREATE TABLE IF NOT EXISTS PaymentGateways (
    Id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    -- Stable provider identifier the backend uses to pick an IPaymentProvider
    -- implementation. Lowercase, e.g. 'razorpay', 'stripe', 'payu', 'cashfree'.
    Provider        VARCHAR(32)  NOT NULL,
    -- Human label shown in admin + checkout, e.g. "Razorpay (Live)".
    DisplayName     VARCHAR(128) NOT NULL,
    IsEnabled       BOOLEAN      NOT NULL DEFAULT false,
    -- At most one row should have IsDefault=true. Enforced by partial unique
    -- index below.
    IsDefault       BOOLEAN      NOT NULL DEFAULT false,
    -- 'test' or 'live'. Drives which Razorpay key set is in use.
    Mode            VARCHAR(8)   NOT NULL DEFAULT 'test',
    -- Razorpay: Key ID (rzp_test_... / rzp_live_...). Stripe: pk_test_... / pk_live_...
    KeyId           VARCHAR(255) NOT NULL,
    -- Encrypted via Data Protection; never returned through any API.
    KeySecret       TEXT         NOT NULL,
    -- Webhook signing secret (separate from KeySecret in Razorpay). Optional.
    WebhookSecret   TEXT,
    -- Provider-specific config blob: capture mode, currency override, supported
    -- methods, branding overrides, etc.
    Config          JSONB        NOT NULL DEFAULT '{}'::jsonb,
    CreatedAt       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UpdatedAt       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Same provider can have multiple rows (test + live), but the (provider, mode)
-- pair is unique.
CREATE UNIQUE INDEX IF NOT EXISTS UX_PaymentGateways_ProviderMode
    ON PaymentGateways (Provider, Mode);

-- Only one row can be the default at a time.
CREATE UNIQUE INDEX IF NOT EXISTS UX_PaymentGateways_OneDefault
    ON PaymentGateways ((true))
    WHERE IsDefault = true;
