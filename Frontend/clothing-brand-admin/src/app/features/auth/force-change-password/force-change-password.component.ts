import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { UserRole } from '../../../core/models';

/**
 * Shown after login when the server returned mustChangePassword=true (set by the
 * SuperAdmin's "Reset & reveal once" flow). Blocks navigation until the user
 * picks a new password — at which point the flag is cleared and they're routed
 * to the role-appropriate landing page.
 */
@Component({
  selector: 'app-force-change-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="wrap">
      <div class="card">
        <div class="header">
          <i class="bi bi-shield-lock-fill"></i>
          <h1>Set a new password</h1>
          <p>
            Your password was reset by an administrator. Pick a new password to
            continue. Your old (temporary) password will stop working.
          </p>
        </div>

        @if (errorMessage()) {
          <div class="error">
            <i class="bi bi-exclamation-circle"></i>
            {{ errorMessage() }}
          </div>
        }

        <form [formGroup]="form" (ngSubmit)="onSubmit()">
          <label>
            Current (temporary) password
            <input type="password" formControlName="currentPassword" autocomplete="current-password" />
          </label>
          <label>
            New password
            <input type="password" formControlName="newPassword" autocomplete="new-password" />
            <small>Minimum 8 characters.</small>
          </label>
          <label>
            Confirm new password
            <input type="password" formControlName="confirmPassword" autocomplete="new-password" />
          </label>

          @if (mismatch()) {
            <p class="hint error-text">Passwords do not match.</p>
          }

          <button type="submit" [disabled]="loading() || form.invalid || mismatch()">
            @if (loading()) {
              <span class="spinner"></span> Updating...
            } @else {
              <i class="bi bi-check2"></i> Update password &amp; continue
            }
          </button>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .wrap {
      min-height: 100vh;
      display: flex; align-items: center; justify-content: center;
      background: #0f172a; padding: 1.5rem;
    }
    .card {
      width: 100%; max-width: 460px;
      background: #1e293b; border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px; padding: 2rem;
      box-shadow: 0 10px 40px rgba(0, 0, 0, 0.4);
    }
    .header { text-align: center; margin-bottom: 1.5rem; }
    .header i { font-size: 2.2rem; color: #667eea; }
    .header h1 { color: white; font-size: 1.35rem; margin: 0.5rem 0 0.25rem; }
    .header p { color: #94a3b8; font-size: 0.875rem; margin: 0; }

    form { display: flex; flex-direction: column; gap: 1rem; }
    label { display: flex; flex-direction: column; gap: 0.4rem; color: #cbd5e1; font-size: 0.875rem; }
    label small { color: #64748b; font-size: 0.78rem; }
    input {
      padding: 0.7rem 0.9rem;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 8px; color: white; font-size: 0.9rem; outline: none;
    }
    input:focus { border-color: #667eea; }

    button {
      margin-top: 0.5rem;
      display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem;
      padding: 0.75rem 1rem;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      border: none; border-radius: 8px; color: white; font-weight: 500; cursor: pointer;
    }
    button:disabled { opacity: 0.5; cursor: not-allowed; }
    .spinner {
      width: 14px; height: 14px;
      border: 2px solid rgba(255, 255, 255, 0.3); border-radius: 50%;
      border-top-color: white; animation: spin 1s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }

    .error {
      display: flex; align-items: center; gap: 0.6rem;
      padding: 0.6rem 0.9rem;
      background: rgba(239, 68, 68, 0.12);
      border: 1px solid rgba(239, 68, 68, 0.35);
      border-radius: 8px; color: #fca5a5; font-size: 0.85rem; margin-bottom: 1rem;
    }
    .hint { margin: 0; font-size: 0.8rem; color: #94a3b8; }
    .hint.error-text { color: #f87171; }
  `]
})
export class ForceChangePasswordComponent implements OnInit {
  private auth = inject(AuthService);
  private router = inject(Router);
  private fb = inject(FormBuilder);

  loading = signal(false);
  errorMessage = signal<string | null>(null);

  form: FormGroup = this.fb.group({
    currentPassword: ['', [Validators.required]],
    newPassword:     ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', [Validators.required]]
  });

  ngOnInit(): void {
    if (!this.auth.isAuthenticated()) {
      this.router.navigateByUrl('/auth/login');
      return;
    }
    if (!this.auth.mustChangePassword()) {
      // Nothing to force — send them to a sensible landing page.
      this.routeToLanding();
    }
  }

  mismatch(): boolean {
    const a = this.form.value.newPassword;
    const b = this.form.value.confirmPassword;
    return !!a && !!b && a !== b;
  }

  onSubmit(): void {
    if (this.form.invalid || this.mismatch()) return;
    this.errorMessage.set(null);
    this.loading.set(true);

    const { currentPassword, newPassword } = this.form.value;
    this.auth.changePassword(currentPassword, newPassword).subscribe({
      next: (resp) => {
        this.loading.set(false);
        if (resp.success) {
          this.routeToLanding();
        } else {
          this.errorMessage.set(resp.message || 'Failed to change password');
        }
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err.message || 'Failed to change password');
      }
    });
  }

  private routeToLanding(): void {
    const role = this.auth.user()?.role;
    if (role === UserRole.Admin || role === UserRole.SuperAdmin) {
      this.router.navigateByUrl('/dashboard');
    } else if (role === UserRole.DeliveryAgent) {
      this.router.navigateByUrl('/delivery/dashboard');
    } else {
      this.router.navigateByUrl('/shop');
    }
  }
}
