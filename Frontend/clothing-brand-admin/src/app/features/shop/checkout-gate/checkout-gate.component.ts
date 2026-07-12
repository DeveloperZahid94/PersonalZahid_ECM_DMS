import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { AuthService } from '../../../core/services/auth.service';
import { CartService } from '../../../core/services/cart.service';

@Component({
  selector: 'app-checkout-gate',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatDividerModule
  ],
  template: `
    <div class="checkout-gate-page">
      <div class="checkout-gate-container">
        <!-- Breadcrumbs -->
        <nav aria-label="breadcrumb" class="breadcrumb-nav">
          <div class="breadcrumb-container">
            <ol class="breadcrumb-modern">
              <li class="breadcrumb-item-modern">
                <a [routerLink]="['/shop']" class="breadcrumb-link">
                  <i class="bi bi-house-door"></i>
                  <span>Home</span>
                </a>
              </li>
              <li class="breadcrumb-separator">
                <i class="bi bi-chevron-right"></i>
              </li>
              <li class="breadcrumb-item-modern">
                <a [routerLink]="['/shop/cart']" class="breadcrumb-link">
                  <span>Cart</span>
                </a>
              </li>
              <li class="breadcrumb-separator">
                <i class="bi bi-chevron-right"></i>
              </li>
              <li class="breadcrumb-item-modern active">
                <span class="breadcrumb-current">Checkout Options</span>
              </li>
            </ol>
          </div>
        </nav>

        <!-- Page Header -->
        <div class="page-header">
          <span class="page-eyebrow">Concierge Checkout</span>
          <h1 class="page-title">How would you like to checkout?</h1>
          <p class="page-subtitle">Choose an option to continue with your purchase</p>
        </div>

        <div class="options-grid">
          <!-- Guest Checkout Option -->
          <mat-card class="option-card guest-card" (click)="proceedAsGuest()">
            <div class="option-icon">
              <i class="bi bi-person-walking"></i>
            </div>
            <div class="option-content">
              <h2>Continue as Guest</h2>
              <p>Checkout quickly without creating an account. You'll receive order updates via email.</p>
              <ul class="benefits-list">
                <li><i class="bi bi-check-circle"></i> Fast checkout</li>
                <li><i class="bi bi-check-circle"></i> No registration required</li>
                <li><i class="bi bi-check-circle"></i> Track order via email</li>
              </ul>
            </div>
            <button mat-flat-button class="option-btn guest-btn">
              <i class="bi bi-arrow-right"></i>
              Continue as Guest
            </button>
          </mat-card>

          <!-- Divider -->
          <div class="divider-container">
            <div class="divider-line"></div>
            <span class="divider-text">OR</span>
            <div class="divider-line"></div>
          </div>

          <!-- Login Option -->
          <mat-card class="option-card login-card" (click)="proceedToLogin()">
            <div class="option-icon login-icon">
              <i class="bi bi-person-check"></i>
            </div>
            <div class="option-content">
              <h2>Sign In / Create Account</h2>
              <p>Sign in to your account or create a new one for a personalized experience.</p>
              <ul class="benefits-list">
                <li><i class="bi bi-check-circle"></i> Save your addresses</li>
                <li><i class="bi bi-check-circle"></i> View order history</li>
                <li><i class="bi bi-check-circle"></i> Faster future checkouts</li>
                <li><i class="bi bi-check-circle"></i> Exclusive member offers</li>
              </ul>
            </div>
            <button mat-flat-button class="option-btn login-btn">
              <i class="bi bi-box-arrow-in-right"></i>
              Sign In / Register
            </button>
          </mat-card>
        </div>

        <!-- Cart Summary -->
        <div class="cart-summary">
          <div class="summary-header">
            <i class="bi bi-cart3"></i>
            <span>Your Cart</span>
          </div>
          <div class="summary-details">
            <span class="item-count">{{ cartService.totalItems() }} item(s)</span>
            <span class="total-amount">₹{{ cartService.totalAmount().toFixed(2) }}</span>
          </div>
        </div>

        <!-- Back to Cart -->
        <a [routerLink]="['/shop/cart']" class="back-link">
          <i class="bi bi-arrow-left"></i>
          <span>Back to Cart</span>
        </a>
      </div>
    </div>
  `,
  styles: [`
    .checkout-gate-page {
      min-height: calc(100vh - 80px);
      background: var(--go-bg, #0f0f0e);
      color: var(--go-on-surface, #e5e2e1);
      padding: 2rem 1rem;
    }

    .checkout-gate-container {
      max-width: 900px;
      margin: 0 auto;
    }

    /* Breadcrumb styles */
    .breadcrumb-nav {
      margin-bottom: 2rem;
    }

    .breadcrumb-container {
      display: inline-flex;
      align-items: center;
      background: var(--go-surface-container, #1a1918);
      border-radius: 50px;
      padding: 0.625rem 1.25rem;
      box-shadow: 0 1px 0 rgba(242, 202, 80, 0.04) inset;
      border: 1px solid var(--go-hairline, rgba(242, 202, 80, 0.12));
    }

    .breadcrumb-modern {
      display: flex;
      align-items: center;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .breadcrumb-item-modern {
      display: flex;
      align-items: center;
    }

    .breadcrumb-link {
      display: flex;
      align-items: center;
      gap: 0.375rem;
      color: var(--go-on-surface-variant, #d0c5af);
      text-decoration: none;
      font-size: 0.75rem;
      font-weight: 500;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      padding: 0.25rem 0.5rem;
      border-radius: 4px;
      transition: all 0.2s ease;
    }

    .breadcrumb-link:hover {
      color: var(--go-gold, #f2ca50);
      background: var(--go-gold-soft, rgba(242, 202, 80, 0.1));
    }

    .breadcrumb-separator {
      padding: 0 0.25rem;
      color: var(--go-outline-variant, #4d4635);
      font-size: 0.625rem;
    }

    .breadcrumb-item-modern.active .breadcrumb-current {
      font-size: 0.75rem;
      font-weight: 600;
      padding: 0.25rem 0.625rem;
      background: var(--go-gold, #f2ca50);
      color: var(--go-on-gold, #3c2f00);
      border-radius: 4px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }

    /* Page Header */
    .page-header {
      text-align: center;
      margin-bottom: 2.5rem;
    }

    .page-eyebrow {
      display: block;
      font-size: 0.65rem;
      letter-spacing: 0.3em;
      text-transform: uppercase;
      color: var(--go-gold, #f2ca50);
      opacity: 0.7;
      margin-bottom: 0.75rem;
    }

    .page-title {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-style: italic;
      font-size: 2.25rem;
      font-weight: 700;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0 0 0.5rem;
    }

    .page-subtitle {
      color: var(--go-on-surface-variant, #d0c5af);
      margin: 0;
      font-size: 1.0625rem;
    }

    /* Options Grid */
    .options-grid {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      gap: 1.5rem;
      align-items: stretch;
      margin-bottom: 2rem;
    }

    @media (max-width: 768px) {
      .options-grid {
        grid-template-columns: 1fr;
        gap: 1rem;
      }
    }

    /* Option Card */
    .option-card {
      border-radius: 4px !important;
      padding: 2rem;
      cursor: pointer;
      transition: all 0.3s ease;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      background: var(--go-surface-container, #1a1918) !important;
      --mdc-elevated-card-container-color: var(--go-surface-container, #1a1918);
      color: var(--go-on-surface, #e5e2e1) !important;
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-color: rgba(77, 70, 53, 0.4);
      box-shadow: none !important;
    }

    .option-card:hover {
      transform: translateY(-4px);
      background: var(--go-surface-high, #242321) !important;
      --mdc-elevated-card-container-color: var(--go-surface-high, #242321);
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5) !important;
    }

    .guest-card:hover {
      border-color: var(--go-hairline, rgba(242, 202, 80, 0.12));
    }

    .login-card:hover {
      border-color: var(--go-gold, #f2ca50);
    }

    .option-icon {
      width: 80px;
      height: 80px;
      border-radius: 50%;
      background: var(--go-surface-high, #242321);
      border: 1px solid var(--go-hairline, rgba(242, 202, 80, 0.12));
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 1.5rem;
    }

    .option-icon.login-icon {
      background: var(--go-gold, #f2ca50);
      border-color: var(--go-gold, #f2ca50);
    }

    .option-icon i {
      font-size: 2.5rem;
      color: var(--go-gold, #f2ca50);
    }

    .option-icon.login-icon i {
      color: var(--go-on-gold, #3c2f00);
    }

    .option-content {
      flex: 1;
      margin-bottom: 1.5rem;
    }

    .option-content h2 {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-style: italic;
      font-size: 1.5rem;
      font-weight: 600;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0 0 0.75rem;
    }

    .option-content p {
      color: var(--go-on-surface-variant, #d0c5af);
      margin: 0 0 1rem;
      font-size: 0.9375rem;
      line-height: 1.5;
    }

    .benefits-list {
      list-style: none;
      padding: 0;
      margin: 0;
      text-align: left;
    }

    .benefits-list li {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: var(--go-on-surface-variant, #d0c5af);
      font-size: 0.875rem;
      margin-bottom: 0.5rem;
    }

    .benefits-list li i {
      color: var(--go-gold, #f2ca50);
      font-size: 1rem;
    }

    .option-btn {
      width: 100%;
      padding: 0.875rem 1.5rem;
      border-radius: 2px;
      font-weight: 600;
      font-size: 0.75rem;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      transition: all 0.3s ease;
    }

    .guest-btn {
      background: transparent !important;
      color: var(--go-gold, #f2ca50) !important;
      --mdc-filled-button-container-color: transparent;
      --mdc-filled-button-label-text-color: var(--go-gold, #f2ca50);
      border: 1px solid var(--go-gold, #f2ca50) !important;
    }

    .guest-btn:hover {
      background: var(--go-gold, #f2ca50) !important;
      color: var(--go-on-gold, #3c2f00) !important;
      --mdc-filled-button-label-text-color: var(--go-on-gold, #3c2f00);
    }

    .login-btn {
      background: var(--go-gold, #f2ca50) !important;
      color: var(--go-on-gold, #3c2f00) !important;
      --mdc-filled-button-container-color: var(--go-gold, #f2ca50);
      --mdc-filled-button-label-text-color: var(--go-on-gold, #3c2f00);
    }

    .login-btn:hover {
      filter: brightness(1.1);
      box-shadow: 0 10px 30px rgba(242, 202, 80, 0.2);
    }

    /* Divider */
    .divider-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 0 1rem;
    }

    @media (max-width: 768px) {
      .divider-container {
        flex-direction: row;
        padding: 1rem 0;
      }
    }

    .divider-line {
      width: 1px;
      flex: 1;
      background: var(--go-outline-variant, #4d4635);
    }

    @media (max-width: 768px) {
      .divider-line {
        width: auto;
        height: 1px;
        flex: 1;
      }
    }

    .divider-text {
      padding: 1rem 0;
      color: var(--go-on-surface-faint, rgba(208, 197, 175, 0.6));
      font-weight: 600;
      font-size: 0.75rem;
      letter-spacing: 0.2em;
    }

    @media (max-width: 768px) {
      .divider-text {
        padding: 0 1rem;
      }
    }

    /* Cart Summary */
    .cart-summary {
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: var(--go-surface-container, #1a1918);
      padding: 1rem 1.5rem;
      border-radius: 4px;
      border: 1px solid var(--go-hairline, rgba(242, 202, 80, 0.12));
      box-shadow: inset 0 0 0 1px rgba(242, 202, 80, 0.04);
      margin-bottom: 1.5rem;
    }

    .summary-header {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: var(--go-on-surface-variant, #d0c5af);
      font-weight: 600;
      font-size: 0.75rem;
      letter-spacing: 0.1em;
      text-transform: uppercase;
    }

    .summary-header i {
      font-size: 1.25rem;
      color: var(--go-gold, #f2ca50);
    }

    .summary-details {
      display: flex;
      align-items: center;
      gap: 1.5rem;
    }

    .item-count {
      color: var(--go-on-surface-variant, #d0c5af);
      font-size: 0.9375rem;
    }

    .total-amount {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-size: 1.375rem;
      font-weight: 700;
      color: var(--go-gold, #f2ca50);
    }

    /* Back Link */
    .back-link {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      color: var(--go-gold, #f2ca50);
      font-weight: 600;
      font-size: 0.72rem;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      text-decoration: none;
      transition: all 0.2s;
    }

    .back-link:hover {
      color: var(--go-primary-fixed, #ffe088);
      gap: 0.75rem;
    }
  `]
})
export class CheckoutGateComponent {
  private router = inject(Router);
  private authService = inject(AuthService);
  cartService = inject(CartService);

  ngOnInit() {
    // If user is already authenticated, redirect directly to checkout
    if (this.authService.isAuthenticated()) {
      this.router.navigate(['/shop/checkout']);
    }
  }

  proceedAsGuest() {
    // Navigate to checkout with guest mode flag
    this.router.navigate(['/shop/checkout'], {
      queryParams: { mode: 'guest' }
    });
  }

  proceedToLogin() {
    // Navigate to login with return URL to checkout
    this.router.navigate(['/auth/login'], {
      queryParams: { returnUrl: '/shop/checkout' }
    });
  }
}
