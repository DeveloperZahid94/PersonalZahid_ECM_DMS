import { Component, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { AuthShellComponent } from '../auth-shell.component';

@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, RouterModule, AuthShellComponent],
  template: `
    <app-auth-shell heading="Forgot your password?" text="Tell us your email and we will send a code to set a new one." picture="golden-raisins" tint="raisin">
      @if (errorMessage()) { <p class="sh-note sh-note--bad" role="alert"><i class="bi bi-exclamation-circle" aria-hidden="true"></i><span>{{ errorMessage() }}</span></p> }
      @if (successMessage()) {
  <p class="sh-note sh-note--ok" role="status"><i class="bi bi-check-circle" aria-hidden="true"></i><span>{{ successMessage() }}</span></p>
        @if (resetToken()) { <p class="sh-note sh-note--warn"><i class="bi bi-cone-striped" aria-hidden="true"></i><span>Email is not set up yet, so here is the code: <strong>{{ resetToken() }}</strong></span></p> }
        <a class="sh-btn sh-btn--lg sh-btn--block" routerLink="/auth/reset-password" [queryParams]="{ email: forgotForm.get('email')?.value, token: resetToken() }">Set a new password</a>
      } @else {
        <form [formGroup]="forgotForm" (ngSubmit)="onSubmit()" class="sh-form">
        <div class="sh-field">
          <label for="email">Email</label>
          <input id="email" type="email" inputmode="email" class="sh-input" formControlName="email" autocomplete="email">
          @if (forgotForm.get('email')?.invalid && forgotForm.get('email')?.touched) { <span class="sh-error">Enter an email like name&#64;example.com</span> }
        </div>
        <button type="submit" class="sh-btn sh-btn--lg sh-btn--block" [disabled]="loading()">@if (loading()) { <span class="sh-spin"></span> Sending } @else { Send the code }</button>
        </form>
      }
      <p><a class="sh-link" routerLink="/auth/login">Back to sign in</a></p>
    </app-auth-shell>
  `,
})
export class ForgotPasswordComponent {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);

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
      this.forgotForm.markAllAsTouched();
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
