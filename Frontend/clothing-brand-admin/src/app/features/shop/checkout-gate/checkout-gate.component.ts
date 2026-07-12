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
      background: linear-gradient(135deg, #f5f7fa 0%, #e4e8ec 100%);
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
      background: rgba(255, 255, 255, 0.95);
      border-radius: 50px;
      padding: 0.625rem 1.25rem;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
      border: 1px solid rgba(229, 231, 235, 0.8);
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
      color: #6b7280;
      text-decoration: none;
      font-size: 0.8125rem;
      font-weight: 500;
      padding: 0.25rem 0.5rem;
      border-radius: 6px;
      transition: all 0.2s ease;
    }

    .breadcrumb-link:hover {
      color: #3b82f6;
      background: rgba(59, 130, 246, 0.08);
    }

    .breadcrumb-separator {
      padding: 0 0.25rem;
      color: #d1d5db;
      font-size: 0.625rem;
    }

    .breadcrumb-item-modern.active .breadcrumb-current {
      font-size: 0.8125rem;
      font-weight: 600;
      padding: 0.25rem 0.625rem;
      background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
      color: white;
      border-radius: 6px;
    }

    /* Page Header */
    .page-header {
      text-align: center;
      margin-bottom: 2.5rem;
    }

    .page-title {
      font-size: 2rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 0.5rem;
    }

    .page-subtitle {
      color: #64748b;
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
      border-radius: 1.25rem !important;
      padding: 2rem;
      cursor: pointer;
      transition: all 0.3s ease;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      border: 2px solid transparent;
    }

    .option-card:hover {
      transform: translateY(-4px);
      box-shadow: 0 12px 24px rgba(0, 0, 0, 0.1);
    }

    .guest-card:hover {
      border-color: #10b981;
    }

    .login-card:hover {
      border-color: #3b82f6;
    }

    .option-icon {
      width: 80px;
      height: 80px;
      border-radius: 50%;
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 1.5rem;
    }

    .option-icon.login-icon {
      background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
    }

    .option-icon i {
      font-size: 2.5rem;
      color: white;
    }

    .option-content {
      flex: 1;
      margin-bottom: 1.5rem;
    }

    .option-content h2 {
      font-size: 1.375rem;
      font-weight: 700;
      color: #1e293b;
      margin: 0 0 0.75rem;
    }

    .option-content p {
      color: #64748b;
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
      color: #475569;
      font-size: 0.875rem;
      margin-bottom: 0.5rem;
    }

    .benefits-list li i {
      color: #10b981;
      font-size: 1rem;
    }

    .option-btn {
      width: 100%;
      padding: 0.875rem 1.5rem;
      border-radius: 0.75rem;
      font-weight: 600;
      font-size: 0.9375rem;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      transition: all 0.3s ease;
    }

    .guest-btn {
      background: linear-gradient(135deg, #10b981 0%, #059669 100%) !important;
      color: white !important;
    }

    .guest-btn:hover {
      box-shadow: 0 4px 14px rgba(16, 185, 129, 0.4);
    }

    .login-btn {
      background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%) !important;
      color: white !important;
    }

    .login-btn:hover {
      box-shadow: 0 4px 14px rgba(59, 130, 246, 0.4);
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
      width: 2px;
      flex: 1;
      background: #e2e8f0;
    }

    @media (max-width: 768px) {
      .divider-line {
        width: auto;
        height: 2px;
        flex: 1;
      }
    }

    .divider-text {
      padding: 1rem 0;
      color: #94a3b8;
      font-weight: 600;
      font-size: 0.875rem;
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
      background: white;
      padding: 1rem 1.5rem;
      border-radius: 1rem;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
      margin-bottom: 1.5rem;
    }

    .summary-header {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: #475569;
      font-weight: 600;
    }

    .summary-header i {
      font-size: 1.25rem;
    }

    .summary-details {
      display: flex;
      align-items: center;
      gap: 1.5rem;
    }

    .item-count {
      color: #64748b;
      font-size: 0.9375rem;
    }

    .total-amount {
      font-size: 1.25rem;
      font-weight: 700;
      color: #1e293b;
    }

    /* Back Link */
    .back-link {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      color: #3b82f6;
      font-weight: 600;
      font-size: 0.9375rem;
      text-decoration: none;
      transition: all 0.2s;
    }

    .back-link:hover {
      color: #2563eb;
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
