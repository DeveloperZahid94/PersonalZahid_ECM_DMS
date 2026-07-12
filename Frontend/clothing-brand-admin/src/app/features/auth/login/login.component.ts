import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { UserRole } from '../../../core/models';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule
  ],
  template: `
    <div class="login-wrapper">
      <div class="split-container">
        <!-- Left Panel: Brand Image -->
        <div class="left-panel">
          <div class="panel-overlay"></div>
          <div class="panel-gradient"></div>

          <!-- Branding Top -->
          <a [routerLink]="['/shop']" class="brand-top">
            <div class="brand-icon">
              <i class="bi bi-bag-heart-fill"></i>
            </div>
            <h2 class="brand-title">ARN-ME</h2>
          </a>

          <!-- Content Center -->
          <div class="brand-content">
            <h1 class="hero-title">
              Manage your store with <span class="text-accent">elegance</span>.
            </h1>
            <p class="hero-subtitle">
              The complete admin dashboard for modern clothing brands and fashion retail.
            </p>
          </div>

          <!-- Footer -->
          <div class="brand-footer">
            © 2026 Arn-Me. All rights reserved.
          </div>
        </div>

        <!-- Right Panel: Login Form -->
        <div class="right-panel">
          <!-- Mobile Branding -->
          <a [routerLink]="['/shop']" class="mobile-brand">
            <div class="brand-icon-sm">
              <i class="bi bi-bag-heart-fill"></i>
            </div>
            <h2 class="brand-title-sm">Arn-Me</h2>
          </a>

          <div class="login-content">
            <!-- Header -->
            <div class="login-header">
              <h2 class="welcome-title">Welcome Back</h2>
              <p class="welcome-subtitle">Enter your details to access your dashboard.</p>
            </div>

            <!-- Login Mode Toggle -->
            @if (isEmailServiceEnabled()) {
            <div class="login-mode-toggle">
              <button type="button"
                      class="mode-btn"
                      [class.active]="loginMode() === 'password'"
                      (click)="switchToPasswordLogin()">
                <i class="bi bi-lock"></i>
                Password
              </button>
              <button type="button"
                      class="mode-btn"
                      [class.active]="loginMode() === 'otp'"
                      (click)="switchToOtpLogin()">
                <i class="bi bi-envelope"></i>
                Email OTP
              </button>
            </div>
            }

            <!-- Error Alert -->
            @if (errorMessage()) {
              <div class="alert alert-danger d-flex align-items-center mb-4" role="alert">
                <i class="bi bi-exclamation-circle me-2"></i>
                <div class="flex-grow-1">{{ errorMessage() }}</div>
                <button type="button" class="btn-close btn-close-sm" (click)="errorMessage.set(null)"></button>
              </div>
            }

            <!-- Success Alert -->
            @if (successMessage()) {
              <div class="alert alert-success d-flex align-items-center mb-4" role="alert">
                <i class="bi bi-check-circle me-2"></i>
                <div class="flex-grow-1">{{ successMessage() }}</div>
                <button type="button" class="btn-close btn-close-sm" (click)="successMessage.set(null)"></button>
              </div>
            }

            <!-- Password Login Form -->
            @if (loginMode() === 'password') {
            <form [formGroup]="loginForm" (ngSubmit)="onSubmit()" class="login-form">
              <!-- Email Field -->
              <div class="form-group">
                <label class="form-label-custom" for="email">Email Address</label>
                <div class="input-wrapper">
                  <i class="bi bi-envelope input-icon"></i>
                  <input type="email"
                         id="email"
                         class="form-input"
                         formControlName="email"
                         placeholder="name@company.com"
                         [class.is-invalid]="loginForm.get('email')?.invalid && loginForm.get('email')?.touched">
                </div>
                @if (loginForm.get('email')?.hasError('required') && loginForm.get('email')?.touched) {
                  <div class="error-text">Email is required</div>
                }
                @if (loginForm.get('email')?.hasError('email') && loginForm.get('email')?.touched) {
                  <div class="error-text">Please enter a valid email</div>
                }
              </div>

              <!-- Password Field -->
              <div class="form-group">
                <div class="d-flex justify-content-between align-items-center mb-2">
                  <label class="form-label-custom mb-0" for="password">Password</label>
                  <a [routerLink]="['/auth/forgot-password']" class="forgot-link">Forgot password?</a>
                </div>
                <div class="input-wrapper">
                  <i class="bi bi-lock input-icon"></i>
                  <input [type]="hidePassword() ? 'password' : 'text'"
                         id="password"
                         class="form-input"
                         formControlName="password"
                         placeholder="••••••••"
                         [class.is-invalid]="loginForm.get('password')?.invalid && loginForm.get('password')?.touched">
                  <button type="button" class="toggle-password" (click)="hidePassword.set(!hidePassword())">
                    <i class="bi" [class.bi-eye]="hidePassword()" [class.bi-eye-slash]="!hidePassword()"></i>
                  </button>
                </div>
                @if (loginForm.get('password')?.hasError('required') && loginForm.get('password')?.touched) {
                  <div class="error-text">Password is required</div>
                }
                @if (loginForm.get('password')?.hasError('minlength') && loginForm.get('password')?.touched) {
                  <div class="error-text">Password must be at least 6 characters</div>
                }
              </div>

              <!-- Remember Me -->
              <div class="form-check-custom">
                <input type="checkbox" id="remember" class="check-input">
                <label for="remember" class="check-label">Remember this device</label>
              </div>

              <!-- Submit Button -->
              <button type="submit"
                      class="submit-btn"
                      [disabled]="loading() || loginForm.invalid">
                @if (loading()) {
                  <span class="spinner-border spinner-border-sm me-2" role="status"></span>
                  Signing in...
                } @else {
                  Sign In to Dashboard
                }
              </button>
            </form>
            }

            <!-- OTP Login Forms -->
            @if (loginMode() === 'otp') {
              <!-- OTP Request Form -->
              @if (otpStep() === 'request') {
                <form [formGroup]="otpRequestForm" (ngSubmit)="requestOtp()" class="login-form">
                  <div class="otp-info">
                    <i class="bi bi-shield-check"></i>
                    <p>We'll send a one-time code to your email for secure passwordless login.</p>
                  </div>

                  <!-- Email Field -->
                  <div class="form-group">
                    <label class="form-label-custom" for="otp-email">Email Address</label>
                    <div class="input-wrapper">
                      <i class="bi bi-envelope input-icon"></i>
                      <input type="email"
                             id="otp-email"
                             class="form-input"
                             formControlName="email"
                             placeholder="name@company.com"
                             [class.is-invalid]="otpRequestForm.get('email')?.invalid && otpRequestForm.get('email')?.touched">
                    </div>
                    @if (otpRequestForm.get('email')?.hasError('required') && otpRequestForm.get('email')?.touched) {
                      <div class="error-text">Email is required</div>
                    }
                    @if (otpRequestForm.get('email')?.hasError('email') && otpRequestForm.get('email')?.touched) {
                      <div class="error-text">Please enter a valid email</div>
                    }
                  </div>

                  <!-- Submit Button -->
                  <button type="submit"
                          class="submit-btn"
                          [disabled]="loading() || otpRequestForm.invalid">
                    @if (loading()) {
                      <span class="spinner-border spinner-border-sm me-2" role="status"></span>
                      Sending Code...
                    } @else {
                      Send Login Code
                    }
                  </button>
                </form>
              }

              <!-- OTP Verify Form -->
              @if (otpStep() === 'verify') {
                <form [formGroup]="otpVerifyForm" (ngSubmit)="verifyOtp()" class="login-form">
                  <div class="otp-info">
                    <i class="bi bi-envelope-check"></i>
                    <p>Enter the 6-digit code sent to <strong>{{ otpEmail() }}</strong></p>
                  </div>

                  <!-- OTP Code Field -->
                  <div class="form-group">
                    <label class="form-label-custom" for="otp-code">Verification Code</label>
                    <div class="input-wrapper">
                      <i class="bi bi-shield-lock input-icon"></i>
                      <input type="text"
                             id="otp-code"
                             class="form-input otp-input"
                             formControlName="otpCode"
                             placeholder="000000"
                             maxlength="6"
                             [class.is-invalid]="otpVerifyForm.get('otpCode')?.invalid && otpVerifyForm.get('otpCode')?.touched">
                    </div>
                    @if (otpVerifyForm.get('otpCode')?.hasError('required') && otpVerifyForm.get('otpCode')?.touched) {
                      <div class="error-text">Verification code is required</div>
                    }
                    @if (otpVerifyForm.get('otpCode')?.hasError('minlength') && otpVerifyForm.get('otpCode')?.touched) {
                      <div class="error-text">Code must be 6 digits</div>
                    }
                  </div>

                  <!-- Submit Button -->
                  <button type="submit"
                          class="submit-btn"
                          [disabled]="loading() || otpVerifyForm.invalid">
                    @if (loading()) {
                      <span class="spinner-border spinner-border-sm me-2" role="status"></span>
                      Verifying...
                    } @else {
                      Verify & Sign In
                    }
                  </button>

                  <!-- Resend / Back Options -->
                  <div class="otp-actions">
                    <button type="button" class="text-btn" (click)="resendOtp()" [disabled]="loading()">
                      <i class="bi bi-arrow-repeat"></i> Resend Code
                    </button>
                    <button type="button" class="text-btn" (click)="backToOtpRequest()">
                      <i class="bi bi-arrow-left"></i> Change Email
                    </button>
                  </div>
                </form>
              }
            }

            <!-- Footer Link -->
            <p class="signup-text">
              New to the platform? <a [routerLink]="['/auth/register']" [queryParams]="{ returnUrl: route.snapshot.queryParams['returnUrl'] }" class="signup-link">Create an account</a>
            </p>

            <!-- Demo Credentials -->
            <div class="demo-box" style="display:none;">
              <i class="bi bi-info-circle me-2"></i>
              <span><strong>Demo:</strong> admin&#64;clothingbrand.com / admin123</span>
            </div>
          </div>

          <!-- Security Badge -->
          <div class="security-badge">
            <i class="bi bi-shield-lock me-1"></i>
            SECURE 256-BIT ENCRYPTION ACTIVE
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      font-family: 'Manrope', sans-serif;
    }

    .login-wrapper {
      min-height: 100vh;
      background-color: #152012;
    }

    .split-container {
      display: flex;
      min-height: 100vh;
    }

    /* Left Panel */
    .left-panel {
      position: relative;
      display: none;
      flex-direction: column;
      justify-content: space-between;
      width: 50%;
      padding: 3rem;
      background-color: #18181b;
      overflow: hidden;
    }

    @media (min-width: 992px) {
      .left-panel {
        display: flex;
      }
    }

    .panel-overlay {
      position: absolute;
      inset: 0;
      z-index: 0;
      background-image: url('https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200');
      background-size: cover;
      background-position: center;
      filter: grayscale(100%) brightness(0.5) contrast(1.25);
    }

    .panel-gradient {
      position: absolute;
      inset: 0;
      z-index: 1;
      background: linear-gradient(to top right, rgba(21, 32, 18, 0.95), rgba(21, 32, 18, 0.4), rgba(83, 210, 45, 0.1));
    }

    .brand-top {
      position: relative;
      z-index: 2;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      text-decoration: none;
      cursor: pointer;
      transition: opacity 0.2s ease;
    }

    .brand-top:hover {
      opacity: 0.8;
    }

    .brand-icon {
      width: 40px;
      height: 40px;
      display: flex;
      align-items: center;
      justify-content: center;
      background-color: #53d22d;
      color: #152012;
      border-radius: 50%;
      font-size: 1.1rem;
    }

    .brand-title {
      font-size: 1.25rem;
      font-weight: 800;
      letter-spacing: 0.05em;
      color: white;
      margin: 0;
    }

    .brand-content {
      position: relative;
      z-index: 2;
      margin-bottom: 3rem;
    }

    .hero-title {
      max-width: 28rem;
      font-size: 3rem;
      font-weight: 900;
      line-height: 1.1;
      color: white;
      margin: 0;
    }

    .text-accent {
      color: #53d22d;
      text-decoration: underline;
      text-decoration-thickness: 2px;
      text-underline-offset: 8px;
    }

    .hero-subtitle {
      margin-top: 1.5rem;
      max-width: 24rem;
      font-size: 1.125rem;
      font-weight: 500;
      color: #cbd5e1;
    }

    .brand-footer {
      position: relative;
      z-index: 2;
      font-size: 0.875rem;
      font-weight: 500;
      color: #94a3b8;
    }

    /* Right Panel */
    .right-panel {
      display: flex;
      flex-direction: column;
      justify-content: center;
      width: 100%;
      background-color: #152012;
      padding: 2rem;
    }

    @media (min-width: 992px) {
      .right-panel {
        width: 50%;
        padding: 3rem 6rem;
      }
    }

    .mobile-brand {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin-bottom: 3rem;
      text-decoration: none;
      cursor: pointer;
      transition: opacity 0.2s ease;
    }

    .mobile-brand:hover {
      opacity: 0.8;
    }

    @media (min-width: 992px) {
      .mobile-brand {
        display: none;
      }
    }

    .brand-icon-sm {
      width: 32px;
      height: 32px;
      display: flex;
      align-items: center;
      justify-content: center;
      background-color: #53d22d;
      color: #152012;
      border-radius: 50%;
      font-size: 0.875rem;
    }

    .brand-title-sm {
      font-size: 1.125rem;
      font-weight: 700;
      color: white;
      margin: 0;
    }

    .login-content {
      width: 100%;
      max-width: 420px;
      margin: 0 auto;
    }

    .login-header {
      margin-bottom: 2.5rem;
    }

    .welcome-title {
      font-size: 1.875rem;
      font-weight: 900;
      letter-spacing: -0.025em;
      color: white;
      margin: 0 0 0.75rem 0;
    }

    .welcome-subtitle {
      font-size: 1rem;
      font-weight: 500;
      color: #94a3b8;
      margin: 0;
    }

    /* Form */
    .login-form {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .form-label-custom {
      margin-left: 0.25rem;
      font-size: 0.875rem;
      font-weight: 700;
      color: #cbd5e1;
    }

    .input-wrapper {
      position: relative;
      display: flex;
      align-items: center;
    }

    .input-icon {
      position: absolute;
      left: 1rem;
      color: #94a3b8;
      font-size: 1rem;
    }

    .form-input {
      width: 100%;
      padding: 0.875rem 1rem 0.875rem 3rem;
      font-size: 0.875rem;
      font-weight: 500;
      color: white;
      background-color: #18181b;
      border: 1px solid #27272a;
      border-radius: 9999px;
      transition: all 0.2s;
    }

    .form-input::placeholder {
      color: #71717a;
    }

    .form-input:focus {
      outline: none;
      border-color: #53d22d;
      box-shadow: 0 0 0 4px rgba(83, 210, 45, 0.1);
    }

    .form-input.is-invalid {
      border-color: #ef4444;
    }

    .toggle-password {
      position: absolute;
      right: 1rem;
      padding: 0;
      background: none;
      border: none;
      color: #94a3b8;
      cursor: pointer;
      font-size: 1.125rem;
    }

    .toggle-password:hover {
      color: #cbd5e1;
    }

    .forgot-link {
      font-size: 0.75rem;
      font-weight: 700;
      color: #53d22d;
      text-decoration: none;
    }

    .forgot-link:hover {
      text-decoration: underline;
      text-underline-offset: 4px;
    }

    .error-text {
      margin-left: 0.25rem;
      font-size: 0.75rem;
      color: #ef4444;
    }

    /* Checkbox */
    .form-check-custom {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.25rem 0.25rem;
    }

    .check-input {
      width: 1rem;
      height: 1rem;
      border: 1px solid #52525b;
      border-radius: 4px;
      background-color: #18181b;
      cursor: pointer;
      accent-color: #53d22d;
    }

    .check-label {
      font-size: 0.875rem;
      font-weight: 500;
      color: #94a3b8;
      cursor: pointer;
    }

    /* Submit Button */
    .submit-btn {
      width: 100%;
      padding: 1rem;
      font-size: 0.875rem;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: #152012;
      background-color: #53d22d;
      border: none;
      border-radius: 9999px;
      cursor: pointer;
      transition: all 0.2s;
    }

    .submit-btn:hover:not(:disabled) {
      filter: brightness(1.1);
    }

    .submit-btn:active:not(:disabled) {
      transform: scale(0.98);
    }

    .submit-btn:disabled {
      opacity: 0.65;
      cursor: not-allowed;
    }

    /* Footer */
    .signup-text {
      margin-top: 2.5rem;
      text-align: center;
      font-size: 0.875rem;
      font-weight: 500;
      color: #94a3b8;
    }

    .signup-link {
      font-weight: 700;
      color: #53d22d;
      text-decoration: none;
    }

    .signup-link:hover {
      text-decoration: underline;
      text-underline-offset: 4px;
    }

    /* Demo Box */
    .demo-box {
      display: flex;
      align-items: center;
      justify-content: center;
      margin-top: 1.5rem;
      padding: 0.75rem 1rem;
      font-size: 0.75rem;
      color: #94a3b8;
      background-color: rgba(39, 39, 42, 0.5);
      border-radius: 9999px;
    }

    /* Security Badge */
    .security-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin: 2.5rem auto 0;
      padding: 0.5rem 1rem;
      font-size: 0.6875rem;
      font-weight: 700;
      color: #71717a;
      background-color: rgba(39, 39, 42, 0.5);
      border-radius: 9999px;
    }

    /* Alert Override */
    .alert-danger {
      background-color: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.3);
      border-radius: 0.75rem;
      color: #fca5a5;
    }

    .btn-close-sm {
      padding: 0.25rem;
      filter: invert(1);
      opacity: 0.5;
    }

    /* Login Mode Toggle */
    .login-mode-toggle {
      display: flex;
      gap: 0.5rem;
      margin-bottom: 1.5rem;
      padding: 0.25rem;
      background-color: #18181b;
      border-radius: 9999px;
    }

    .mode-btn {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      padding: 0.75rem 1rem;
      font-size: 0.875rem;
      font-weight: 600;
      color: #94a3b8;
      background: transparent;
      border: none;
      border-radius: 9999px;
      cursor: pointer;
      transition: all 0.2s;
    }

    .mode-btn:hover {
      color: #cbd5e1;
    }

    .mode-btn.active {
      color: #152012;
      background-color: #53d22d;
    }

    /* OTP Info Box */
    .otp-info {
      display: flex;
      align-items: flex-start;
      gap: 0.75rem;
      padding: 1rem;
      margin-bottom: 1.5rem;
      background-color: rgba(83, 210, 45, 0.1);
      border: 1px solid rgba(83, 210, 45, 0.3);
      border-radius: 0.75rem;
    }

    .otp-info i {
      font-size: 1.25rem;
      color: #53d22d;
      margin-top: 0.125rem;
    }

    .otp-info p {
      margin: 0;
      font-size: 0.875rem;
      color: #cbd5e1;
      line-height: 1.5;
    }

    .otp-info strong {
      color: #53d22d;
    }

    /* OTP Input */
    .otp-input {
      text-align: center;
      font-size: 1.5rem;
      letter-spacing: 0.5rem;
      font-weight: 700;
    }

    /* OTP Actions */
    .otp-actions {
      display: flex;
      justify-content: center;
      gap: 1.5rem;
      margin-top: 1.5rem;
    }

    .text-btn {
      display: flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0;
      font-size: 0.875rem;
      font-weight: 600;
      color: #53d22d;
      background: none;
      border: none;
      cursor: pointer;
      transition: all 0.2s;
    }

    .text-btn:hover:not(:disabled) {
      text-decoration: underline;
      text-underline-offset: 4px;
    }

    .text-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    /* Success Alert */
    .alert-success {
      background-color: rgba(83, 210, 45, 0.1);
      border: 1px solid rgba(83, 210, 45, 0.3);
      border-radius: 0.75rem;
      color: #86efac;
    }
  `]
})
export class LoginComponent implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);
  route = inject(ActivatedRoute); // Public for template access

  loginForm: FormGroup;
  otpRequestForm: FormGroup;
  otpVerifyForm: FormGroup;
  loading = signal(false);
  hidePassword = signal(true);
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
    if (this.otpRequestForm.invalid) return;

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
    if (this.otpVerifyForm.invalid) return;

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

  private navigateAfterLogin(user: any): void {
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
}
