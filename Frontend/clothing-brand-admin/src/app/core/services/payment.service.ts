import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, from, of, catchError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  EnabledGateway,
  CreatePaymentOrderRequest,
  CreatePaymentOrderResponse,
  VerifyPaymentRequest,
  VerifyPaymentResponse
} from '../models/payment-gateway.model';

declare global {
  interface Window {
    Razorpay?: any;
  }
}

/** Shape Razorpay's `handler` gives us on successful payment. */
export interface RazorpayHandlerResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

/** Minimal subset of Razorpay's checkout options we actually use. */
export interface RazorpayCheckoutOptions {
  key: string;
  amount: number;          // in smallest currency unit (paise for INR)
  currency: string;
  order_id: string;
  name: string;            // brand/merchant name shown on the checkout
  description?: string;
  image?: string;          // logo URL
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: { color?: string };
  modal?: { ondismiss?: () => void };
  handler: (resp: RazorpayHandlerResponse) => void;
}

/**
 * Customer-facing payment service. Used by the checkout flow.
 *
 *   1. listEnabledGateways() → render dropdown of choices
 *   2. createOrder(...) → backend creates a Razorpay order, returns provider order id
 *   3. openRazorpayCheckout(...) → opens the Razorpay JS modal
 *   4. verifyPayment(...) → backend verifies the HMAC signature; only on success
 *      should the caller mark its app-side order paid
 */
@Injectable({ providedIn: 'root' })
export class PaymentService {
  private http = inject(HttpClient);
  private baseUrl = environment.apiUrl;

  private razorpayLoadPromise: Promise<boolean> | null = null;

  listEnabledGateways(): Observable<{ success: boolean; data: EnabledGateway[] }> {
    return this.http.get<{ success: boolean; data: EnabledGateway[] }>(
      `${this.baseUrl}/payments/enabled-gateways`
    ).pipe(
      catchError(() => of({ success: false, data: [] as EnabledGateway[] }))
    );
  }

  createOrder(request: CreatePaymentOrderRequest):
      Observable<{ success: boolean; message?: string; data?: CreatePaymentOrderResponse }> {
    return this.http.post<{ success: boolean; message?: string; data?: CreatePaymentOrderResponse }>(
      `${this.baseUrl}/payments/create-order`,
      request
    );
  }

  verifyPayment(request: VerifyPaymentRequest): Observable<VerifyPaymentResponse> {
    return this.http.post<VerifyPaymentResponse>(
      `${this.baseUrl}/payments/verify`,
      request
    );
  }

  /**
   * Lazy-load Razorpay's hosted checkout.js. Cached so multiple checkout
   * attempts in one session only hit the network once.
   */
  loadRazorpayScript(): Observable<boolean> {
    if (window.Razorpay) return of(true);
    if (!this.razorpayLoadPromise) {
      this.razorpayLoadPromise = new Promise<boolean>((resolve) => {
        const script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.async = true;
        script.onload = () => resolve(true);
        script.onerror = () => resolve(false);
        document.body.appendChild(script);
      });
    }
    return from(this.razorpayLoadPromise);
  }

  /**
   * Open the Razorpay checkout modal. Caller must have already created an order
   * on the backend and resolved its providerOrderId. `handler` is invoked
   * synchronously when the user completes payment — the caller is responsible
   * for then calling verifyPayment() before marking anything paid.
   */
  openRazorpayCheckout(options: RazorpayCheckoutOptions): void {
    if (!window.Razorpay) {
      throw new Error('Razorpay script not loaded. Call loadRazorpayScript() first.');
    }
    const rzp = new window.Razorpay(options);
    rzp.open();
  }
}
