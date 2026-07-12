import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-register',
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
              Join us and grow your <span class="text-accent">business</span>.
            </h1>
            <p class="hero-subtitle">
              Start managing your clothing brand with our powerful admin dashboard.
            </p>
          </div>

          <!-- Footer -->
          <div class="brand-footer">
            © 2024 Arn-Me. All rights reserved.
          </div>
        </div>

        <!-- Right Panel: Register Form -->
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
              <h2 class="welcome-title">Create Account</h2>
              <p class="welcome-subtitle">Enter your details to get started.</p>
            </div>

            <!-- Success Alert -->
            @if (successMessage()) {
              <div class="alert alert-success d-flex align-items-center mb-4" role="alert">
                <i class="bi bi-check-circle me-2"></i>
                <div class="flex-grow-1">{{ successMessage() }}</div>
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

            <!-- Register Form -->
            <form [formGroup]="registerForm" (ngSubmit)="onSubmit()" class="login-form">
              <!-- Name Fields -->
              <div class="form-row">
                <div class="form-group">
                  <label class="form-label-custom" for="firstName">First Name</label>
                  <div class="input-wrapper">
                    <i class="bi bi-person input-icon"></i>
                    <input type="text"
                           id="firstName"
                           class="form-input"
                           formControlName="firstName"
                           placeholder="John"
                           [class.is-invalid]="registerForm.get('firstName')?.invalid && registerForm.get('firstName')?.touched">
                  </div>
                  @if (registerForm.get('firstName')?.hasError('required') && registerForm.get('firstName')?.touched) {
                    <div class="error-text">First name is required</div>
                  }
                </div>

                <div class="form-group">
                  <label class="form-label-custom" for="lastName">Last Name</label>
                  <div class="input-wrapper">
                    <i class="bi bi-person input-icon"></i>
                    <input type="text"
                           id="lastName"
                           class="form-input"
                           formControlName="lastName"
                           placeholder="Doe"
                           [class.is-invalid]="registerForm.get('lastName')?.invalid && registerForm.get('lastName')?.touched">
                  </div>
                  @if (registerForm.get('lastName')?.hasError('required') && registerForm.get('lastName')?.touched) {
                    <div class="error-text">Last name is required</div>
                  }
                </div>
              </div>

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
                         [class.is-invalid]="registerForm.get('email')?.invalid && registerForm.get('email')?.touched">
                </div>
                @if (registerForm.get('email')?.hasError('required') && registerForm.get('email')?.touched) {
                  <div class="error-text">Email is required</div>
                }
                @if (registerForm.get('email')?.hasError('email') && registerForm.get('email')?.touched) {
                  <div class="error-text">Please enter a valid email</div>
                }
              </div>

              <!-- Phone Field -->
              <div class="form-group">
                <label class="form-label-custom" for="phoneNumber">Phone Number (Optional)</label>
                <div class="input-wrapper">
                  <i class="bi bi-telephone input-icon"></i>
                  <input type="tel"
                         id="phoneNumber"
                         class="form-input"
                         formControlName="phoneNumber"
                         placeholder="+1 (555) 000-0000">
                </div>
              </div>

              <!-- Password Field -->
              <div class="form-group">
                <label class="form-label-custom" for="password">Password</label>
                <div class="input-wrapper">
                  <i class="bi bi-lock input-icon"></i>
                  <input [type]="hidePassword() ? 'password' : 'text'"
                         id="password"
                         class="form-input"
                         formControlName="password"
                         placeholder="••••••••"
                         [class.is-invalid]="registerForm.get('password')?.invalid && registerForm.get('password')?.touched">
                  <button type="button" class="toggle-password" (click)="hidePassword.set(!hidePassword())">
                    <i class="bi" [class.bi-eye]="hidePassword()" [class.bi-eye-slash]="!hidePassword()"></i>
                  </button>
                </div>
                @if (registerForm.get('password')?.hasError('required') && registerForm.get('password')?.touched) {
                  <div class="error-text">Password is required</div>
                }
                @if (registerForm.get('password')?.hasError('minlength') && registerForm.get('password')?.touched) {
                  <div class="error-text">Password must be at least 6 characters</div>
                }
              </div>

              <!-- Confirm Password Field -->
              <div class="form-group">
                <label class="form-label-custom" for="confirmPassword">Confirm Password</label>
                <div class="input-wrapper">
                  <i class="bi bi-lock input-icon"></i>
                  <input [type]="hideConfirmPassword() ? 'password' : 'text'"
                         id="confirmPassword"
                         class="form-input"
                         formControlName="confirmPassword"
                         placeholder="••••••••"
                         [class.is-invalid]="registerForm.get('confirmPassword')?.invalid && registerForm.get('confirmPassword')?.touched">
                  <button type="button" class="toggle-password" (click)="hideConfirmPassword.set(!hideConfirmPassword())">
                    <i class="bi" [class.bi-eye]="hideConfirmPassword()" [class.bi-eye-slash]="!hideConfirmPassword()"></i>
                  </button>
                </div>
                @if (registerForm.get('confirmPassword')?.hasError('required') && registerForm.get('confirmPassword')?.touched) {
                  <div class="error-text">Please confirm your password</div>
                }
                @if (registerForm.hasError('passwordMismatch') && registerForm.get('confirmPassword')?.touched) {
                  <div class="error-text">Passwords do not match</div>
                }
              </div>

              <!-- Submit Button -->
              <button type="submit"
                      class="submit-btn"
                      [disabled]="loading() || registerForm.invalid">
                @if (loading()) {
                  <span class="spinner-border spinner-border-sm me-2" role="status"></span>
                  Creating Account...
                } @else {
                  Create Account
                }
              </button>
            </form>

            <!-- Footer Link -->
            <p class="signup-text">
              Already have an account? <a [routerLink]="['/auth/login']" [queryParams]="{ returnUrl: route.snapshot.queryParams['returnUrl'] }" class="signup-link">Sign in</a>
            </p>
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
      max-width: 480px;
      margin: 0 auto;
    }

    .login-header {
      margin-bottom: 2rem;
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

    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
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

    .error-text {
      margin-left: 0.25rem;
      font-size: 0.75rem;
      color: #ef4444;
    }

    /* Submit Button */
    .submit-btn {
      width: 100%;
      padding: 1rem;
      margin-top: 0.5rem;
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
      margin-top: 2rem;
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

    /* Security Badge */
    .security-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin: 2rem auto 0;
      padding: 0.5rem 1rem;
      font-size: 0.6875rem;
      font-weight: 700;
      color: #71717a;
      background-color: rgba(39, 39, 42, 0.5);
      border-radius: 9999px;
    }

    /* Alert Overrides */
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
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);
  route = inject(ActivatedRoute); // Public for template access

  registerForm: FormGroup;
  loading = signal(false);
  hidePassword = signal(true);
  hideConfirmPassword = signal(true);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);

  constructor() {
    this.registerForm = this.fb.group({
      firstName: ['', [Validators.required]],
      lastName: ['', [Validators.required]],
      email: ['', [Validators.required, Validators.email]],
      phoneNumber: [''],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]]
    }, { validators: this.passwordMatchValidator });
  }

  passwordMatchValidator(form: FormGroup) {
    const password = form.get('password');
    const confirmPassword = form.get('confirmPassword');

    if (password && confirmPassword && password.value !== confirmPassword.value) {
      return { passwordMismatch: true };
    }
    return null;
  }

  onSubmit(): void {
    if (this.registerForm.invalid) {
      Object.keys(this.registerForm.controls).forEach(key => {
        this.registerForm.get(key)?.markAsTouched();
      });
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const { firstName, lastName, email, phoneNumber, password } = this.registerForm.value;

    this.authService.register({
      firstName,
      lastName,
      email,
      phoneNumber: phoneNumber || undefined,
      password,
      role: 'Customer'
    }).subscribe({
      next: () => {
        this.loading.set(false);
        this.successMessage.set('Account created successfully! Redirecting...');
        const returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/shop';
        setTimeout(() => {
          this.router.navigateByUrl(returnUrl);
        }, 1500);
      },
      error: (error) => {
        this.loading.set(false);
        this.errorMessage.set(error.message || 'Registration failed. Please try again.');
      }
    });
  }
}
