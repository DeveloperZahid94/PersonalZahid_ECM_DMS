import { Component, inject, signal, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { UserRole } from '../../../core/models';
import { AuthShellComponent } from '../auth-shell.component';

/**
 * Shown after login when the server returned mustChangePassword=true (set by the
 * SuperAdmin's "Reset & reveal once" flow). Blocks navigation until the user
 * picks a new password — at which point the flag is cleared and they're routed
 * to the role-appropriate landing page.
 */
@Component({
  selector: 'app-force-change-password',
  imports: [ReactiveFormsModule, AuthShellComponent],
  template: `
    <app-auth-shell heading="Set a new password" text="An administrator reset your password. Choose a new one to continue; the temporary one stops working." picture="whole-cashews" tint="cashew">
      @if (errorMessage()) { <p class="sh-note sh-note--bad" role="alert"><i class="bi bi-exclamation-circle" aria-hidden="true"></i><span>{{ errorMessage() }}</span></p> }
      <form [formGroup]="form" (ngSubmit)="onSubmit()" class="sh-form">
        <div class="sh-field"><label for="fc-now">Temporary password</label><input id="fc-now" type="password" class="sh-input" formControlName="currentPassword" autocomplete="current-password"></div>
        <div class="sh-field"><label for="fc-new">New password</label><input id="fc-new" type="password" class="sh-input" formControlName="newPassword" autocomplete="new-password"><small>At least 8 characters</small></div>
        <div class="sh-field"><label for="fc-again">New password again</label><input id="fc-again" type="password" class="sh-input" formControlName="confirmPassword" autocomplete="new-password">@if (mismatch()) { <span class="sh-error">The two passwords are different</span> }</div>
        <button type="submit" class="sh-btn sh-btn--lg sh-btn--block" [disabled]="loading() || form.invalid || mismatch()">@if (loading()) { <span class="sh-spin"></span> } Save and continue</button>
      </form>
    </app-auth-shell>
  `,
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
