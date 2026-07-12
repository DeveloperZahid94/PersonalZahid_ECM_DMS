import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-forgot-password',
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

          <a [routerLink]="['/shop']" class="brand-top">
            <div class="brand-icon">
              <i class="bi bi-bag-heart-fill"></i>
            </div>
            <h2 class="brand-title">ARN-ME</h2>
          </a>

          <div class="brand-content">
            <h1 class="hero-title">
              Forgot your <span class="text-accent">password</span>?
            </h1>
            <p class="hero-subtitle">
              No worries! Enter your email and we'll send you a reset code.
            </p>
          </div>

          <div class="brand-footer">
            &copy; 2024 Arn-Me. All rights reserved.
          </div>
        </div>

        <!-- Right Panel: Forgot Password Form -->
        <div class="right-panel">
          <a [routerLink]="['/shop']" class="mobile-brand">
            <div class="brand-icon-sm">
              <i class="bi bi-bag-heart-fill"></i>
            </div>
            <h2 class="brand-title-sm">Arn-Me</h2>
          </a>

          <div class="login-content">
            <div class="login-header">
              <h2 class="welcome-title">Reset Password</h2>
              <p class="welcome-subtitle">Enter your email to receive a password reset code.</p>
            </div>

            @if (successMessage()) {
              <div class="alert alert-success d-flex align-items-center mb-4" role="alert">
                <i class="bi bi-check-circle me-2"></i>
                <div class="flex-grow-1">{{ successMessage() }}</div>
              </div>

              @if (resetToken()) {
                <div class="demo-box mb-4">
                  <i class="bi bi-info-circle me-2"></i>
                  <span><strong>Dev Mode - Reset Code:</strong> {{ resetToken() }}</span>
                </div>
              }

              <div class="login-form">
                <a [routerLink]="['/auth/reset-password']"
                   [queryParams]="{ email: forgotForm.get('email')?.value, token: resetToken() }"
                   class="submit-btn text-center text-decoration-none d-block">
                  Continue to Reset Password
                </a>
              </div>
            } @else {
              @if (errorMessage()) {
                <div class="alert alert-danger d-flex align-items-center mb-4" role="alert">
                  <i class="bi bi-exclamation-circle me-2"></i>
                  <div class="flex-grow-1">{{ errorMessage() }}</div>
                  <button type="button" class="btn-close btn-close-sm" (click)="errorMessage.set(null)"></button>
                </div>
              }

              <form [formGroup]="forgotForm" (ngSubmit)="onSubmit()" class="login-form">
                <div class="form-group">
                  <label class="form-label-custom" for="email">Email Address</label>
                  <div class="input-wrapper">
                    <i class="bi bi-envelope input-icon"></i>
                    <input type="email"
                           id="email"
                           class="form-input"
                           formControlName="email"
                           placeholder="name@company.com"
                           [class.is-invalid]="forgotForm.get('email')?.invalid && forgotForm.get('email')?.touched">
                  </div>
                  @if (forgotForm.get('email')?.hasError('required') && forgotForm.get('email')?.touched) {
                    <div class="error-text">Email is required</div>
                  }
                  @if (forgotForm.get('email')?.hasError('email') && forgotForm.get('email')?.touched) {
                    <div class="error-text">Please enter a valid email</div>
                  }
                </div>

                <button type="submit"
                        class="submit-btn"
                        [disabled]="loading() || forgotForm.invalid">
                  @if (loading()) {
                    <span class="spinner-border spinner-border-sm me-2" role="status"></span>
                    Sending...
                  } @else {
                    Send Reset Code
                  }
                </button>
              </form>
            }

            <p class="signup-text">
              Remember your password? <a [routerLink]="['/auth/login']" class="signup-link">Back to Login</a>
            </p>
          </div>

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

    .error-text {
      margin-left: 0.25rem;
      font-size: 0.75rem;
      color: #ef4444;
    }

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

    .demo-box {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0.75rem 1rem;
      font-size: 0.75rem;
      color: #94a3b8;
      background-color: rgba(39, 39, 42, 0.5);
      border-radius: 9999px;
    }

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

    .alert-danger {
      background-color: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.3);
      border-radius: 0.75rem;
      color: #fca5a5;
    }

    .alert-success {
      background-color: rgba(83, 210, 45, 0.1);
      border: 1px solid rgba(83, 210, 45, 0.3);
      border-radius: 0.75rem;
      color: #a3e635;
    }

    .btn-close-sm {
      padding: 0.25rem;
      filter: invert(1);
      opacity: 0.5;
    }
  `]
})
export class ForgotPasswordComponent {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);

  forgotForm: FormGroup;
  loading = signal(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);
  resetToken = signal<string | null>(null);

  constructor() {
    this.forgotForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]]
    });
  }

  onSubmit(): void {
    if (this.forgotForm.invalid) {
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const { email } = this.forgotForm.value;

    this.authService.forgotPassword(email).subscribe({
      next: (response) => {
        this.loading.set(false);
        if (response.success) {
          this.successMessage.set(response.message);
          if (response.resetToken) {
            this.resetToken.set(response.resetToken);
          }
        } else {
          this.errorMessage.set(response.message || 'Failed to send reset code.');
        }
      },
      error: (error) => {
        this.loading.set(false);
        this.errorMessage.set(error.message || 'Failed to send reset code. Please try again.');
      }
    });
  }
}
