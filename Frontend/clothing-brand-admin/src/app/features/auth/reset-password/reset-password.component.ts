import { Component, inject, signal, OnInit } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { PasswordFieldComponent } from '../../../shared/shop/password-field.component';
import { AuthShellComponent } from '../auth-shell.component';

@Component({
  selector: 'app-reset-password',
  imports: [ReactiveFormsModule, RouterModule, AuthShellComponent, PasswordFieldComponent],
  template: `
    <app-auth-shell heading="Set a new password" picture="golden-raisins" tint="raisin">
      @if (errorMessage()) { <p class="sh-note sh-note--bad" role="alert"><i class="bi bi-exclamation-circle" aria-hidden="true"></i><span>{{ errorMessage() }}</span></p> }
      @if (successMessage()) {
        <p class="sh-note sh-note--ok" role="status"><i class="bi bi-check-circle" aria-hidden="true"></i><span>{{ successMessage() }}</span></p>
        <a class="sh-btn sh-btn--lg sh-btn--block" routerLink="/auth/login">Sign in</a>
      } @else {
        <form [formGroup]="resetForm" (ngSubmit)="onSubmit()" class="sh-form">
        <div class="sh-field">
          <label for="email">Email</label>
          <input id="email" type="email" inputmode="email" class="sh-input" formControlName="email" autocomplete="email">
          @if (resetForm.get('email')?.invalid && resetForm.get('email')?.touched) { <span class="sh-error">Enter an email like name&#64;example.com</span> }
        </div>
        <div class="sh-field">
          <label for="token">6-digit code from the email</label>
          <input id="token" class="sh-input" formControlName="token" inputmode="numeric" autocomplete="one-time-code" maxlength="6">
          @if (resetForm.get('token')?.invalid && resetForm.get('token')?.touched) { <span class="sh-error">Enter all six digits</span> }
        </div>
        <app-password-field name="newPassword" label="New password" hint="At least 6 characters" autocomplete="new-password" [control]="control(resetForm, 'newPassword')" />
        <app-password-field name="confirmPassword" label="New password again" autocomplete="new-password" [control]="control(resetForm, 'confirmPassword')" />
        @if (resetForm.hasError('passwordMismatch') && resetForm.get('confirmPassword')?.touched) { <span class="sh-error">The two passwords are different</span> }
        <button type="submit" class="sh-btn sh-btn--lg sh-btn--block" [disabled]="loading()">@if (loading()) { <span class="sh-spin"></span> Saving } @else { Save the new password }</button>
        </form>
        <p>No code yet? <a class="sh-link" routerLink="/auth/forgot-password">Ask for another</a></p>
      }
    </app-auth-shell>
  `,
})
export class ResetPasswordComponent implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private route = inject(ActivatedRoute);

  resetForm: FormGroup;
  loading = signal(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);

  constructor() {
    this.resetForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      token: ['', [Validators.required, Validators.minLength(6)]],
      newPassword: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]]
    }, { validators: this.passwordMatchValidator });
  }

  ngOnInit(): void {
    // Pre-fill from query params if available
    const email = this.route.snapshot.queryParams['email'];
    const token = this.route.snapshot.queryParams['token'];

    if (email) {
      this.resetForm.patchValue({ email });
    }
    if (token) {
      this.resetForm.patchValue({ token });
    }
  }

  passwordMatchValidator(form: FormGroup) {
    const password = form.get('newPassword');
    const confirmPassword = form.get('confirmPassword');

    if (password && confirmPassword && password.value !== confirmPassword.value) {
      return { passwordMismatch: true };
    }
    return null;
  }

  onSubmit(): void {
    if (this.resetForm.invalid) {
      Object.keys(this.resetForm.controls).forEach(key => {
        this.resetForm.get(key)?.markAsTouched();
      });
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const { email, token, newPassword } = this.resetForm.value;

    this.authService.resetPassword(email, token, newPassword).subscribe({
      next: (response) => {
        this.loading.set(false);
        if (response.success) {
          this.successMessage.set(response.message);
        } else {
          this.errorMessage.set(response.message || 'Failed to reset password.');
        }
      },
      error: (error) => {
        this.loading.set(false);
        this.errorMessage.set(error.message || 'Failed to reset password. Please try again.');
      }
    });
  }

  /** Typed access for the password field. */
  protected control(form: FormGroup, name: string): FormControl<string> {
    return form.get(name) as FormControl<string>;
  }
}
