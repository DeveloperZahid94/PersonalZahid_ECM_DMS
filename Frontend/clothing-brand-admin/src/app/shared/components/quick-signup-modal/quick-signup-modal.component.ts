import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-quick-signup-modal',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule
  ],
  template: `
    <div class="quick-signup-modal">
      <!-- Header -->
      <div class="modal-header">
        <div class="header-content">
          <div class="brand-icon">
            <i class="bi bi-bag-heart-fill"></i>
          </div>
          <div>
            <h2 class="modal-title">Quick Signup</h2>
            <p class="modal-subtitle">Create an account to add items to your cart</p>
          </div>
        </div>
        <button class="close-btn" (click)="onCancel()">
          <i class="bi bi-x-lg"></i>
        </button>
      </div>

      <!-- Error Message -->
      @if (errorMessage()) {
        <div class="error-alert">
          <i class="bi bi-exclamation-circle me-2"></i>
          {{ errorMessage() }}
        </div>
      }

      <!-- Form -->
      <form [formGroup]="signupForm" (ngSubmit)="onSubmit()" class="signup-form">
        <!-- Name Row -->
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="firstName">First Name</label>
            <div class="input-wrapper">
              <i class="bi bi-person input-icon"></i>
              <input type="text"
                     id="firstName"
                     class="form-input"
                     formControlName="firstName"
                     placeholder="John"
                     [class.is-invalid]="signupForm.get('firstName')?.invalid && signupForm.get('firstName')?.touched">
            </div>
            @if (signupForm.get('firstName')?.hasError('required') && signupForm.get('firstName')?.touched) {
              <span class="error-text">Required</span>
            }
          </div>

          <div class="form-group">
            <label class="form-label" for="lastName">Last Name</label>
            <div class="input-wrapper">
              <i class="bi bi-person input-icon"></i>
              <input type="text"
                     id="lastName"
                     class="form-input"
                     formControlName="lastName"
                     placeholder="Doe"
                     [class.is-invalid]="signupForm.get('lastName')?.invalid && signupForm.get('lastName')?.touched">
            </div>
            @if (signupForm.get('lastName')?.hasError('required') && signupForm.get('lastName')?.touched) {
              <span class="error-text">Required</span>
            }
          </div>
        </div>

        <!-- Email -->
        <div class="form-group">
          <label class="form-label" for="email">Email Address</label>
          <div class="input-wrapper">
            <i class="bi bi-envelope input-icon"></i>
            <input type="email"
                   id="email"
                   class="form-input"
                   formControlName="email"
                   placeholder="john@example.com"
                   [class.is-invalid]="signupForm.get('email')?.invalid && signupForm.get('email')?.touched">
          </div>
          @if (signupForm.get('email')?.hasError('required') && signupForm.get('email')?.touched) {
            <span class="error-text">Email is required</span>
          }
          @if (signupForm.get('email')?.hasError('email') && signupForm.get('email')?.touched) {
            <span class="error-text">Please enter a valid email</span>
          }
        </div>

        <!-- Password -->
        <div class="form-group">
          <label class="form-label" for="password">Password</label>
          <div class="input-wrapper">
            <i class="bi bi-lock input-icon"></i>
            <input [type]="hidePassword() ? 'password' : 'text'"
                   id="password"
                   class="form-input"
                   formControlName="password"
                   placeholder="Min 6 characters"
                   [class.is-invalid]="signupForm.get('password')?.invalid && signupForm.get('password')?.touched">
            <button type="button" class="toggle-password" (click)="hidePassword.set(!hidePassword())">
              <i class="bi" [class.bi-eye]="hidePassword()" [class.bi-eye-slash]="!hidePassword()"></i>
            </button>
          </div>
          @if (signupForm.get('password')?.hasError('required') && signupForm.get('password')?.touched) {
            <span class="error-text">Password is required</span>
          }
          @if (signupForm.get('password')?.hasError('minlength') && signupForm.get('password')?.touched) {
            <span class="error-text">Minimum 6 characters</span>
          }
        </div>

        <!-- Actions -->
        <div class="form-actions">
          <button type="submit"
                  class="submit-btn"
                  [disabled]="loading() || signupForm.invalid">
            @if (loading()) {
              <span class="spinner"></span>
              <span>Creating Account...</span>
            } @else {
              <i class="bi bi-person-plus me-2"></i>
              <span>Create Account & Continue</span>
            }
          </button>
        </div>

        <!-- Divider -->
        <div class="divider">
          <span>or</span>
        </div>

        <!-- Login Link -->
        <button type="button" class="login-link-btn" (click)="goToLogin()">
          <i class="bi bi-box-arrow-in-right me-2"></i>
          Already have an account? <strong>Sign In</strong>
        </button>
      </form>

      <!-- Footer -->
      <div class="modal-footer">
        <i class="bi bi-shield-lock me-1"></i>
        <span>Secure & encrypted signup</span>
      </div>
    </div>
  `,
  styles: [`
    .quick-signup-modal {
      width: 100%;
      max-width: 420px;
      background: white;
      border-radius: 1.5rem;
      overflow: hidden;
      animation: modalSlideIn 0.3s ease-out;
    }

    @keyframes modalSlideIn {
      from {
        opacity: 0;
        transform: translateY(-20px) scale(0.95);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    /* Header */
    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      padding: 1.5rem 1.5rem 1rem;
      background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
      border-bottom: 1px solid #e2e8f0;
    }

    .header-content {
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .brand-icon {
      width: 48px;
      height: 48px;
      background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-size: 1.5rem;
      box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
    }

    .modal-title {
      font-size: 1.25rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0;
      letter-spacing: -0.02em;
    }

    .modal-subtitle {
      font-size: 0.875rem;
      color: #64748b;
      margin: 0.25rem 0 0;
    }

    .close-btn {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      border: none;
      background: white;
      color: #64748b;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
    }

    .close-btn:hover {
      background: #fee2e2;
      color: #ef4444;
      transform: rotate(90deg);
    }

    /* Error Alert */
    .error-alert {
      margin: 1rem 1.5rem 0;
      padding: 0.75rem 1rem;
      background: #fef2f2;
      border: 1px solid #fecaca;
      border-radius: 0.75rem;
      color: #dc2626;
      font-size: 0.875rem;
      display: flex;
      align-items: center;
    }

    /* Form */
    .signup-form {
      padding: 1.5rem;
    }

    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }

    .form-group {
      margin-bottom: 1rem;
    }

    .form-label {
      display: block;
      font-size: 0.8125rem;
      font-weight: 600;
      color: #374151;
      margin-bottom: 0.5rem;
    }

    .input-wrapper {
      position: relative;
      display: flex;
      align-items: center;
    }

    .input-icon {
      position: absolute;
      left: 1rem;
      color: #9ca3af;
      font-size: 1rem;
      pointer-events: none;
    }

    .form-input {
      width: 100%;
      padding: 0.75rem 1rem 0.75rem 2.75rem;
      font-size: 0.9375rem;
      color: #1f2937;
      background: #f9fafb;
      border: 1.5px solid #e5e7eb;
      border-radius: 0.75rem;
      transition: all 0.2s;
    }

    .form-input::placeholder {
      color: #9ca3af;
    }

    .form-input:focus {
      outline: none;
      background: white;
      border-color: #3b82f6;
      box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
    }

    .form-input.is-invalid {
      border-color: #ef4444;
      background: #fef2f2;
    }

    .toggle-password {
      position: absolute;
      right: 1rem;
      padding: 0;
      background: none;
      border: none;
      color: #9ca3af;
      cursor: pointer;
      font-size: 1.125rem;
      transition: color 0.2s;
    }

    .toggle-password:hover {
      color: #3b82f6;
    }

    .error-text {
      display: block;
      font-size: 0.75rem;
      color: #ef4444;
      margin-top: 0.375rem;
      padding-left: 0.25rem;
    }

    /* Actions */
    .form-actions {
      margin-top: 1.5rem;
    }

    .submit-btn {
      width: 100%;
      padding: 0.875rem 1.5rem;
      font-size: 0.9375rem;
      font-weight: 700;
      color: white;
      background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
      border: none;
      border-radius: 0.75rem;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      box-shadow: 0 4px 14px rgba(59, 130, 246, 0.35);
    }

    .submit-btn:hover:not(:disabled) {
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(59, 130, 246, 0.45);
    }

    .submit-btn:active:not(:disabled) {
      transform: translateY(0);
    }

    .submit-btn:disabled {
      opacity: 0.7;
      cursor: not-allowed;
      transform: none;
    }

    .spinner {
      width: 18px;
      height: 18px;
      border: 2px solid rgba(255, 255, 255, 0.3);
      border-top-color: white;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    /* Divider */
    .divider {
      display: flex;
      align-items: center;
      margin: 1.5rem 0;
    }

    .divider::before,
    .divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: #e5e7eb;
    }

    .divider span {
      padding: 0 1rem;
      font-size: 0.8125rem;
      color: #9ca3af;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    /* Login Link */
    .login-link-btn {
      width: 100%;
      padding: 0.75rem 1rem;
      font-size: 0.875rem;
      color: #475569;
      background: #f1f5f9;
      border: 1px solid #e2e8f0;
      border-radius: 0.75rem;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
    }

    .login-link-btn:hover {
      background: #e2e8f0;
      color: #1e40af;
    }

    .login-link-btn strong {
      color: #3b82f6;
      margin-left: 0.25rem;
    }

    /* Footer */
    .modal-footer {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1rem 1.5rem;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      font-size: 0.75rem;
      color: #64748b;
    }

    /* Responsive */
    @media (max-width: 480px) {
      .quick-signup-modal {
        border-radius: 1rem 1rem 0 0;
        max-width: 100%;
      }

      .form-row {
        grid-template-columns: 1fr;
      }

      .modal-header {
        padding: 1.25rem;
      }

      .signup-form {
        padding: 1.25rem;
      }
    }
  `]
})
export class QuickSignupModalComponent {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private dialogRef = inject(MatDialogRef<QuickSignupModalComponent>);

  signupForm: FormGroup;
  loading = signal(false);
  hidePassword = signal(true);
  errorMessage = signal<string | null>(null);

  constructor() {
    this.signupForm = this.fb.group({
      firstName: ['', [Validators.required]],
      lastName: ['', [Validators.required]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]]
    });
  }

  onSubmit(): void {
    if (this.signupForm.invalid) {
      Object.keys(this.signupForm.controls).forEach(key => {
        this.signupForm.get(key)?.markAsTouched();
      });
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    const { email, firstName, lastName, password } = this.signupForm.value;

    this.authService.quickRegisterCustomer(email, firstName, lastName, password).subscribe({
      next: (user) => {
        this.loading.set(false);
        this.dialogRef.close({ success: true, user });
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err.message || 'Registration failed. Please try again.');
      }
    });
  }

  onCancel(): void {
    this.dialogRef.close({ success: false });
  }

  goToLogin(): void {
    this.dialogRef.close({ success: false, redirectToLogin: true });
  }
}
