import { Component, inject, signal, OnDestroy } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { RupeePipe } from '../../shop/rupee.pipe';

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

/**
 * Stand-in for a payment gateway, used only while none is configured. No money
 * moves, and the dialog says so.
 */
@Component({
  selector: 'app-payment-modal',
  imports: [ReactiveFormsModule, RupeePipe],
  template: `
    <header>
      <div><p class="sh-muted">Test payment</p><p class="amount">{{ data.amount | rupee }}</p></div>
      <button type="button" class="sh-icon" (click)="closeModal()" aria-label="Cancel payment"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
    </header>
    <p class="sh-note sh-note--warn"><i class="bi bi-cone-striped" aria-hidden="true"></i><span>No payment gateway is connected yet, so no money will be taken.</span></p>

    @switch (currentStep()) {
      @case ('method') {
        <div class="ways" role="radiogroup" aria-label="Payment method">
          @for (m of methods; track m.id) {
            <button type="button" role="radio" [attr.aria-checked]="selectedMethod() === m.id" (click)="selectMethod(m.id)"><i class="bi" [class]="m.icon" aria-hidden="true"></i><span><strong>{{ m.name }}</strong><small>{{ m.hint }}</small></span></button>
          }
        </div>
        <button type="button" class="sh-btn sh-btn--block" [disabled]="!selectedMethod()" (click)="proceedToDetails()">Continue</button>
      }
      @case ('card') {
        <form [formGroup]="cardForm" class="sh-form" (ngSubmit)="processCardPayment()">
          <div class="sh-field"><label for="pm-number">Card number</label><input id="pm-number" class="sh-input sh-num" formControlName="cardNumber" inputmode="numeric" maxlength="19" (input)="formatCardNumber($event)"><small>For testing use 4111 1111 1111 1111</small></div>
          <div class="two">
            <div class="sh-field"><label for="pm-exp">Expiry</label><input id="pm-exp" class="sh-input" formControlName="expiry" inputmode="numeric" placeholder="MM/YY" maxlength="5" (input)="formatExpiry($event)"></div>
            <div class="sh-field"><label for="pm-cvv">CVV</label><input id="pm-cvv" type="password" class="sh-input" formControlName="cvv" inputmode="numeric" maxlength="4"></div>
          </div>
          <div class="sh-field"><label for="pm-name">Name on card</label><input id="pm-name" class="sh-input" formControlName="cardName"></div>
          <button type="submit" class="sh-btn sh-btn--block" [disabled]="!cardForm.valid || processing()">@if (processing()) { <span class="sh-spin"></span> } Pay {{ data.amount | rupee }}</button>
          <button type="button" class="sh-link" (click)="goBack()">Choose another method</button>
        </form>
      }
      @case ('otp') {
        <div class="sh-form">
          <h2 class="sh-h3">Enter the 6-digit code</h2>
          <p class="sh-muted">Any six digits work in a test payment.</p>
          <div class="otp">@for (i of [0, 1, 2, 3, 4, 5]; track i) { <input type="text" inputmode="numeric" class="sh-input" maxlength="1" [id]="'otp-' + i" [attr.aria-label]="'Digit ' + (i + 1)" (input)="onOtpInput($event, i)" (keydown)="onOtpKeydown($event, i)" (paste)="onOtpPaste($event)"> }</div>
          <button type="button" class="sh-btn sh-btn--block" [disabled]="otpValue().length !== 6 || processing()" (click)="verifyOtp()">@if (processing()) { <span class="sh-spin"></span> } Confirm</button>
          @if (otpTimer() > 0) { <p class="sh-muted sh-small">You can ask for a new code in {{ otpTimer() }}s</p> } @else { <button type="button" class="sh-link" (click)="resendOtp()">Send a new code</button> }
        </div>
      }
      @case ('success') {
        <div class="end"><i class="bi bi-check-circle-fill ok" aria-hidden="true"></i><h2 class="sh-h3">Test payment done</h2><p class="sh-muted sh-small">{{ generatedPaymentId() }}</p><button type="button" class="sh-btn sh-btn--block" (click)="completePayment()">Place the order</button></div>
      }
      @case ('failed') {
        <div class="end"><i class="bi bi-x-circle-fill bad" aria-hidden="true"></i><h2 class="sh-h3">The payment did not go through</h2><p>{{ errorMessage() }}</p><button type="button" class="sh-btn sh-btn--block" (click)="retryPayment()">Try again</button></div>
      }
    }
  `,
  styles: `
    :host { display: grid; gap: 1.1rem; padding: 1.35rem; background: var(--sh-surface); color: var(--sh-ink); max-height: 92dvh; overflow-y: auto; }
    header { display: flex; justify-content: space-between; align-items: flex-start; }
    header .sh-icon { margin: -0.4rem -0.4rem 0 0; }
    .amount { font-family: var(--sh-display); font-size: 2.25rem; font-weight: 850; letter-spacing: -0.005em; line-height: 1.1; }
    .ways { display: grid; gap: 0.6rem; }
    .ways button { display: flex; align-items: center; gap: 1rem; padding: 0.85rem 1rem; border: 2px solid var(--sh-line-2); border-radius: 18px; background: var(--sh-surface); text-align: left; cursor: pointer; }
    .ways button[aria-checked='true'] { border-color: var(--sh-accent); background: var(--sh-accent-soft); }
    .ways i { font-size: 1.4rem; color: var(--sh-accent-text); }
    .ways strong { display: block; font-weight: 650; line-height: 1.3; }
    .ways small { color: var(--sh-muted); }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
    .otp { display: grid; grid-template-columns: repeat(6, 1fr); gap: 0.5rem; }
    .otp input { padding: 0; text-align: center; font-size: 1.3rem; font-weight: 700; }
    .sh-link { justify-self: center; min-height: 40px; }
    .end { display: grid; justify-items: center; gap: 0.75rem; text-align: center; padding-top: 0.5rem; }
    .end > i { font-size: 3rem; line-height: 1; }
    .ok { color: var(--sh-ok); } .bad { color: var(--sh-bad); }
  `,
})
export class PaymentModalComponent implements OnDestroy {
  private fb = inject(FormBuilder);
  private dialogRef = inject(MatDialogRef<PaymentModalComponent>);
  public data: PaymentData = inject(MAT_DIALOG_DATA);

  readonly methods = [
    { id: 'upi', name: 'UPI', hint: 'GPay, PhonePe, Paytm', icon: 'bi-phone' },
    { id: 'card', name: 'Credit or debit card', hint: 'Visa, Mastercard, RuPay', icon: 'bi-credit-card' },
    { id: 'netbanking', name: 'Net banking', hint: 'All major banks', icon: 'bi-bank' },
  ];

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
