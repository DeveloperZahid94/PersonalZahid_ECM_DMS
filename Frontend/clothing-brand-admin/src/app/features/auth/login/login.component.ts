import { Component, inject, signal, OnInit } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { CartService } from '../../../core/services/cart.service';
import { UserRole } from '../../../core/models';
import { PasswordFieldComponent } from '../../../shared/shop/password-field.component';
import { AuthShellComponent } from '../auth-shell.component';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterModule, AuthShellComponent, PasswordFieldComponent],
  template: `
    <app-auth-shell heading="Welcome back" [text]="cart.isGuestCart() ? 'Sign in, and your bag comes with you.' : 'Sign in to your account.'">
      @if (isEmailServiceEnabled()) {
        <div class="modes" role="group" aria-label="How to sign in">
          <button type="button" [attr.aria-pressed]="loginMode() === 'password'" (click)="switchToPasswordLogin()">Password</button>
          <button type="button" [attr.aria-pressed]="loginMode() === 'otp'" (click)="switchToOtpLogin()">Code by email</button>
        </div>
      }
      @if (errorMessage()) { <p class="sh-note sh-note--bad" role="alert"><i class="bi bi-exclamation-circle" aria-hidden="true"></i><span>{{ errorMessage() }}</span></p> }
      @if (successMessage()) { <p class="sh-note sh-note--ok" role="status"><i class="bi bi-check-circle" aria-hidden="true"></i><span>{{ successMessage() }}</span></p> }

      @if (loginMode() === 'password') {
      <form [formGroup]="loginForm" (ngSubmit)="onSubmit()" class="sh-form">
        <div class="sh-field">
          <label for="email">Email</label>
          <input id="email" type="email" inputmode="email" class="sh-input" formControlName="email" autocomplete="email">
          @if (loginForm.get('email')?.invalid && loginForm.get('email')?.touched) { <span class="sh-error">Enter an email like name&#64;example.com</span> }
        </div>
        <div>
          <app-password-field name="password" [control]="control(loginForm, 'password')" />
          <a class="sh-link forgot" routerLink="/auth/forgot-password">Forgot password?</a>
        </div>
        <button type="submit" class="sh-btn sh-btn--lg sh-btn--block" [disabled]="loading()">@if (loading()) { <span class="sh-spin"></span> Signing in } @else { Sign in }</button>
      </form>
      } @else if (otpStep() === 'request') {
      <form [formGroup]="otpRequestForm" (ngSubmit)="requestOtp()" class="sh-form">
        <p class="sh-muted">We email you a one-time code. No password needed.</p>
        <div class="sh-field">
          <label for="otp-email">Email</label>
          <input id="otp-email" type="email" inputmode="email" class="sh-input" formControlName="email" autocomplete="email">
          @if (otpRequestForm.get('email')?.invalid && otpRequestForm.get('email')?.touched) { <span class="sh-error">Enter an email like name&#64;example.com</span> }
        </div>
        <button type="submit" class="sh-btn sh-btn--lg sh-btn--block" [disabled]="loading()">@if (loading()) { <span class="sh-spin"></span> Sending } @else { Email me a code }</button>
      </form>
      } @else {
      <form [formGroup]="otpVerifyForm" (ngSubmit)="verifyOtp()" class="sh-form">
        <div class="sh-field">
          <label for="otp-code">6-digit code sent to {{ otpEmail() }}</label>
          <input id="otp-code" class="sh-input code" formControlName="otpCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6">
          @if (otpVerifyForm.get('otpCode')?.invalid && otpVerifyForm.get('otpCode')?.touched) { <span class="sh-error">Enter all six digits</span> }
        </div>
        <button type="submit" class="sh-btn sh-btn--lg sh-btn--block" [disabled]="loading()">@if (loading()) { <span class="sh-spin"></span> Checking } @else { Sign in }</button>
        <div class="two"><button type="button" class="sh-link" (click)="resendOtp()" [disabled]="loading()">Send it again</button><button type="button" class="sh-link" (click)="backToOtpRequest()">Use another email</button></div>
      </form>
      }
      <div class="swap">
        <span>New here?</span>
        <a class="sh-btn sh-btn--line sh-btn--block" routerLink="/auth/register" [queryParams]="{ returnUrl: route.snapshot.queryParams['returnUrl'] }">Create an account</a>
        @if (buying) { <a class="sh-link" routerLink="/shop/checkout" [queryParams]="{ mode: 'guest' }">Check out as a guest</a> }
      </div>
    </app-auth-shell>
  `,
  styles: `
    .modes { display: grid; grid-template-columns: 1fr 1fr; padding: 5px; border-radius: 99px; background: var(--sh-wash); }
    .modes button { min-height: 44px; border: 0; border-radius: 99px; background: none; font-weight: 650; cursor: pointer; }
    .modes button[aria-pressed='true'] { background: var(--sh-ink); color: var(--sh-bg); }
    .code { font-size: 1.5rem; font-weight: 700; letter-spacing: 0.4em; }
    .two { display: flex; justify-content: space-between; gap: 1rem; }
  `,
})
export class LoginComponent implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);
  protected cart = inject(CartService);
  route = inject(ActivatedRoute); // Public for template access
  /** Came here from checkout: they can still buy without an account. */
  protected readonly buying = String(this.route.snapshot.queryParams['returnUrl'] ?? '').startsWith('/shop/checkout') && this.cart.isGuestCart();

  loginForm: FormGroup;
  otpRequestForm: FormGroup;
  otpVerifyForm: FormGroup;
  loading = signal(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);

  // OTP Login state
  loginMode = signal<'password' | 'otp'>('password');
  otpStep = signal<'request' | 'verify'>('request');
  otpEmail = signal<string>('');

  // Email service status
  isEmailServiceEnabled = signal(false);
  checkingEmailStatus = signal(true);

  constructor() {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]]
    });

    this.otpRequestForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]]
    });

    this.otpVerifyForm = this.fb.group({
      otpCode: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(6)]]
    });
  }

  ngOnInit(): void {
    this.checkEmailServiceStatus();
  }

  private checkEmailServiceStatus(): void {
    this.authService.checkEmailServiceStatus().subscribe({
      next: (response) => {
        this.isEmailServiceEnabled.set(response.isEmailEnabled);
        this.checkingEmailStatus.set(false);
      },
      error: () => {
        this.isEmailServiceEnabled.set(false);
        this.checkingEmailStatus.set(false);
      }
    });
  }

  switchToOtpLogin() {
    this.loginMode.set('otp');
    this.otpStep.set('request');
    this.errorMessage.set(null);
    this.successMessage.set(null);
  }

  switchToPasswordLogin() {
    this.loginMode.set('password');
    this.errorMessage.set(null);
    this.successMessage.set(null);
  }

  requestOtp() {
    if (this.otpRequestForm.invalid) {
      this.otpRequestForm.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const email = this.otpRequestForm.value.email;
    this.otpEmail.set(email);

    this.authService.requestOtp(email).subscribe({
      next: (response) => {
        this.loading.set(false);
        if (response.success) {
          this.successMessage.set(response.message || 'OTP sent to your email!');
          this.otpStep.set('verify');
        } else {
          // Email not registered or other error
          this.errorMessage.set(response.message || 'Failed to send OTP');
        }
      },
      error: (error) => {
        this.loading.set(false);
        this.errorMessage.set(error.message || 'Failed to send OTP');
      }
    });
  }

  verifyOtp() {
    if (this.otpVerifyForm.invalid) {
      this.otpVerifyForm.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const otpCode = this.otpVerifyForm.value.otpCode;

    this.authService.verifyOtp(this.otpEmail(), otpCode).subscribe({
      next: (user) => {
        this.loading.set(false);
        this.navigateAfterLogin(user);
      },
      error: (error) => {
        this.loading.set(false);
        this.errorMessage.set(error.message || 'Invalid or expired OTP');
      }
    });
  }

  resendOtp() {
    this.requestOtp();
  }

  backToOtpRequest() {
    this.otpStep.set('request');
    this.otpVerifyForm.reset();
    this.errorMessage.set(null);
    this.successMessage.set(null);
  }

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);
    const { email, password } = this.loginForm.value;

    this.authService.login({ email, password }).subscribe({
      next: (user) => {
        this.loading.set(false);
        this.navigateAfterLogin(user);
      },
      error: (error) => {
        this.loading.set(false);
        this.errorMessage.set(error.message || 'Login failed. Please try again.');
      }
    });
  }

  /** Takes the bag along first, so checkout does not open empty. */
  private navigateAfterLogin(user: any): void {
    this.cart.syncGuestCartToServer().subscribe(() => this.leave(user));
  }

  private leave(user: any): void {
    // If the SuperAdmin reset this user's password, force them through the
    // change-password screen before letting them into the app.
    if (user?.mustChangePassword) {
      this.router.navigateByUrl('/auth/force-change-password');
      return;
    }

    const returnUrl = this.route.snapshot.queryParams['returnUrl'];

    if (returnUrl) {
      this.router.navigateByUrl(returnUrl);
    } else {
      if (user.role === UserRole.Admin || user.role === UserRole.SuperAdmin) {
        this.router.navigateByUrl('/dashboard');
      } else if (user.role === UserRole.DeliveryAgent) {
        this.router.navigateByUrl('/delivery/dashboard');
      } else {
        this.router.navigateByUrl('/shop');
      }
    }
  }

  /** Typed access for the password field. */
  protected control(form: FormGroup, name: string): FormControl<string> {
    return form.get(name) as FormControl<string>;
  }
}
