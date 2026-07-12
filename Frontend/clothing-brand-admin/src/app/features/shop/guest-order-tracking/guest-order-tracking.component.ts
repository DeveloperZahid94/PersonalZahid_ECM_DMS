import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { OrderService } from '../../../core/services/order.service';
import { ReturnService } from '../../../core/services/return.service';
import { OrderDto } from '../../../core/models/order.model';
import { ReturnEligibility, ReturnEligibleItem } from '../../../core/models/return.model';

@Component({
  selector: 'app-guest-order-tracking',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    ReactiveFormsModule,
    MatSnackBarModule
  ],
  template: `
    <div class="tracking-page">
      <!-- Hero Section -->
      <section class="hero-section">
        <div class="hero-overlay"></div>
        <div class="hero-content">
          <div class="hero-icon">
            <i class="bi bi-truck"></i>
          </div>
          <h1 class="hero-title">Track Your Order</h1>
          <p class="hero-subtitle">Enter your details below to check your order status in real-time</p>
        </div>
      </section>

      <!-- Main Content -->
      <section class="main-section">
        <div class="container">
          <!-- Search Form -->
          @if (!order()) {
            <div class="search-card" [@fadeIn]>
              <div class="card-header">
                <div class="header-icon">
                  <i class="bi bi-search"></i>
                </div>
                <div class="header-text">
                  <h2>Find Your Order</h2>
                  <p>Enter your email address or order number</p>
                </div>
              </div>

              <form [formGroup]="trackingForm" (ngSubmit)="searchOrder()" class="search-form">
                <div class="form-group">
                  <label for="email">
                    <i class="bi bi-envelope"></i>
                    Email Address
                  </label>
                  <div class="input-wrapper" [class.focused]="emailFocused()" [class.error]="trackingForm.get('email')?.hasError('email') && trackingForm.get('email')?.touched">
                    <input
                      type="email"
                      id="email"
                      formControlName="email"
                      placeholder="Enter the email used for your order"
                      (focus)="emailFocused.set(true)"
                      (blur)="emailFocused.set(false)">
                  </div>
                  @if (trackingForm.get('email')?.hasError('email') && trackingForm.get('email')?.touched) {
                    <span class="error-text">Please enter a valid email address</span>
                  }
                </div>

                <div class="divider">
                  <span>or</span>
                </div>

                <div class="form-group">
                  <label for="orderNumber">
                    <i class="bi bi-receipt"></i>
                    Order Number
                  </label>
                  <div class="input-wrapper" [class.focused]="orderFocused()">
                    <input
                      type="text"
                      id="orderNumber"
                      formControlName="orderNumber"
                      placeholder="e.g., ORD-20240115-ABC12345"
                      (focus)="orderFocused.set(true)"
                      (blur)="orderFocused.set(false)">
                  </div>
                </div>

                @if (showValidationError()) {
                  <div class="validation-error">
                    <i class="bi bi-exclamation-triangle"></i>
                    <span>Please enter either your email or order number to continue</span>
                  </div>
                }

                <button type="submit" class="submit-btn" [disabled]="loading()">
                  @if (loading()) {
                    <span class="spinner"></span>
                    <span>Searching...</span>
                  } @else {
                    <i class="bi bi-search"></i>
                    <span>Track My Order</span>
                  }
                </button>
              </form>

              <div class="help-text">
                <i class="bi bi-info-circle"></i>
                <p>Can't find your order? Check your email for the order confirmation, or <a [routerLink]="['/shop/contact']">contact our support team</a>.</p>
              </div>
            </div>
          }

          <!-- Order Result -->
          @if (order()) {
            <div class="order-result">
              <button class="back-btn" (click)="clearOrder()">
                <i class="bi bi-arrow-left"></i>
                <span>Track Another Order</span>
              </button>

              <!-- Order Header Card -->
              <div class="result-card order-header-card">
                <div class="order-header">
                  <div class="order-info">
                    <span class="order-label">Order Number</span>
                    <h2 class="order-number">{{ order()!.orderNumber }}</h2>
                    <p class="order-date">
                      <i class="bi bi-calendar3"></i>
                      Placed on {{ order()!.createdAt | date:'MMMM d, yyyy' }}
                    </p>
                  </div>
                  <div class="status-badge" [class]="getStatusClass(order()!.status)">
                    <i [class]="getStatusIcon(order()!.status)"></i>
                    {{ order()!.status }}
                  </div>
                </div>
              </div>

              <!-- Status Timeline Card -->
              <div class="result-card timeline-card">
                <h3 class="card-title">
                  <i class="bi bi-clock-history"></i>
                  Order Progress
                </h3>
                <div class="timeline">
                  @for (step of timelineSteps; track step.status; let i = $index; let last = $last) {
                    <div class="timeline-step"
                         [class.active]="isStatusReached(step.status)"
                         [class.current]="order()!.status === step.status">
                      <div class="step-indicator">
                        <div class="step-dot">
                          @if (isStatusReached(step.status)) {
                            <i class="bi bi-check"></i>
                          } @else {
                            <span>{{ i + 1 }}</span>
                          }
                        </div>
                        @if (!last) {
                          <div class="step-line" [class.filled]="isStatusReached(timelineSteps[i + 1].status)"></div>
                        }
                      </div>
                      <div class="step-content">
                        <div class="step-icon">
                          <i [class]="step.icon"></i>
                        </div>
                        <div class="step-info">
                          <h4>{{ step.label }}</h4>
                          @if (getStatusDate(step.status)) {
                            <p>{{ getStatusDate(step.status) | date:'MMM d, h:mm a' }}</p>
                          } @else if (isStatusReached(step.status)) {
                            <p>Completed</p>
                          } @else {
                            <p>Pending</p>
                          }
                        </div>
                      </div>
                    </div>
                  }
                </div>
              </div>

              <!-- Order Items Card -->
              <div class="result-card items-card">
                <h3 class="card-title">
                  <i class="bi bi-bag"></i>
                  Order Items ({{ order()!.items.length }})
                </h3>
                <div class="items-list">
                  @for (item of order()!.items; track item.id) {
                    <div class="order-item">
                      <div class="item-image">
                        @if (item.productImage) {
                          <img [src]="item.productImage" [alt]="item.productName">
                        } @else {
                          <div class="image-placeholder">
                            <i class="bi bi-image"></i>
                          </div>
                        }
                      </div>
                      <div class="item-details">
                        <h4>{{ item.productName }}</h4>
                        <p class="item-meta">
                          <span class="qty">Qty: {{ item.quantity }}</span>
                          <span class="unit-price">₹{{ item.unitPrice.toFixed(2) }} each</span>
                        </p>
                      </div>
                      <div class="item-total">
                        ₹{{ item.totalPrice?.toFixed(2) || (item.unitPrice * item.quantity).toFixed(2) }}
                      </div>
                    </div>
                  }
                </div>

                <!-- Order Summary -->
                <div class="order-summary">
                  <div class="summary-row">
                    <span>Subtotal</span>
                    <span>₹{{ order()!.subtotal.toFixed(2) }}</span>
                  </div>
                  <div class="summary-row">
                    <span>Shipping</span>
                    <span>₹{{ order()!.shippingAmount.toFixed(2) }}</span>
                  </div>
                  <div class="summary-row">
                    <span>Tax</span>
                    <span>₹{{ order()!.taxAmount.toFixed(2) }}</span>
                  </div>
                  <div class="summary-row total">
                    <span>Total</span>
                    <span>₹{{ order()!.totalAmount.toFixed(2) }}</span>
                  </div>
                </div>
              </div>

              <!-- Shipping Address Card -->
              @if (order()!.shippingAddress) {
                <div class="result-card address-card">
                  <h3 class="card-title">
                    <i class="bi bi-geo-alt"></i>
                    Shipping Address
                  </h3>
                  <div class="address-content">
                    <p class="address-name">{{ order()!.shippingAddress.fullName }}</p>
                    <p>{{ order()!.shippingAddress.addressLine1 }}</p>
                    @if (order()!.shippingAddress.addressLine2) {
                      <p>{{ order()!.shippingAddress.addressLine2 }}</p>
                    }
                    <p>{{ order()!.shippingAddress.city }}, {{ order()!.shippingAddress.state }} {{ order()!.shippingAddress.postalCode }}</p>
                    <p>{{ order()!.shippingAddress.country }}</p>
                  </div>
                </div>
              }

              <!-- Actions -->
              <div class="order-actions">
                @if (order()!.status === 'Delivered') {
                  <button type="button" class="action-btn primary" (click)="openReturnModal()">
                    <i class="bi bi-arrow-return-left"></i>
                    Request Return
                  </button>
                }
                <a [routerLink]="['/shop/products']" class="action-btn secondary">
                  <i class="bi bi-bag"></i>
                  Continue Shopping
                </a>
                <a [routerLink]="['/shop/contact']" class="action-btn secondary">
                  <i class="bi bi-headset"></i>
                  Need Help?
                </a>
              </div>
            </div>
          }
        </div>
      </section>

      <!-- Guest Return Modal -->
      @if (showReturnModal()) {
        <div class="gr-backdrop" (click)="closeReturnModal()">
          <div class="gr-modal" (click)="$event.stopPropagation()">
            <div class="gr-head">
              <h3>Request a Return</h3>
              <button class="gr-close" (click)="closeReturnModal()"><i class="bi bi-x-lg"></i></button>
            </div>

            <!-- Step 1: confirm email + load returnable items -->
            <div class="gr-field">
              <label>Email used on this order</label>
              <input type="email" [(ngModel)]="returnEmail" placeholder="you@example.com" [disabled]="otpSent()">
            </div>

            @if (!returnEligibility()) {
              <button type="button" class="gr-btn primary" [disabled]="loadingEligibility() || !returnEmail.trim()" (click)="loadReturnItems()">
                {{ loadingEligibility() ? 'Checking...' : 'Continue' }}
              </button>
            }

            @if (returnEligibility() && !returnEligibility()!.isEligible) {
              <p class="gr-error">{{ returnEligibility()!.reason }}</p>
            }

            @if (returnEligibility()?.isEligible) {
              <p class="gr-hint">Select the items to return (within {{ returnEligibility()!.returnWindowDays }} days of delivery).</p>

              <div class="gr-items">
                @for (item of returnableItems(); track item.orderItemId) {
                  <div class="gr-item" [class.selected]="selection[item.orderItemId]?.selected">
                    <label class="gr-check">
                      <input type="checkbox" [checked]="selection[item.orderItemId]?.selected" (change)="toggleItem(item)" [disabled]="otpSent()">
                    </label>
                    <div class="gr-info">
                      <span class="gr-name">{{ item.productName }}</span>
                      <span class="gr-sub">₹{{ item.unitPrice.toFixed(2) }} · returnable: {{ item.returnableQuantity }}</span>
                    </div>
                    @if (selection[item.orderItemId]?.selected) {
                      <select class="gr-qty" [(ngModel)]="selection[item.orderItemId].quantity" [disabled]="otpSent()">
                        @for (q of qtyRange(item.returnableQuantity); track q) {
                          <option [value]="q">{{ q }}</option>
                        }
                      </select>
                    }
                  </div>
                }
              </div>

              <div class="gr-field">
                <label>Reason (optional)</label>
                <textarea rows="2" [(ngModel)]="returnReason" [disabled]="otpSent()" placeholder="Why are you returning these items?"></textarea>
              </div>

              <!-- Step 2: OTP -->
              @if (!otpSent()) {
                <button type="button" class="gr-btn primary" [disabled]="sendingOtp() || !hasSelection()" (click)="sendCode()">
                  {{ sendingOtp() ? 'Sending...' : 'Send verification code' }}
                </button>
              } @else {
                <div class="gr-field">
                  <label>Enter the 6-digit code sent to {{ returnEmail }}</label>
                  <input type="text" maxlength="6" [(ngModel)]="otpCode" placeholder="______" class="gr-otp">
                  <button type="button" class="gr-link" [disabled]="sendingOtp()" (click)="sendCode()">Resend code</button>
                </div>
                <button type="button" class="gr-btn primary" [disabled]="submitting() || otpCode.trim().length < 6" (click)="submitGuestReturn()">
                  {{ submitting() ? 'Submitting...' : 'Submit Return' }}
                </button>
              }
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    /* ---- Guest return modal ---- */
    .gr-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.72); backdrop-filter: blur(4px); z-index: 1300; display: flex; align-items: center; justify-content: center; padding: 1rem; }
    .gr-modal { background: var(--go-surface-container, #1a1918); color: var(--go-on-surface, #e5e2e1); border: 1px solid var(--go-outline-variant, #4d4635); border-radius: 4px; width: 100%; max-width: 520px; max-height: 90vh; overflow-y: auto; padding: 1.75rem; box-shadow: 0 30px 80px rgba(0,0,0,0.6); }
    .gr-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 1.25rem; padding-bottom: 1rem; border-bottom: 1px solid var(--go-outline-variant, #4d4635); }
    .gr-head h3 { margin: 0; font-family: var(--go-font-display, 'Playfair Display', Georgia, serif); font-style: italic; font-size: 1.5rem; font-weight: 600; color: var(--go-on-surface, #e5e2e1); }
    .gr-close { background: none; border: none; font-size: 1.1rem; cursor: pointer; color: var(--go-on-surface-variant, #d0c5af); transition: color 0.3s ease; }
    .gr-close:hover { color: var(--go-gold, #f2ca50); }
    .gr-field { display: flex; flex-direction: column; gap: 0.5rem; margin-bottom: 1.25rem; }
    .gr-field label { font-size: 0.6875rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.12em; color: var(--go-gold, #f2ca50); }
    .gr-field input, .gr-field textarea { border: none; border-bottom: 1px solid var(--go-outline-variant, #4d4635); border-radius: 0; padding: 0.6rem 0; background: transparent; color: var(--go-on-surface, #e5e2e1); font-family: inherit; transition: border-color 0.3s ease; }
    .gr-field input:focus, .gr-field textarea:focus { outline: none; border-bottom-color: var(--go-gold, #f2ca50); }
    .gr-field input::placeholder, .gr-field textarea::placeholder { color: var(--go-on-surface-faint, rgba(208,197,175,.4)); }
    .gr-field input:disabled, .gr-field textarea:disabled { opacity: 0.5; }
    .gr-otp { letter-spacing: 6px; font-size: 1.25rem; text-align: center; }
    .gr-hint { color: var(--go-on-surface-variant, #d0c5af); font-size: 0.875rem; margin-bottom: 0.75rem; font-style: italic; }
    .gr-error { color: var(--go-error, #ffb4ab); font-size: 0.9rem; margin: 0.5rem 0; }
    .gr-items { display: flex; flex-direction: column; gap: 0.5rem; margin-bottom: 1rem; }
    .gr-item { display: flex; align-items: center; gap: 0.75rem; border: 1px solid var(--go-outline-variant, #4d4635); border-radius: 2px; padding: 0.6rem 0.75rem; background: var(--go-surface-low, #1c1b1b); transition: all 0.3s ease; }
    .gr-item.selected { border-color: var(--go-gold, #f2ca50); background: var(--go-gold-soft, rgba(242,202,80,.1)); }
    .gr-info { display: flex; flex-direction: column; flex: 1; }
    .gr-name { font-weight: 600; color: var(--go-on-surface, #e5e2e1); }
    .gr-sub { font-size: 0.8rem; color: var(--go-on-surface-variant, #d0c5af); }
    .gr-qty { padding: 0.25rem 0.5rem; border: 1px solid var(--go-outline-variant, #4d4635); border-radius: 2px; background: var(--go-surface-container, #1a1918); color: var(--go-on-surface, #e5e2e1); }
    .gr-btn { width: 100%; border: none; border-radius: 2px; padding: 0.85rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.15em; font-size: 0.75rem; cursor: pointer; transition: all 0.3s ease; }
    .gr-btn.primary { background: var(--go-gold, #f2ca50); color: var(--go-on-gold, #3c2f00); }
    .gr-btn.primary:hover:not(:disabled) { filter: brightness(1.1); }
    .gr-btn.primary:disabled { opacity: 0.4; cursor: not-allowed; }
    .gr-link { background: none; border: none; color: var(--go-gold, #f2ca50); cursor: pointer; font-size: 0.8125rem; align-self: flex-start; padding: 0; margin-top: 0.35rem; }

    /* ==========================================
       TRACK ORDER PAGE - MODERN DESIGN
       ========================================== */
    :host {
      --luxury-gold: var(--go-gold, #f2ca50);
      --luxury-gold-light: var(--go-gold-dim, #e9c349);
      --luxury-dark: var(--go-surface-dim, #0c0c0b);
      --luxury-charcoal: var(--go-surface-container, #1a1918);
      --luxury-cream: var(--go-surface-container, #1a1918);
      --luxury-warm-white: var(--go-bg, #0f0f0e);
      --text-primary: var(--go-on-surface, #e5e2e1);
      --text-secondary: var(--go-on-surface-variant, #d0c5af);
      --text-muted: var(--go-on-surface-faint, rgba(208,197,175,.6));
      --border-subtle: var(--go-hairline, rgba(242,202,80,.12));
      --shadow-soft: 0 12px 40px rgba(0, 0, 0, 0.4);
      --shadow-medium: 0 16px 50px rgba(0, 0, 0, 0.5);
      --shadow-luxury: 0 20px 60px rgba(0, 0, 0, 0.55);
      --transition-smooth: cubic-bezier(0.4, 0, 0.2, 1);

      --status-pending: #f59e0b;
      --status-confirmed: #3b82f6;
      --status-processing: #8b5cf6;
      --status-shipped: #ec4899;
      --status-delivered: var(--go-success, #7fce8c);
      --status-cancelled: var(--go-error, #ffb4ab);
    }

    .tracking-page {
      min-height: 100vh;
      background: var(--luxury-warm-white);
      color: var(--text-primary);
    }

    .container {
      max-width: 800px;
      margin: 0 auto;
      padding: 0 1.5rem;
    }

    /* ==========================================
       HERO SECTION
       ========================================== */
    .hero-section {
      position: relative;
      padding: 5rem 1.5rem 4rem;
      background: linear-gradient(135deg, var(--luxury-dark) 0%, var(--luxury-charcoal) 100%);
      text-align: center;
      overflow: hidden;
    }

    .hero-section::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.03'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E");
      opacity: 0.5;
    }

    .hero-overlay {
      position: absolute;
      inset: 0;
      background: radial-gradient(ellipse at center, transparent 0%, rgba(0,0,0,0.3) 100%);
    }

    .hero-content {
      position: relative;
      z-index: 2;
    }

    .hero-icon {
      width: 90px;
      height: 90px;
      margin: 0 auto 1.5rem;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, var(--luxury-gold) 0%, var(--luxury-gold-light) 100%);
      border-radius: 50%;
      box-shadow: 0 10px 40px rgba(242, 202, 80, 0.35);
    }

    .hero-icon i {
      font-size: 2.5rem;
      color: var(--go-on-gold, #3c2f00);
    }

    .hero-title {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-style: italic;
      font-size: clamp(2rem, 6vw, 3rem);
      font-weight: 400;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0 0 0.75rem;
      letter-spacing: -0.02em;
    }

    .hero-subtitle {
      color: var(--go-on-surface-variant, #d0c5af);
      font-size: 1.0625rem;
      margin: 0;
      max-width: 400px;
      margin: 0 auto;
      line-height: 1.6;
      font-style: italic;
    }

    /* ==========================================
       MAIN SECTION
       ========================================== */
    .main-section {
      padding: 3rem 0 5rem;
      margin-top: -2rem;
      position: relative;
      z-index: 10;
    }

    /* ==========================================
       SEARCH CARD
       ========================================== */
    .search-card {
      position: relative;
      background: var(--go-surface-container, #1a1918);
      border-radius: 4px;
      padding: 2.5rem;
      box-shadow: var(--shadow-luxury);
      border: 1px solid rgba(242, 202, 80, 0.2);
      animation: slideUp 0.5s var(--transition-smooth);
    }

    /* Heritage double-frame */
    .search-card::before {
      content: '';
      position: absolute;
      inset: 5px;
      border: 1px solid rgba(242, 202, 80, 0.08);
      border-radius: 2px;
      pointer-events: none;
    }

    @keyframes slideUp {
      from {
        opacity: 0;
        transform: translateY(20px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .card-header {
      display: flex;
      align-items: center;
      gap: 1.25rem;
      margin-bottom: 2rem;
      padding-bottom: 1.5rem;
      border-bottom: 1px solid var(--border-subtle);
    }

    .header-icon {
      width: 56px;
      height: 56px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, var(--luxury-gold) 0%, var(--luxury-gold-light) 100%);
      border-radius: 14px;
      flex-shrink: 0;
    }

    .header-icon i {
      font-size: 1.5rem;
      color: var(--go-on-gold, #3c2f00);
    }

    .header-text h2 {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-style: italic;
      font-size: 1.625rem;
      font-weight: 600;
      color: var(--text-primary);
      margin: 0 0 0.25rem;
    }

    .header-text p {
      font-size: 0.9375rem;
      color: var(--text-muted);
      margin: 0;
    }

    /* Form Styles */
    .search-form {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .form-group label {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.6875rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      color: var(--luxury-gold);
    }

    .form-group label i {
      color: var(--luxury-gold);
      font-size: 1rem;
    }

    .input-wrapper {
      position: relative;
      border: none;
      border-bottom: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 0;
      transition: all 0.3s var(--transition-smooth);
      background: transparent;
    }

    .input-wrapper.focused {
      border-bottom-color: var(--luxury-gold);
      box-shadow: 0 1px 0 0 var(--luxury-gold);
    }

    .input-wrapper.error {
      border-bottom-color: var(--status-cancelled);
    }

    .input-wrapper input {
      width: 100%;
      padding: 0.875rem 0.25rem;
      border: none;
      background: transparent;
      font-size: 1rem;
      color: var(--text-primary);
      outline: none;
    }

    .input-wrapper input::placeholder {
      color: var(--go-on-surface-faint, rgba(208,197,175,.4));
      font-style: italic;
    }

    .error-text {
      font-size: 0.8125rem;
      color: var(--status-cancelled);
      display: flex;
      align-items: center;
      gap: 0.25rem;
    }

    .divider {
      display: flex;
      align-items: center;
      gap: 1rem;
      margin: 0.5rem 0;
    }

    .divider::before,
    .divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: linear-gradient(90deg, transparent, var(--go-outline-variant, #4d4635), transparent);
    }

    .divider span {
      color: var(--text-muted);
      font-size: 0.8125rem;
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: 0.1em;
    }

    .validation-error {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 1rem 1.25rem;
      background: rgba(255, 180, 171, 0.1);
      border: 1px solid rgba(255, 180, 171, 0.35);
      border-radius: 2px;
      color: var(--status-cancelled);
      font-size: 0.9375rem;
    }

    .validation-error i {
      font-size: 1.25rem;
      flex-shrink: 0;
    }

    .submit-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.75rem;
      padding: 1.125rem 2rem;
      background: var(--go-gold, #f2ca50);
      color: var(--go-on-gold, #3c2f00);
      border: none;
      border-radius: 2px;
      font-size: 0.8125rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.18em;
      cursor: pointer;
      transition: all 0.3s var(--transition-smooth);
      margin-top: 0.5rem;
    }

    .submit-btn:hover:not(:disabled) {
      filter: brightness(1.1);
      transform: translateY(-2px);
      box-shadow: 0 10px 30px rgba(242, 202, 80, 0.25);
    }

    .submit-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .spinner {
      width: 20px;
      height: 20px;
      border: 2px solid rgba(60, 47, 0, 0.3);
      border-top-color: var(--go-on-gold, #3c2f00);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .help-text {
      display: flex;
      align-items: flex-start;
      gap: 0.75rem;
      margin-top: 2rem;
      padding-top: 1.5rem;
      border-top: 1px solid var(--border-subtle);
    }

    .help-text i {
      color: var(--luxury-gold);
      font-size: 1.125rem;
      flex-shrink: 0;
      margin-top: 0.125rem;
    }

    .help-text p {
      margin: 0;
      font-size: 0.9375rem;
      color: var(--text-muted);
      line-height: 1.6;
    }

    .help-text a {
      color: var(--luxury-gold);
      text-decoration: none;
      font-weight: 500;
    }

    .help-text a:hover {
      text-decoration: underline;
    }

    /* ==========================================
       ORDER RESULT
       ========================================== */
    .order-result {
      animation: slideUp 0.5s var(--transition-smooth);
    }

    .back-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.75rem 1.25rem;
      background: transparent;
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 2px;
      color: var(--text-secondary);
      font-size: 0.75rem;
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      cursor: pointer;
      margin-bottom: 1.5rem;
      transition: all 0.3s var(--transition-smooth);
    }

    .back-btn:hover {
      background: var(--go-gold-soft, rgba(242,202,80,.1));
      color: var(--luxury-gold);
      border-color: var(--luxury-gold);
    }

    .result-card {
      background: var(--go-surface-container, #1a1918);
      border-radius: 4px;
      padding: 1.75rem;
      margin-bottom: 1.25rem;
      box-shadow: var(--shadow-soft);
      border: 1px solid var(--go-outline-variant, #4d4635);
    }

    .card-title {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-style: italic;
      font-size: 1.375rem;
      font-weight: 600;
      color: var(--text-primary);
      margin: 0 0 1.5rem;
    }

    .card-title i {
      color: var(--luxury-gold);
      font-size: 1.25rem;
    }

    /* Order Header Card */
    .order-header-card {
      position: relative;
      background: var(--go-surface-lowest, #080807);
      border-color: rgba(242, 202, 80, 0.2);
      color: var(--go-on-surface, #e5e2e1);
    }

    .order-header-card::before {
      content: '';
      position: absolute;
      inset: 5px;
      border: 1px solid rgba(242, 202, 80, 0.08);
      border-radius: 2px;
      pointer-events: none;
    }

    .order-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 1rem;
      flex-wrap: wrap;
    }

    .order-label {
      font-size: 0.6875rem;
      text-transform: uppercase;
      letter-spacing: 0.2em;
      color: var(--go-gold, #f2ca50);
    }

    .order-number {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-style: italic;
      font-size: 1.75rem;
      font-weight: 600;
      margin: 0.35rem 0 0.75rem;
      letter-spacing: 0.01em;
      color: var(--go-on-surface, #e5e2e1);
    }

    .order-date {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.9375rem;
      color: var(--go-on-surface-variant, #d0c5af);
      margin: 0;
    }

    .order-date i {
      font-size: 1rem;
    }

    .status-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.625rem 1.25rem;
      border-radius: 50px;
      font-size: 0.8125rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .status-badge i {
      font-size: 0.875rem;
    }

    .status-badge.pending { background: rgba(245, 158, 11, 0.15); color: #f59e0b; }
    .status-badge.confirmed { background: rgba(59, 130, 246, 0.15); color: #60a5fa; }
    .status-badge.processing { background: rgba(139, 92, 246, 0.15); color: #a78bfa; }
    .status-badge.shipped { background: rgba(236, 72, 153, 0.15); color: #f472b6; }
    .status-badge.delivered { background: rgba(16, 185, 129, 0.15); color: #34d399; }
    .status-badge.cancelled { background: rgba(239, 68, 68, 0.15); color: #f87171; }

    /* Timeline */
    .timeline {
      display: flex;
      flex-direction: column;
      gap: 0;
    }

    .timeline-step {
      display: flex;
      gap: 1rem;
      opacity: 0.4;
      transition: opacity 0.3s var(--transition-smooth);
    }

    .timeline-step.active {
      opacity: 1;
    }

    .step-indicator {
      display: flex;
      flex-direction: column;
      align-items: center;
      flex-shrink: 0;
    }

    .step-dot {
      width: 36px;
      height: 36px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--go-surface-high, #242321);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 50%;
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--go-on-surface-faint, rgba(208,197,175,.6));
      transition: all 0.3s var(--transition-smooth);
    }

    .timeline-step.active .step-dot {
      background: var(--luxury-gold);
      border-color: var(--luxury-gold);
      color: var(--go-on-gold, #3c2f00);
    }

    .timeline-step.current .step-dot {
      background: var(--luxury-gold);
      border-color: var(--luxury-gold);
      color: var(--go-on-gold, #3c2f00);
      box-shadow: 0 0 0 4px rgba(242, 202, 80, 0.2);
      animation: pulse 2s infinite;
    }

    @keyframes pulse {
      0%, 100% { box-shadow: 0 0 0 4px rgba(242, 202, 80, 0.2); }
      50% { box-shadow: 0 0 0 8px rgba(242, 202, 80, 0.08); }
    }

    .step-line {
      width: 2px;
      height: 40px;
      background: var(--go-outline-variant, #4d4635);
      margin: 0.5rem 0;
      transition: background 0.3s var(--transition-smooth);
    }

    .step-line.filled {
      background: var(--luxury-gold);
    }

    .step-content {
      display: flex;
      align-items: flex-start;
      gap: 1rem;
      padding-bottom: 1.5rem;
      flex: 1;
    }

    .timeline-step:last-child .step-content {
      padding-bottom: 0;
    }

    .step-icon {
      width: 44px;
      height: 44px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 2px;
      flex-shrink: 0;
    }

    .step-icon i {
      font-size: 1.125rem;
      color: var(--text-muted);
    }

    .timeline-step.active .step-icon {
      background: var(--go-gold-soft, rgba(242,202,80,.1));
      border-color: rgba(242, 202, 80, 0.3);
    }

    .timeline-step.active .step-icon i {
      color: var(--luxury-gold);
    }

    .step-info h4 {
      font-size: 0.9375rem;
      font-weight: 600;
      color: var(--text-primary);
      margin: 0 0 0.25rem;
    }

    .step-info p {
      font-size: 0.8125rem;
      color: var(--text-muted);
      margin: 0;
    }

    /* Items List */
    .items-list {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      margin-bottom: 1.5rem;
    }

    .order-item {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 1rem;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 2px;
    }

    .item-image {
      width: 70px;
      height: 70px;
      border-radius: 2px;
      overflow: hidden;
      flex-shrink: 0;
      background: var(--go-surface-lowest, #080807);
      border: 1px solid rgba(242, 202, 80, 0.1);
    }

    .item-image img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .image-placeholder {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--go-surface-lowest, #080807);
      color: var(--go-on-surface-faint, rgba(208,197,175,.5));
      font-size: 1.5rem;
    }

    .item-details {
      flex: 1;
      min-width: 0;
    }

    .item-details h4 {
      font-size: 0.9375rem;
      font-weight: 600;
      color: var(--text-primary);
      margin: 0 0 0.375rem;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .item-meta {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      margin: 0;
      font-size: 0.8125rem;
      color: var(--text-muted);
    }

    .item-meta .qty {
      font-weight: 500;
    }

    .item-total {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-size: 1.125rem;
      font-weight: 600;
      color: var(--go-gold, #f2ca50);
      white-space: nowrap;
    }

    /* Order Summary */
    .order-summary {
      padding-top: 1.5rem;
      border-top: 1px solid var(--border-subtle);
    }

    .summary-row {
      display: flex;
      justify-content: space-between;
      padding: 0.625rem 0;
      font-size: 0.9375rem;
      color: var(--text-secondary);
    }

    .summary-row.total {
      padding-top: 1rem;
      margin-top: 0.5rem;
      border-top: 1px solid var(--luxury-gold);
      font-size: 1.125rem;
      font-weight: 700;
      color: var(--go-gold, #f2ca50);
    }

    .summary-row.total span:last-child {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
    }

    /* Address Card */
    .address-content {
      background: var(--go-surface-low, #1c1b1b);
      padding: 1.25rem;
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 2px;
    }

    .address-content p {
      margin: 0 0 0.375rem;
      font-size: 0.9375rem;
      color: var(--text-secondary);
      line-height: 1.5;
    }

    .address-content p:last-child {
      margin-bottom: 0;
    }

    .address-name {
      font-weight: 600;
      color: var(--text-primary) !important;
    }

    /* Order Actions */
    .order-actions {
      display: flex;
      gap: 1rem;
      margin-top: 2rem;
    }

    .action-btn {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      padding: 1rem 1.5rem;
      border-radius: 2px;
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.15em;
      text-decoration: none;
      transition: all 0.3s var(--transition-smooth);
    }

    .action-btn.primary {
      background: var(--go-gold, #f2ca50);
      color: var(--go-on-gold, #3c2f00);
    }

    .action-btn.primary:hover {
      filter: brightness(1.1);
      transform: translateY(-2px);
      box-shadow: 0 10px 30px rgba(242, 202, 80, 0.25);
    }

    .action-btn.secondary {
      background: transparent;
      color: var(--text-secondary);
      border: 1px solid var(--go-outline-variant, #4d4635);
    }

    .action-btn.secondary:hover {
      background: var(--go-gold-soft, rgba(242,202,80,.1));
      border-color: var(--luxury-gold);
      color: var(--luxury-gold);
    }

    /* ==========================================
       RESPONSIVE STYLES
       ========================================== */
    @media (max-width: 767px) {
      .hero-section {
        padding: 4rem 1rem 3rem;
      }

      .hero-icon {
        width: 70px;
        height: 70px;
      }

      .hero-icon i {
        font-size: 2rem;
      }

      .main-section {
        padding: 2rem 0 4rem;
      }

      .container {
        padding: 0 1rem;
      }

      .search-card {
        padding: 1.75rem;
        border-radius: 16px;
      }

      .card-header {
        flex-direction: column;
        text-align: center;
        gap: 1rem;
      }

      .header-icon {
        width: 48px;
        height: 48px;
        border-radius: 12px;
      }

      .header-icon i {
        font-size: 1.25rem;
      }

      .result-card {
        padding: 1.5rem;
        border-radius: 14px;
      }

      .order-header {
        flex-direction: column;
        gap: 1rem;
      }

      .order-number {
        font-size: 1.25rem;
      }

      .status-badge {
        align-self: flex-start;
      }

      .timeline-step {
        gap: 0.75rem;
      }

      .step-dot {
        width: 32px;
        height: 32px;
        font-size: 0.75rem;
      }

      .step-line {
        height: 32px;
      }

      .step-icon {
        width: 40px;
        height: 40px;
      }

      .step-icon i {
        font-size: 1rem;
      }

      .step-content {
        gap: 0.75rem;
      }

      .order-item {
        padding: 0.875rem;
      }

      .item-image {
        width: 60px;
        height: 60px;
      }

      .item-details h4 {
        font-size: 0.875rem;
      }

      .item-meta {
        flex-direction: column;
        align-items: flex-start;
        gap: 0.25rem;
      }

      .order-actions {
        flex-direction: column;
      }

      .action-btn {
        justify-content: center;
      }
    }

    @media (max-width: 480px) {
      .hero-section {
        padding: 3rem 1rem 2.5rem;
      }

      .hero-title {
        font-size: 1.75rem;
      }

      .hero-subtitle {
        font-size: 0.9375rem;
      }

      .search-card {
        padding: 1.5rem;
      }

      .header-text h2 {
        font-size: 1.25rem;
      }

      .input-wrapper input {
        padding: 0.875rem 1rem;
        font-size: 0.9375rem;
      }

      .submit-btn {
        padding: 1rem 1.5rem;
        font-size: 0.9375rem;
      }

      .card-title {
        font-size: 1rem;
      }

      .item-image {
        width: 50px;
        height: 50px;
      }

      .item-total {
        font-size: 0.9375rem;
      }
    }
  `]
})
export class GuestOrderTrackingComponent {
  private fb = inject(FormBuilder);
  private snackBar = inject(MatSnackBar);
  private orderService = inject(OrderService);
  private returnService = inject(ReturnService);

  loading = signal(false);
  order = signal<OrderDto | null>(null);
  showValidationError = signal(false);
  emailFocused = signal(false);
  orderFocused = signal(false);

  // ---- Guest return modal ----
  showReturnModal = signal(false);
  returnEmail = '';
  returnReason = '';
  otpCode = '';
  loadingEligibility = signal(false);
  sendingOtp = signal(false);
  submitting = signal(false);
  otpSent = signal(false);
  returnEligibility = signal<ReturnEligibility | null>(null);
  selection: Record<string, { selected: boolean; quantity: number }> = {};

  returnableItems(): ReturnEligibleItem[] {
    return (this.returnEligibility()?.items || []).filter(i => i.returnableQuantity > 0);
  }

  trackingForm: FormGroup = this.fb.group({
    email: ['', [Validators.email]],
    orderNumber: ['']
  });

  timelineSteps = [
    { status: 'Pending', label: 'Order Placed', icon: 'bi bi-clock' },
    { status: 'Confirmed', label: 'Confirmed', icon: 'bi bi-check-circle' },
    { status: 'Processing', label: 'Processing', icon: 'bi bi-gear' },
    { status: 'Shipped', label: 'Shipped', icon: 'bi bi-truck' },
    { status: 'Delivered', label: 'Delivered', icon: 'bi bi-house-check' }
  ];

  private statusOrder = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'];

  searchOrder() {
    const { email, orderNumber } = this.trackingForm.value;

    const hasEmail = email && email.trim().length > 0;
    const hasOrderNumber = orderNumber && orderNumber.trim().length > 0;

    if (!hasEmail && !hasOrderNumber) {
      this.showValidationError.set(true);
      return;
    }

    if (hasEmail && this.trackingForm.get('email')?.hasError('email')) {
      this.trackingForm.markAllAsTouched();
      return;
    }

    this.showValidationError.set(false);
    this.loading.set(true);

    this.orderService.lookupGuestOrder({
      email: hasEmail ? email.trim() : null,
      orderNumber: hasOrderNumber ? orderNumber.trim() : null
    }).subscribe({
      next: (response) => {
        this.loading.set(false);
        if (response.success && response.data) {
          this.order.set(response.data);
        } else {
          this.snackBar.open('Order not found. Please check your details and try again.', 'Close', {
            duration: 5000,
            horizontalPosition: 'center',
            verticalPosition: 'top'
          });
        }
      },
      error: (error) => {
        this.loading.set(false);
        this.snackBar.open(error.error?.message || 'Order not found. Please check your details.', 'Close', {
          duration: 5000,
          horizontalPosition: 'center',
          verticalPosition: 'top'
        });
      }
    });
  }

  clearOrder() {
    this.order.set(null);
    this.trackingForm.reset();
    this.showValidationError.set(false);
  }

  // ---- Guest return flow -------------------------------------------

  private toast(message: string) {
    this.snackBar.open(message, 'Close', { duration: 4000, horizontalPosition: 'center', verticalPosition: 'top' });
  }

  openReturnModal() {
    // Prefill the email from the lookup form if they searched by email.
    this.returnEmail = (this.trackingForm.value.email || '').trim();
    this.returnReason = '';
    this.otpCode = '';
    this.otpSent.set(false);
    this.returnEligibility.set(null);
    this.selection = {};
    this.showReturnModal.set(true);
  }

  closeReturnModal() {
    this.showReturnModal.set(false);
  }

  qtyRange(max: number): number[] {
    return Array.from({ length: Math.max(0, max) }, (_, i) => i + 1);
  }

  loadReturnItems() {
    const orderNumber = this.order()?.orderNumber;
    if (!orderNumber || !this.returnEmail.trim()) return;
    this.loadingEligibility.set(true);
    this.returnService.getGuestEligibility(orderNumber, this.returnEmail.trim()).subscribe({
      next: (elig) => {
        this.loadingEligibility.set(false);
        this.returnEligibility.set(elig);
        if (elig.isEligible) {
          for (const item of this.returnableItems()) {
            this.selection[item.orderItemId] = { selected: false, quantity: 1 };
          }
        }
      },
      error: (err) => {
        this.loadingEligibility.set(false);
        this.toast(err?.error?.message || 'Could not check this order. Please verify the email.');
      }
    });
  }

  toggleItem(item: ReturnEligibleItem) {
    const cur = this.selection[item.orderItemId] ?? { selected: false, quantity: 1 };
    this.selection[item.orderItemId] = { ...cur, selected: !cur.selected };
  }

  hasSelection(): boolean {
    return Object.values(this.selection).some(s => s.selected && Number(s.quantity) > 0);
  }

  sendCode() {
    const orderNumber = this.order()?.orderNumber;
    if (!orderNumber || !this.hasSelection()) return;
    this.sendingOtp.set(true);
    this.returnService.requestGuestOtp(orderNumber, this.returnEmail.trim()).subscribe({
      next: (res) => {
        this.sendingOtp.set(false);
        if (res.success) {
          this.otpSent.set(true);
          this.toast('Verification code sent to your email.');
        } else {
          this.toast(res.message || 'Could not send verification code.');
        }
      },
      error: (err) => {
        this.sendingOtp.set(false);
        this.toast(err?.error?.message || 'Could not send verification code.');
      }
    });
  }

  submitGuestReturn() {
    const orderNumber = this.order()?.orderNumber;
    if (!orderNumber) return;
    const items = Object.entries(this.selection)
      .filter(([, s]) => s.selected && Number(s.quantity) > 0)
      .map(([orderItemId, s]) => ({ orderItemId, quantity: Number(s.quantity) }));
    if (items.length === 0) return;

    this.submitting.set(true);
    this.returnService.createGuestReturn({
      orderNumber,
      email: this.returnEmail.trim(),
      otp: this.otpCode.trim(),
      reason: this.returnReason?.trim() || undefined,
      items
    }).subscribe({
      next: (res) => {
        this.submitting.set(false);
        if (res.success) {
          this.showReturnModal.set(false);
          this.toast('Your return request has been submitted. We will email you with updates.');
        } else {
          this.toast(res.message || 'Could not submit the return.');
        }
      },
      error: (err) => {
        this.submitting.set(false);
        this.toast(err?.error?.message || 'Could not submit the return. Please try again.');
      }
    });
  }

  getStatusClass(status: string): string {
    return status.toLowerCase();
  }

  getStatusIcon(status: string): string {
    const icons: Record<string, string> = {
      'Pending': 'bi bi-clock',
      'Confirmed': 'bi bi-check-circle',
      'Processing': 'bi bi-gear',
      'Shipped': 'bi bi-truck',
      'Delivered': 'bi bi-house-check',
      'Cancelled': 'bi bi-x-circle'
    };
    return icons[status] || 'bi bi-circle';
  }

  isStatusReached(status: string): boolean {
    const currentIndex = this.statusOrder.indexOf(this.order()?.status || '');
    const statusIndex = this.statusOrder.indexOf(status);
    return statusIndex <= currentIndex;
  }

  getStatusDate(status: string): string | null {
    const order = this.order();
    if (!order) return null;

    const dateMap: Record<string, string | undefined> = {
      'Pending': order.createdAt,
      'Confirmed': order.confirmedAt,
      'Processing': order.processingAt,
      'Shipped': order.shippedAt,
      'Delivered': order.deliveredAt
    };

    return dateMap[status] || null;
  }
}
