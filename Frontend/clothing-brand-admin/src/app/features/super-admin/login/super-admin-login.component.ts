import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { SuperAdminService } from '../../../core/services/super-admin.service';

@Component({
  selector: 'app-super-admin-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  template: `
    <div class="login-container">
      <div class="login-card">
        <div class="login-header">
          <div class="shield-icon">
            <i class="bi bi-shield-lock-fill"></i>
          </div>
          <h1>SuperAdmin Access</h1>
          <p>Enter the SuperAdmin password to access brand configuration</p>
        </div>

        @if (errorMessage()) {
          <div class="alert alert-danger">
            <i class="bi bi-exclamation-circle me-2"></i>
            {{ errorMessage() }}
          </div>
        }

        <form [formGroup]="loginForm" (ngSubmit)="onSubmit()">
          <div class="form-group">
            <label for="password">SuperAdmin Password</label>
            <div class="password-input">
              <input
                [type]="hidePassword() ? 'password' : 'text'"
                id="password"
                formControlName="password"
                placeholder="Enter password"
                [class.is-invalid]="loginForm.get('password')?.invalid && loginForm.get('password')?.touched">
              <button type="button" class="toggle-btn" (click)="hidePassword.set(!hidePassword())">
                <i class="bi" [class.bi-eye]="hidePassword()" [class.bi-eye-slash]="!hidePassword()"></i>
              </button>
            </div>
            @if (loginForm.get('password')?.hasError('required') && loginForm.get('password')?.touched) {
              <span class="error-text">Password is required</span>
            }
          </div>

          <button type="submit" class="submit-btn" [disabled]="loading() || loginForm.invalid">
            @if (loading()) {
              <span class="spinner"></span>
              Authenticating...
            } @else {
              <i class="bi bi-box-arrow-in-right me-2"></i>
              Access SuperAdmin Panel
            }
          </button>
        </form>

        <a routerLink="/auth/login" class="back-link">
          <i class="bi bi-arrow-left me-1"></i>
          Back to Admin Login
        </a>
      </div>
    </div>
  `,
  styles: [`
    .login-container {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: radial-gradient(60% 60% at 50% 30%, var(--adm-side-lit), transparent), var(--adm-night);
      padding: 2rem;
    }

    .login-card {
      width: 100%;
      max-width: 420px;
      padding: 3rem;
      background: linear-gradient(170deg, color-mix(in oklab, var(--adm-night-2) 88%, #fff), var(--adm-night-2));
      border-radius: 26px;
      border: 1px solid rgb(255 255 255 / 0.1);
      box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.12), 0 7px 0 -1px #0f0409, 0 50px 60px -40px #000;
      animation: adm-rise 0.7s var(--adm-ease) backwards;
    }

    .login-header {
      text-align: center;
      margin-bottom: 2rem;
    }

    .shield-icon {
      width: 64px;
      height: 64px;
      margin: 0 auto 1rem;
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      border-radius: 20px;
      box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.45), 0 5px 0 var(--adm-accent-edge), 0 18px 20px -10px #000;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.75rem;
      color: white;
    }

    .login-header h1 {
      color: white;
      font-size: 1.5rem;
      font-weight: 700;
      margin: 0 0 0.5rem;
    }

    .login-header p {
      color: var(--adm-night-muted);
      font-size: 0.875rem;
      margin: 0;
    }

    .form-group {
      margin-bottom: 1.5rem;
    }

    .form-group label {
      display: block;
      color: #e2e8f0;
      font-size: 0.875rem;
      font-weight: 500;
      margin-bottom: 0.5rem;
    }

    .password-input {
      position: relative;
    }

    .password-input input {
      width: 100%;
      padding: 0.875rem 3rem 0.875rem 1rem;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 8px;
      color: white;
      font-size: 0.875rem;
    }

    .password-input input:focus {
      outline: none;
      border-color: var(--adm-accent);
    }

    .password-input input.is-invalid {
      border-color: #ef4444;
    }

    .toggle-btn {
      position: absolute;
      right: 1rem;
      top: 50%;
      transform: translateY(-50%);
      background: none;
      border: none;
      color: var(--adm-night-muted);
      cursor: pointer;
    }

    .error-text {
      color: #ef4444;
      font-size: 0.75rem;
      margin-top: 0.25rem;
      display: block;
    }

    .submit-btn {
      width: 100%;
      padding: 0.875rem;
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      border: none;
      border-radius: 8px;
      color: white;
      font-weight: 600;
      cursor: pointer;
      box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.3), 0 4px 0 var(--adm-accent-edge);
      transition: opacity 0.2s, transform 0.12s, box-shadow 0.12s;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .submit-btn:hover:not(:disabled) {
      opacity: 0.9;
    }

    .submit-btn:active:not(:disabled) {
      transform: translateY(4px);
      box-shadow: none;
    }

    .submit-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .spinner {
      display: inline-block;
      width: 16px;
      height: 16px;
      border: 2px solid rgba(255, 255, 255, 0.3);
      border-radius: 50%;
      border-top-color: white;
      animation: spin 1s ease-in-out infinite;
      margin-right: 0.5rem;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .back-link {
      display: block;
      text-align: center;
      margin-top: 1.5rem;
      color: var(--adm-night-muted);
      text-decoration: none;
      font-size: 0.875rem;
    }

    .back-link:hover {
      color: white;
    }

    .alert-danger {
      padding: 0.75rem 1rem;
      background: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.3);
      border-radius: 8px;
      color: #fca5a5;
      margin-bottom: 1.5rem;
      font-size: 0.875rem;
      display: flex;
      align-items: center;
    }
  `]
})
export class SuperAdminLoginComponent {
  private fb = inject(FormBuilder);
  private superAdminService = inject(SuperAdminService);
  private router = inject(Router);

  loginForm: FormGroup;
  loading = signal(false);
  hidePassword = signal(true);
  errorMessage = signal<string | null>(null);

  constructor() {
    this.loginForm = this.fb.group({
      password: ['', [Validators.required]]
    });
  }

  onSubmit(): void {
    if (this.loginForm.invalid) return;

    this.loading.set(true);
    this.errorMessage.set(null);

    const { password } = this.loginForm.value;

    this.superAdminService.login(password).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigate(['/super-admin/dashboard']);
      },
      error: (error) => {
        this.loading.set(false);
        this.errorMessage.set(error.message || 'Authentication failed');
      }
    });
  }
}
