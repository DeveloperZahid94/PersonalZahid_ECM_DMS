// Types matching backend DTOs in ClothingBrand.API/DTO/PaymentDto.cs.

/** Row used by the SuperAdmin admin UI. The secret is never sent. */
export interface PaymentGateway {
  id: string;
  provider: string;             // 'razorpay' | future: 'stripe' | 'payu' | 'cashfree'
  displayName: string;
  isEnabled: boolean;
  isDefault: boolean;
  mode: 'test' | 'live';
  keyId: string;
  hasKeySecret: boolean;
  hasWebhookSecret: boolean;
  config?: string;              // JSON blob, opaque to the UI
  createdAt: string;
  updatedAt: string;
}

/** Payload for create + update from the SuperAdmin UI. */
export interface PaymentGatewaySave {
  provider: string;
  displayName: string;
  isEnabled: boolean;
  isDefault: boolean;
  mode: 'test' | 'live';
  keyId: string;
  // On update: leave empty to keep existing secret. On create: required.
  keySecret?: string;
  webhookSecret?: string;
  config?: string;
}

/** Public-facing entry consumed by the checkout dropdown. No secrets. */
export interface EnabledGateway {
  id: string;
  provider: string;
  displayName: string;
  isDefault: boolean;
  mode: 'test' | 'live';
  keyId: string;
}

export interface CreatePaymentOrderRequest {
  gatewayId: string;
  amount: number;
  currency?: string;
  receipt?: string;
  notes?: Record<string, string>;
}

export interface CreatePaymentOrderResponse {
  success: boolean;
  message?: string;
  providerOrderId?: string;
  keyId?: string;
  amount?: number;
  currency?: string;
  provider?: string;
}

/** Sent along with the order, so the API can check for itself that it was paid. */
export interface PaymentProof {
  gatewayId: string;
  providerOrderId: string;
  signature: string;
}

export interface VerifyPaymentRequest {
  gatewayId: string;
  providerOrderId: string;
  providerPaymentId: string;
  signature: string;
}

export interface VerifyPaymentResponse {
  success: boolean;
  message?: string;
  providerPaymentId?: string;
}
