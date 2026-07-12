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
        <mat-card class="confirmation-card">
          <!-- Success Animation -->
          <div class="success-section">
            <div class="success-icon">
              <i class="bi bi-check-lg"></i>
            </div>
            <h1>Order Confirmed!</h1>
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
    .confirmation-page {
      min-height: calc(100vh - 80px);
      background: linear-gradient(135deg, #f5f7fa 0%, #e4e8ec 100%);
      padding: 2rem 1rem;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .confirmation-container {
      max-width: 560px;
      width: 100%;
    }

    .confirmation-card {
      border-radius: 1.5rem !important;
      box-shadow: 0 10px 40px rgba(0, 0, 0, 0.1) !important;
      padding: 2.5rem;
      text-align: center;
    }

    /* Success Section */
    .success-section {
      margin-bottom: 2rem;
    }

    .success-icon {
      width: 100px;
      height: 100px;
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 1.5rem;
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
      color: white;
    }

    .success-section h1 {
      font-size: 2rem;
      font-weight: 800;
      color: #1e293b;
      margin: 0 0 0.5rem;
    }

    .thank-you {
      color: #64748b;
      font-size: 1.125rem;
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
      color: #64748b;
      font-size: 0.9375rem;
    }

    .detail-row .value {
      font-weight: 600;
      color: #1e293b;
    }

    .order-number {
      font-family: 'Roboto Mono', monospace;
      background: #f1f5f9;
      padding: 0.5rem 1rem;
      border-radius: 0.5rem;
      font-size: 1rem;
      color: #3b82f6;
    }

    .order-id {
      font-family: 'Roboto Mono', monospace;
      font-size: 0.75rem;
      color: #94a3b8;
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
      background: #f8fafc;
      border-radius: 0.75rem;
      margin-bottom: 0.75rem;
    }

    .info-item:last-child {
      margin-bottom: 0;
    }

    .info-icon {
      width: 44px;
      height: 44px;
      background: linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%);
      border-radius: 0.75rem;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .info-icon i {
      font-size: 1.25rem;
      color: #3b82f6;
    }

    .info-content h4 {
      font-size: 0.9375rem;
      font-weight: 600;
      color: #1e293b;
      margin: 0 0 0.25rem;
    }

    .info-content p {
      font-size: 0.8125rem;
      color: #64748b;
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
      border-radius: 0.75rem !important;
      font-weight: 600 !important;
    }

    .continue-btn {
      padding: 1rem 1.5rem !important;
      border-radius: 0.75rem !important;
      font-weight: 600 !important;
    }

    /* Support */
    .support-section {
      margin-top: 2rem;
      padding-top: 1.5rem;
      border-top: 1px solid #e2e8f0;
    }

    .support-section p {
      color: #64748b;
      font-size: 0.875rem;
      margin: 0;
    }

    .support-section a {
      color: #3b82f6;
      font-weight: 600;
      text-decoration: none;
    }

    .support-section a:hover {
      text-decoration: underline;
    }

    mat-divider {
      margin: 0;
    }

    /* Guest Info */
    .guest-info {
      background: linear-gradient(135deg, #fef3c7 0%, #fef9c3 100%);
      border-radius: 0.75rem;
      padding: 1.5rem;
      margin: 1.5rem 0;
      text-align: center;
    }

    .guest-icon {
      width: 50px;
      height: 50px;
      background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 1rem;
    }

    .guest-icon i {
      font-size: 1.5rem;
      color: white;
    }

    .guest-info h4 {
      font-size: 1rem;
      font-weight: 600;
      color: #92400e;
      margin: 0 0 0.5rem;
    }

    .guest-info p {
      font-size: 0.875rem;
      color: #a16207;
      margin: 0;
      line-height: 1.5;
    }

    .guest-info strong {
      color: #78350f;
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
