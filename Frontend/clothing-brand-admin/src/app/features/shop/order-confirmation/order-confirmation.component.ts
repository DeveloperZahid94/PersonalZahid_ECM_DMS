import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';

@Component({
  selector: 'app-order-confirmation',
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
    <div class="confirmation-page">
      <div class="confirmation-container">
        <mat-card class="confirmation-card go-heritage-border">
          <!-- Success Animation -->
          <div class="success-section">
            <div class="success-icon">
              <i class="bi bi-check-lg"></i>
            </div>
            <span class="eyebrow">Order Received</span>
            <h1>Order Confirmed</h1>
            <p class="thank-you">Thank you for your purchase</p>
          </div>

          <mat-divider></mat-divider>

          <!-- Order Details -->
          <div class="order-details">
            <div class="detail-row">
              <span class="label">Order Number</span>
              <span class="value order-number">{{ orderNumber() }}</span>
            </div>
            <div class="detail-row">
              <span class="label">Order ID</span>
              <span class="value order-id">{{ orderId() }}</span>
            </div>
          </div>

          <mat-divider></mat-divider>

          <!-- Info Section -->
          <div class="info-section">
            <div class="info-item">
              <div class="info-icon">
                <i class="bi bi-envelope"></i>
              </div>
              <div class="info-content">
                <h4>Confirmation Email</h4>
                <p>A confirmation email has been sent to your email address.</p>
              </div>
            </div>

            <div class="info-item">
              <div class="info-icon">
                <i class="bi bi-truck"></i>
              </div>
              <div class="info-content">
                <h4>Shipping Updates</h4>
                <p>You'll receive shipping updates via email and SMS.</p>
              </div>
            </div>

            <div class="info-item">
              <div class="info-icon">
                <i class="bi bi-box-seam"></i>
              </div>
              <div class="info-content">
                <h4>Estimated Delivery</h4>
                <p>Your order will be delivered within 5-7 business days.</p>
              </div>
            </div>
          </div>

          <!-- Guest Order Info -->
          @if (isGuestOrder()) {
            <div class="guest-info">
              <div class="info-icon guest-icon">
                <i class="bi bi-bookmark-check"></i>
              </div>
              <h4>Save Your Order Number</h4>
              <p>Keep your order number <strong>{{ orderNumber() }}</strong> safe. You'll need it along with your email to track your order.</p>
            </div>
          }

          <!-- Actions -->
          <div class="actions">
            @if (isGuestOrder()) {
              <button mat-flat-button color="primary" class="view-order-btn" [routerLink]="['/shop/track-order']">
                <i class="bi bi-search me-2"></i>
                Track Your Order
              </button>
            } @else {
              <button mat-flat-button color="primary" class="view-order-btn" (click)="viewOrder()">
                <i class="bi bi-receipt me-2"></i>
                View Order Details
              </button>
            }
            <button mat-stroked-button [routerLink]="['/shop/products']" class="continue-btn">
              <i class="bi bi-bag me-2"></i>
              Continue Shopping
            </button>
          </div>

          <!-- Support -->
          <div class="support-section">
            <p>Need help? <a href="mailto:support@arn-me.com">Contact Support</a></p>
          </div>
        </mat-card>
      </div>
    </div>
  `,
  styles: [`
    :host {
      --go-bg: #0f0f0e;
      --go-surface: #131313;
      --go-surface-dim: #0c0c0b;
      --go-surface-low: #1c1b1b;
      --go-surface-container: #1a1918;
      --go-surface-high: #242321;
      --go-on-surface: #e5e2e1;
      --go-on-surface-variant: #d0c5af;
      --go-outline-variant: #4d4635;
      --go-gold: #f2ca50;
      --go-gold-container: #d4af37;
      --go-on-gold: #3c2f00;
      --go-secondary-container: #5c4033;
      --go-font-display: 'Playfair Display', Georgia, serif;
    }

    .confirmation-page {
      min-height: calc(100vh - 80px);
      background:
        radial-gradient(1200px 600px at 50% -10%, rgba(242, 202, 80, 0.06), transparent 60%),
        var(--go-bg, #0f0f0e);
      padding: 3rem 1rem;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .confirmation-container {
      max-width: 560px;
      width: 100%;
    }

    .confirmation-card {
      border-radius: 4px !important;
      background: var(--go-surface-container, #1a1918) !important;
      color: var(--go-on-surface, #e5e2e1) !important;
      border: 1px solid var(--go-outline-variant, #4d4635) !important;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.55) !important;
      padding: 2.75rem 2.5rem;
      text-align: center;
    }

    /* Success Section */
    .success-section {
      margin-bottom: 2rem;
    }

    .success-icon {
      width: 104px;
      height: 104px;
      background: radial-gradient(circle at 50% 40%, rgba(242, 202, 80, 0.18), rgba(242, 202, 80, 0.04) 70%);
      border: 1px solid rgba(242, 202, 80, 0.45);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 1.5rem;
      box-shadow: 0 0 0 8px rgba(242, 202, 80, 0.05), inset 0 0 24px rgba(242, 202, 80, 0.12);
      animation: scaleIn 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    }

    @keyframes scaleIn {
      from {
        transform: scale(0);
        opacity: 0;
      }
      to {
        transform: scale(1);
        opacity: 1;
      }
    }

    .success-icon i {
      font-size: 3rem;
      color: var(--go-gold, #f2ca50);
    }

    .eyebrow {
      display: block;
      font-size: 0.6875rem;
      text-transform: uppercase;
      letter-spacing: 0.35em;
      color: var(--go-gold, #f2ca50);
      opacity: 0.7;
      margin-bottom: 0.75rem;
    }

    .success-section h1 {
      font-family: var(--go-font-display, Georgia, serif);
      font-style: italic;
      font-size: 2.5rem;
      font-weight: 600;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0 0 0.5rem;
      letter-spacing: -0.01em;
    }

    .thank-you {
      color: var(--go-on-surface-variant, #d0c5af);
      font-size: 1.0625rem;
      font-style: italic;
      margin: 0;
    }

    /* Order Details */
    .order-details {
      padding: 1.5rem 0;
    }

    .detail-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.75rem 0;
    }

    .detail-row .label {
      color: var(--go-on-surface-variant, #d0c5af);
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.15em;
    }

    .detail-row .value {
      font-weight: 600;
      color: var(--go-on-surface, #e5e2e1);
    }

    .order-number {
      font-family: 'Roboto Mono', monospace;
      background: rgba(242, 202, 80, 0.08);
      border: 1px solid rgba(242, 202, 80, 0.25);
      padding: 0.5rem 1rem;
      border-radius: 2px;
      font-size: 1rem;
      color: var(--go-gold, #f2ca50);
    }

    .order-id {
      font-family: 'Roboto Mono', monospace;
      font-size: 0.75rem;
      color: var(--go-on-surface-variant, #d0c5af);
      opacity: 0.6;
      max-width: 200px;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* Info Section */
    .info-section {
      padding: 1.5rem 0;
      text-align: left;
    }

    .info-item {
      display: flex;
      gap: 1rem;
      padding: 1rem;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid rgba(242, 202, 80, 0.1);
      border-radius: 2px;
      margin-bottom: 0.75rem;
    }

    .info-item:last-child {
      margin-bottom: 0;
    }

    .info-icon {
      width: 44px;
      height: 44px;
      background: rgba(242, 202, 80, 0.1);
      border: 1px solid rgba(242, 202, 80, 0.2);
      border-radius: 2px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .info-icon i {
      font-size: 1.25rem;
      color: var(--go-gold, #f2ca50);
    }

    .info-content h4 {
      font-family: var(--go-font-display, Georgia, serif);
      font-size: 1.0625rem;
      font-weight: 600;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0 0 0.25rem;
    }

    .info-content p {
      font-size: 0.8125rem;
      color: var(--go-on-surface-variant, #d0c5af);
      opacity: 0.85;
      margin: 0;
    }

    /* Actions */
    .actions {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      margin-top: 1.5rem;
    }

    .view-order-btn {
      padding: 1rem 1.5rem !important;
      border-radius: 2px !important;
      font-weight: 600 !important;
      text-transform: uppercase;
      letter-spacing: 0.15em;
      font-size: 0.8125rem !important;
      background: var(--go-gold, #f2ca50) !important;
      color: var(--go-on-gold, #3c2f00) !important;
    }

    .view-order-btn:hover {
      filter: brightness(1.08);
    }

    .continue-btn {
      padding: 1rem 1.5rem !important;
      border-radius: 2px !important;
      font-weight: 600 !important;
      text-transform: uppercase;
      letter-spacing: 0.15em;
      font-size: 0.8125rem !important;
      background: transparent !important;
      color: var(--go-gold, #f2ca50) !important;
      border: 1px solid rgba(242, 202, 80, 0.35) !important;
    }

    .continue-btn:hover {
      background: var(--go-gold, #f2ca50) !important;
      color: var(--go-on-gold, #3c2f00) !important;
    }

    /* Support */
    .support-section {
      margin-top: 2rem;
      padding-top: 1.5rem;
      border-top: 1px solid var(--go-outline-variant, #4d4635);
    }

    .support-section p {
      color: var(--go-on-surface-variant, #d0c5af);
      opacity: 0.8;
      font-size: 0.875rem;
      margin: 0;
    }

    .support-section a {
      color: var(--go-gold, #f2ca50);
      font-weight: 600;
      text-decoration: none;
    }

    .support-section a:hover {
      text-decoration: underline;
    }

    mat-divider {
      margin: 0;
      border-top-color: var(--go-outline-variant, #4d4635) !important;
    }

    /* Guest Info */
    .guest-info {
      background: rgba(92, 64, 51, 0.35);
      border: 1px solid rgba(242, 202, 80, 0.2);
      border-radius: 2px;
      padding: 1.5rem;
      margin: 1.5rem 0;
      text-align: center;
    }

    .guest-icon {
      width: 50px;
      height: 50px;
      background: radial-gradient(circle at 50% 40%, rgba(242, 202, 80, 0.2), rgba(242, 202, 80, 0.05) 70%);
      border: 1px solid rgba(242, 202, 80, 0.45);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 1rem;
    }

    .guest-icon i {
      font-size: 1.5rem;
      color: var(--go-gold, #f2ca50);
    }

    .guest-info h4 {
      font-family: var(--go-font-display, Georgia, serif);
      font-size: 1.125rem;
      font-weight: 600;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0 0 0.5rem;
    }

    .guest-info p {
      font-size: 0.875rem;
      color: var(--go-on-surface-variant, #d0c5af);
      margin: 0;
      line-height: 1.5;
    }

    .guest-info strong {
      color: var(--go-gold, #f2ca50);
      font-weight: 700;
    }

    @media (max-width: 480px) {
      .confirmation-card {
        padding: 1.5rem;
      }

      .success-section h1 {
        font-size: 1.5rem;
      }

      .success-icon {
        width: 80px;
        height: 80px;
      }

      .success-icon i {
        font-size: 2.5rem;
      }
    }
  `]
})
export class OrderConfirmationComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  orderId = signal<string>('');
  orderNumber = signal<string>('');
  guestEmail = signal<string>('');
  isGuestOrder = signal<boolean>(false);

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      this.orderId.set(params['orderId'] || '');
      this.orderNumber.set(params['orderNumber'] || '');
      this.guestEmail.set(params['email'] || '');
      this.isGuestOrder.set(params['guest'] === 'true');

      if (!this.orderId() && !this.orderNumber()) {
        // Redirect to shop if no order info
        this.router.navigate(['/shop']);
      }
    });
  }

  viewOrder() {
    if (this.isGuestOrder()) {
      // For guest orders, navigate to track order page
      this.router.navigate(['/shop/track-order']);
    } else if (this.orderId()) {
      this.router.navigate(['/orders', this.orderId()]);
    }
  }
}
