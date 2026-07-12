import { Component, inject, signal, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

export interface PaymentData {
  amount: number;
  orderId?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
}

export interface PaymentResult {
  success: boolean;
  paymentId?: string;
  message?: string;
}

@Component({
  selector: 'app-payment-modal',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="payment-modal">
      <!-- Header -->
      <div class="payment-header">
        <div class="brand-section">
          <div class="brand-logo">
            <i class="bi bi-shield-lock-fill"></i>
          </div>
          <div class="brand-info">
            <span class="brand-name">Arn-Me</span>
            <span class="secure-badge">
              <i class="bi bi-lock-fill"></i>
              Secure Payment
            </span>
          </div>
        </div>
        <button class="close-btn" (click)="closeModal()">
          <i class="bi bi-x-lg"></i>
        </button>
      </div>

      <!-- Amount Display -->
      <div class="amount-section">
        <span class="amount-label">Amount to Pay</span>
        <span class="amount-value">₹{{ data.amount.toFixed(2) }}</span>
      </div>

      <!-- Payment Steps -->
      <div class="payment-content">
        @switch (currentStep()) {
          @case ('method') {
            <!-- Payment Method Selection -->
            <div class="step-content method-step">
              <h3 class="step-title">Select Payment Method</h3>

              <div class="payment-methods">
                <button
                  class="method-card"
                  [class.selected]="selectedMethod() === 'card'"
                  (click)="selectMethod('card')">
                  <div class="method-icon card-icon">
                    <i class="bi bi-credit-card-2-front"></i>
                  </div>
                  <span class="method-name">Credit/Debit Card</span>
                  <div class="card-brands">
                    <i class="bi bi-credit-card"></i>
                    <span>Visa, Mastercard, RuPay</span>
                  </div>
                </button>

                <button
                  class="method-card"
                  [class.selected]="selectedMethod() === 'upi'"
                  (click)="selectMethod('upi')">
                  <div class="method-icon upi-icon">
                    <i class="bi bi-phone"></i>
                  </div>
                  <span class="method-name">UPI</span>
                  <div class="card-brands">
                    <span>GPay, PhonePe, Paytm</span>
                  </div>
                </button>

                <button
                  class="method-card"
                  [class.selected]="selectedMethod() === 'netbanking'"
                  (click)="selectMethod('netbanking')">
                  <div class="method-icon bank-icon">
                    <i class="bi bi-bank"></i>
                  </div>
                  <span class="method-name">Net Banking</span>
                  <div class="card-brands">
                    <span>All major banks</span>
                  </div>
                </button>
              </div>

              <button
                class="proceed-btn"
                [disabled]="!selectedMethod()"
                (click)="proceedToDetails()">
                <span>Continue</span>
                <i class="bi bi-arrow-right"></i>
              </button>
            </div>
          }

          @case ('card') {
            <!-- Card Details -->
            <div class="step-content card-step">
              <button class="back-btn" (click)="goBack()">
                <i class="bi bi-arrow-left"></i>
                <span>Back</span>
              </button>

              <h3 class="step-title">Enter Card Details</h3>
              <p class="test-notice">
                <i class="bi bi-info-circle"></i>
                Test Mode: Use card number 4111 1111 1111 1111
              </p>

              <form [formGroup]="cardForm" class="card-form">
                <div class="form-group">
                  <label>Card Number</label>
                  <div class="input-wrapper card-input">
                    <i class="bi bi-credit-card"></i>
                    <input
                      type="text"
                      formControlName="cardNumber"
                      placeholder="1234 5678 9012 3456"
                      maxlength="19"
                      (input)="formatCardNumber($event)">
                    <div class="card-type" *ngIf="getCardType()">
                      <i class="bi bi-credit-card-2-front"></i>
                    </div>
                  </div>
                </div>

                <div class="form-row">
                  <div class="form-group half">
                    <label>Expiry Date</label>
                    <div class="input-wrapper">
                      <i class="bi bi-calendar"></i>
                      <input
                        type="text"
                        formControlName="expiry"
                        placeholder="MM/YY"
                        maxlength="5"
                        (input)="formatExpiry($event)">
                    </div>
                  </div>
                  <div class="form-group half">
                    <label>CVV</label>
                    <div class="input-wrapper">
                      <i class="bi bi-lock"></i>
                      <input
                        type="password"
                        formControlName="cvv"
                        placeholder="***"
                        maxlength="4">
                    </div>
                  </div>
                </div>

                <div class="form-group">
                  <label>Name on Card</label>
                  <div class="input-wrapper">
                    <i class="bi bi-person"></i>
                    <input
                      type="text"
                      formControlName="cardName"
                      placeholder="JOHN DOE">
                  </div>
                </div>

                <button
                  type="button"
                  class="pay-btn"
                  [disabled]="!cardForm.valid || processing()"
                  (click)="processCardPayment()">
                  @if (processing()) {
                    <mat-spinner diameter="20"></mat-spinner>
                    <span>Processing...</span>
                  } @else {
                    <i class="bi bi-lock-fill"></i>
                    <span>Pay ₹{{ data.amount.toFixed(2) }}</span>
                  }
                </button>
              </form>
            </div>
          }

          @case ('otp') {
            <!-- OTP Verification -->
            <div class="step-content otp-step">
              <div class="otp-header">
                <div class="otp-icon">
                  <i class="bi bi-shield-check"></i>
                </div>
                <h3>OTP Verification</h3>
                <p>Enter the 6-digit OTP sent to your registered mobile number ending with ****{{ data.customerPhone.slice(-4) }}</p>
              </div>

              <p class="test-notice">
                <i class="bi bi-info-circle"></i>
                Test Mode: Enter any 6-digit OTP (e.g., 123456)
              </p>

              <div class="otp-inputs">
                @for (i of [0,1,2,3,4,5]; track i) {
                  <input
                    type="text"
                    class="otp-input"
                    maxlength="1"
                    [id]="'otp-' + i"
                    (input)="onOtpInput($event, i)"
                    (keydown)="onOtpKeydown($event, i)"
                    (paste)="onOtpPaste($event)">
                }
              </div>

              <div class="otp-timer">
                @if (otpTimer() > 0) {
                  <span>Resend OTP in {{ otpTimer() }}s</span>
                } @else {
                  <button class="resend-btn" (click)="resendOtp()">
                    <i class="bi bi-arrow-clockwise"></i>
                    Resend OTP
                  </button>
                }
              </div>

              <button
                class="verify-btn"
                [disabled]="otpValue().length !== 6 || processing()"
                (click)="verifyOtp()">
                @if (processing()) {
                  <mat-spinner diameter="20"></mat-spinner>
                  <span>Verifying...</span>
                } @else {
                  <span>Verify & Pay</span>
                }
              </button>
            </div>
          }

          @case ('success') {
            <!-- Payment Success -->
            <div class="step-content success-step">
              <div class="success-animation">
                <div class="success-icon">
                  <i class="bi bi-check-lg"></i>
                </div>
              </div>
              <h3>Payment Successful!</h3>
              <p class="payment-id">Payment ID: {{ generatedPaymentId() }}</p>
              <p class="success-message">Your payment of <strong>₹{{ data.amount.toFixed(2) }}</strong> has been processed successfully.</p>

              <button class="done-btn" (click)="completePayment()">
                <span>Continue</span>
                <i class="bi bi-arrow-right"></i>
              </button>
            </div>
          }

          @case ('failed') {
            <!-- Payment Failed -->
            <div class="step-content failed-step">
              <div class="failed-icon">
                <i class="bi bi-x-lg"></i>
              </div>
              <h3>Payment Failed</h3>
              <p class="failed-message">{{ errorMessage() }}</p>

              <button class="retry-btn" (click)="retryPayment()">
                <i class="bi bi-arrow-clockwise"></i>
                <span>Try Again</span>
              </button>
              <button class="cancel-btn" (click)="closeModal()">
                Cancel
              </button>
            </div>
          }
        }
      </div>

      <!-- Footer -->
      <div class="payment-footer">
        <div class="secure-info">
          <i class="bi bi-shield-lock"></i>
          <span>256-bit SSL Encrypted</span>
        </div>
        <div class="powered-by">
          Powered by <strong>SecurePay</strong>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .payment-modal {
      width: 420px;
      max-width: 95vw;
      background: white;
      border-radius: 1rem;
      overflow: hidden;
      font-family: 'Inter', sans-serif;
    }

    /* Header */
    .payment-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem 1.25rem;
      background: linear-gradient(135deg, #1e3a5f 0%, #2d5a87 100%);
      color: white;
    }

    .brand-section {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    .brand-logo {
      width: 40px;
      height: 40px;
      background: rgba(255,255,255,0.15);
      border-radius: 0.5rem;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.25rem;
    }

    .brand-info {
      display: flex;
      flex-direction: column;
    }

    .brand-name {
      font-weight: 700;
      font-size: 1.125rem;
    }

    .secure-badge {
      font-size: 0.75rem;
      opacity: 0.9;
      display: flex;
      align-items: center;
      gap: 0.25rem;
    }

    .close-btn {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      border: none;
      background: rgba(255,255,255,0.15);
      color: white;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background 0.2s;
    }

    .close-btn:hover {
      background: rgba(255,255,255,0.25);
    }

    /* Amount Section */
    .amount-section {
      padding: 1.25rem;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .amount-label {
      color: #64748b;
      font-size: 0.875rem;
    }

    .amount-value {
      font-size: 1.5rem;
      font-weight: 800;
      color: #1e293b;
    }

    /* Payment Content */
    .payment-content {
      padding: 1.5rem;
      min-height: 300px;
    }

    .step-title {
      font-size: 1.125rem;
      font-weight: 700;
      color: #1e293b;
      margin: 0 0 1rem;
    }

    .test-notice {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.75rem;
      background: #fef3c7;
      color: #92400e;
      border-radius: 0.5rem;
      font-size: 0.8125rem;
      margin-bottom: 1rem;
    }

    /* Payment Methods */
    .payment-methods {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      margin-bottom: 1.5rem;
    }

    .method-card {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 1rem;
      border: 2px solid #e2e8f0;
      border-radius: 0.75rem;
      background: white;
      cursor: pointer;
      transition: all 0.2s;
      text-align: left;
    }

    .method-card:hover {
      border-color: #3b82f6;
      background: #f8fafc;
    }

    .method-card.selected {
      border-color: #3b82f6;
      background: #eff6ff;
    }

    .method-icon {
      width: 48px;
      height: 48px;
      border-radius: 0.5rem;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.5rem;
    }

    .card-icon { background: #dbeafe; color: #2563eb; }
    .upi-icon { background: #dcfce7; color: #16a34a; }
    .bank-icon { background: #fce7f3; color: #db2777; }

    .method-name {
      font-weight: 600;
      color: #1e293b;
      flex: 1;
    }

    .card-brands {
      font-size: 0.75rem;
      color: #64748b;
    }

    /* Form Styles */
    .card-form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
    }

    .form-group label {
      font-size: 0.8125rem;
      font-weight: 600;
      color: #475569;
    }

    .form-row {
      display: flex;
      gap: 1rem;
    }

    .form-group.half {
      flex: 1;
    }

    .input-wrapper {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.75rem 1rem;
      border: 1px solid #e2e8f0;
      border-radius: 0.5rem;
      background: #f8fafc;
      transition: all 0.2s;
    }

    .input-wrapper:focus-within {
      border-color: #3b82f6;
      background: white;
      box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
    }

    .input-wrapper i {
      color: #94a3b8;
      font-size: 1rem;
    }

    .input-wrapper input {
      flex: 1;
      border: none;
      background: none;
      font-size: 0.9375rem;
      color: #1e293b;
      outline: none;
    }

    .input-wrapper input::placeholder {
      color: #94a3b8;
    }

    .card-type {
      color: #3b82f6;
    }

    /* Buttons */
    .back-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.5rem 0;
      background: none;
      border: none;
      color: #3b82f6;
      font-weight: 500;
      cursor: pointer;
      margin-bottom: 1rem;
    }

    .proceed-btn, .pay-btn, .verify-btn, .done-btn {
      width: 100%;
      padding: 1rem;
      border: none;
      border-radius: 0.75rem;
      font-size: 1rem;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      transition: all 0.2s;
    }

    .proceed-btn, .pay-btn {
      background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
      color: white;
    }

    .proceed-btn:hover:not(:disabled), .pay-btn:hover:not(:disabled) {
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(59, 130, 246, 0.35);
    }

    .proceed-btn:disabled, .pay-btn:disabled, .verify-btn:disabled {
      opacity: 0.6;
      cursor: not-allowed;
      transform: none;
    }

    .verify-btn {
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      color: white;
      margin-top: 1.5rem;
    }

    .done-btn {
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      color: white;
      margin-top: 1rem;
    }

    /* OTP Step */
    .otp-step {
      text-align: center;
    }

    .otp-header {
      margin-bottom: 1.5rem;
    }

    .otp-icon {
      width: 64px;
      height: 64px;
      background: linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 1rem;
      font-size: 2rem;
      color: #3b82f6;
    }

    .otp-header h3 {
      font-size: 1.25rem;
      font-weight: 700;
      color: #1e293b;
      margin: 0 0 0.5rem;
    }

    .otp-header p {
      color: #64748b;
      font-size: 0.875rem;
      margin: 0;
    }

    .otp-inputs {
      display: flex;
      justify-content: center;
      gap: 0.5rem;
      margin: 1.5rem 0;
    }

    .otp-input {
      width: 48px;
      height: 56px;
      border: 2px solid #e2e8f0;
      border-radius: 0.5rem;
      text-align: center;
      font-size: 1.25rem;
      font-weight: 700;
      color: #1e293b;
      transition: all 0.2s;
    }

    .otp-input:focus {
      outline: none;
      border-color: #3b82f6;
      box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
    }

    .otp-timer {
      color: #64748b;
      font-size: 0.875rem;
    }

    .resend-btn {
      background: none;
      border: none;
      color: #3b82f6;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
    }

    /* Success Step */
    .success-step {
      text-align: center;
      padding: 2rem 0;
    }

    .success-animation {
      margin-bottom: 1.5rem;
    }

    .success-icon {
      width: 80px;
      height: 80px;
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto;
      font-size: 2.5rem;
      color: white;
      animation: scaleIn 0.3s ease;
    }

    @keyframes scaleIn {
      from { transform: scale(0); }
      to { transform: scale(1); }
    }

    .success-step h3 {
      font-size: 1.5rem;
      font-weight: 700;
      color: #1e293b;
      margin: 0 0 0.5rem;
    }

    .payment-id {
      font-size: 0.8125rem;
      color: #64748b;
      font-family: monospace;
      margin: 0 0 1rem;
    }

    .success-message {
      color: #475569;
      margin: 0;
    }

    /* Failed Step */
    .failed-step {
      text-align: center;
      padding: 2rem 0;
    }

    .failed-icon {
      width: 80px;
      height: 80px;
      background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 1.5rem;
      font-size: 2.5rem;
      color: white;
    }

    .failed-step h3 {
      font-size: 1.5rem;
      font-weight: 700;
      color: #1e293b;
      margin: 0 0 0.5rem;
    }

    .failed-message {
      color: #64748b;
      margin: 0 0 1.5rem;
    }

    .retry-btn {
      width: 100%;
      padding: 1rem;
      background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
      color: white;
      border: none;
      border-radius: 0.75rem;
      font-size: 1rem;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      margin-bottom: 0.75rem;
    }

    .cancel-btn {
      width: 100%;
      padding: 0.75rem;
      background: none;
      border: 1px solid #e2e8f0;
      border-radius: 0.75rem;
      color: #64748b;
      font-weight: 500;
      cursor: pointer;
    }

    /* Footer */
    .payment-footer {
      padding: 1rem 1.25rem;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.75rem;
      color: #64748b;
    }

    .secure-info {
      display: flex;
      align-items: center;
      gap: 0.375rem;
    }

    .secure-info i {
      color: #10b981;
    }

    .powered-by strong {
      color: #1e293b;
    }

    /* Spinner */
    mat-spinner {
      display: inline-block;
    }

    ::ng-deep .mat-mdc-progress-spinner circle {
      stroke: white !important;
    }
  `]
})
export class PaymentModalComponent implements OnDestroy {
  private fb = inject(FormBuilder);
  private dialogRef = inject(MatDialogRef<PaymentModalComponent>);
  public data: PaymentData = inject(MAT_DIALOG_DATA);

  currentStep = signal<'method' | 'card' | 'upi' | 'otp' | 'success' | 'failed'>('method');
  selectedMethod = signal<string | null>(null);
  processing = signal(false);
  errorMessage = signal('');
  otpValue = signal('');
  otpTimer = signal(30);
  generatedPaymentId = signal('');

  private otpInterval: any;

  cardForm: FormGroup = this.fb.group({
    cardNumber: ['', [Validators.required, Validators.pattern(/^(\d{4}\s){3}\d{4}$/)]],
    expiry: ['', [Validators.required, Validators.pattern(/^(0[1-9]|1[0-2])\/\d{2}$/)]],
    cvv: ['', [Validators.required, Validators.pattern(/^\d{3,4}$/)]],
    cardName: ['', [Validators.required, Validators.minLength(3)]]
  });

  ngOnDestroy() {
    if (this.otpInterval) {
      clearInterval(this.otpInterval);
    }
  }

  selectMethod(method: string) {
    this.selectedMethod.set(method);
  }

  proceedToDetails() {
    const method = this.selectedMethod();
    if (method === 'card') {
      this.currentStep.set('card');
    } else if (method === 'upi' || method === 'netbanking') {
      // For demo, go directly to OTP
      this.startOtpTimer();
      this.currentStep.set('otp');
    }
  }

  goBack() {
    this.currentStep.set('method');
  }

  formatCardNumber(event: Event) {
    const input = event.target as HTMLInputElement;
    let value = input.value.replace(/\D/g, '');
    value = value.replace(/(\d{4})(?=\d)/g, '$1 ');
    input.value = value.substring(0, 19);
    this.cardForm.patchValue({ cardNumber: input.value });
    this.cardForm.get('cardNumber')?.updateValueAndValidity();
  }

  formatExpiry(event: Event) {
    const input = event.target as HTMLInputElement;
    let value = input.value.replace(/\D/g, '');
    if (value.length >= 2) {
      value = value.substring(0, 2) + '/' + value.substring(2);
    }
    input.value = value.substring(0, 5);
    this.cardForm.patchValue({ expiry: input.value });
    this.cardForm.get('expiry')?.updateValueAndValidity();
  }

  getCardType(): string | null {
    const cardNumber = this.cardForm.get('cardNumber')?.value?.replace(/\s/g, '') || '';
    if (cardNumber.startsWith('4')) return 'visa';
    if (cardNumber.startsWith('5')) return 'mastercard';
    if (cardNumber.startsWith('6')) return 'rupay';
    return null;
  }

  processCardPayment() {
    if (this.cardForm.invalid) return;

    this.processing.set(true);

    // Simulate card validation
    setTimeout(() => {
      this.processing.set(false);
      this.startOtpTimer();
      this.currentStep.set('otp');
    }, 1500);
  }

  startOtpTimer() {
    this.otpTimer.set(30);
    this.otpInterval = setInterval(() => {
      const current = this.otpTimer();
      if (current > 0) {
        this.otpTimer.set(current - 1);
      } else {
        clearInterval(this.otpInterval);
      }
    }, 1000);
  }

  resendOtp() {
    this.startOtpTimer();
  }

  onOtpInput(event: Event, index: number) {
    const input = event.target as HTMLInputElement;
    const value = input.value;

    if (value && index < 5) {
      const nextInput = document.getElementById(`otp-${index + 1}`) as HTMLInputElement;
      nextInput?.focus();
    }

    this.updateOtpValue();
  }

  onOtpKeydown(event: KeyboardEvent, index: number) {
    if (event.key === 'Backspace' && index > 0) {
      const input = event.target as HTMLInputElement;
      if (!input.value) {
        const prevInput = document.getElementById(`otp-${index - 1}`) as HTMLInputElement;
        prevInput?.focus();
      }
    }
  }

  onOtpPaste(event: ClipboardEvent) {
    event.preventDefault();
    const pastedData = event.clipboardData?.getData('text') || '';
    const digits = pastedData.replace(/\D/g, '').substring(0, 6);

    digits.split('').forEach((digit, index) => {
      const input = document.getElementById(`otp-${index}`) as HTMLInputElement;
      if (input) {
        input.value = digit;
      }
    });

    this.updateOtpValue();
  }

  updateOtpValue() {
    let otp = '';
    for (let i = 0; i < 6; i++) {
      const input = document.getElementById(`otp-${i}`) as HTMLInputElement;
      otp += input?.value || '';
    }
    this.otpValue.set(otp);
  }

  verifyOtp() {
    if (this.otpValue().length !== 6) return;

    this.processing.set(true);

    // Simulate OTP verification
    setTimeout(() => {
      this.processing.set(false);

      // Generate payment ID
      this.generatedPaymentId.set(`PAY_${Date.now()}_${Math.random().toString(36).substring(7).toUpperCase()}`);

      // Success!
      this.currentStep.set('success');

      if (this.otpInterval) {
        clearInterval(this.otpInterval);
      }
    }, 2000);
  }

  completePayment() {
    this.dialogRef.close({
      success: true,
      paymentId: this.generatedPaymentId()
    } as PaymentResult);
  }

  retryPayment() {
    this.currentStep.set('method');
    this.selectedMethod.set(null);
    this.cardForm.reset();
    this.otpValue.set('');
  }

  closeModal() {
    this.dialogRef.close({
      success: false,
      message: 'Payment cancelled'
    } as PaymentResult);
  }
}
