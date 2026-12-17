import { Component, inject, signal } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { CartService } from '../../../core/services/cart.service';
import { PasswordFieldComponent } from '../../../shared/shop/password-field.component';
import { AuthShellComponent } from '../auth-shell.component';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterModule, AuthShellComponent, PasswordFieldComponent],
  template: `
    <app-auth-shell heading="Create an account" text="Follow your orders and check out faster next time." picture="iranian-pistachios" tint="pistachio">
      @if (errorMessage()) { <p class="sh-note sh-note--bad" role="alert"><i class="bi bi-exclamation-circle" aria-hidden="true"></i><span>{{ errorMessage() }}</span></p> }
      @if (successMessage()) { <p class="sh-note sh-note--ok" role="status"><i class="bi bi-check-circle" aria-hidden="true"></i><span>{{ successMessage() }}</span></p> }
      <form [formGroup]="registerForm" (ngSubmit)="onSubmit()" class="sh-form">
        <div class="names">
          <div class="sh-field">
            <label for="firstName">First name</label>
            <input id="firstName" class="sh-input" formControlName="firstName" autocomplete="given-name">
            @if (registerForm.get('firstName')?.invalid && registerForm.get('firstName')?.touched) { <span class="sh-error">Enter your first name</span> }
          </div>
          <div class="sh-field">
            <label for="lastName">Last name</label>
            <input id="lastName" class="sh-input" formControlName="lastName" autocomplete="family-name">
            @if (registerForm.get('lastName')?.invalid && registerForm.get('lastName')?.touched) { <span class="sh-error">Enter your last name</span> }
          </div>
        </div>
        <div class="sh-field">
          <label for="email">Email</label>
          <input id="email" type="email" inputmode="email" class="sh-input" formControlName="email" autocomplete="email">
          @if (registerForm.get('email')?.invalid && registerForm.get('email')?.touched) { <span class="sh-error">Enter an email like name&#64;example.com</span> }
        </div>
        <div class="sh-field">
          <label for="phoneNumber">Phone <small>(optional)</small></label>
          <input id="phoneNumber" type="tel" class="sh-input" formControlName="phoneNumber" autocomplete="tel">
        </div>
        <app-password-field name="password" hint="At least 6 characters" autocomplete="new-password" [control]="control(registerForm, 'password')" />
        <app-password-field name="confirmPassword" label="Password again" autocomplete="new-password" [control]="control(registerForm, 'confirmPassword')" />
        @if (registerForm.hasError('passwordMismatch') && registerForm.get('confirmPassword')?.touched) { <span class="sh-error">The two passwords are different</span> }
        <button type="submit" class="sh-btn sh-btn--lg sh-btn--block" [disabled]="loading()">@if (loading()) { <span class="sh-spin"></span> Creating your account } @else { Create account }</button>
      </form>
      <p class="swap">Have an account? <a class="sh-link" routerLink="/auth/login" [queryParams]="{ returnUrl: route.snapshot.queryParams['returnUrl'] }">Sign in</a></p>
    </app-auth-shell>
  `,
  styles: `
    .names { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
    .swap { padding-top: 1.25rem; border-top: 1px solid var(--sh-line); }
  `,
})
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);
  private cart = inject(CartService);
  route = inject(ActivatedRoute); // Public for template access

  registerForm: FormGroup;
  loading = signal(false);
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
        // Takes the bag along first, so checkout does not open empty.
        this.cart.syncGuestCartToServer().subscribe(() => setTimeout(() => this.router.navigateByUrl(returnUrl), 700));
      },
      error: (error) => {
        this.loading.set(false);
        this.errorMessage.set(error.message || 'Registration failed. Please try again.');
      }
    });
  }

  /** Typed access for the password field. */
  protected control(form: FormGroup, name: string): FormControl<string> {
    return form.get(name) as FormControl<string>;
  }
}
