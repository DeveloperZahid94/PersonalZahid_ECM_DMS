import { Component, OnInit, inject, signal, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatStepperModule } from '@angular/material/stepper';
import { CartService } from '../../../core/services/cart.service';
import { OrderService } from '../../../core/services/order.service';
import { AuthService } from '../../../core/services/auth.service';
import { ThemeService } from '../../../core/services/theme.service';
import { PaymentService } from '../../../core/services/payment.service';
import { PromoCodeService } from '../../../core/services/promo-code.service';
import { CheckoutRequest, CheckoutAddress, CheckoutItem, GuestCheckoutRequest } from '../../../core/models/order.model';
import { PaymentModalComponent, PaymentData, PaymentResult } from '../../../shared/components/payment-modal/payment-modal.component';
import { EnabledGateway } from '../../../core/models/payment-gateway.model';
import { ApplyPromoCodeResponse } from '../../../core/models/promo-code.model';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatDividerModule,
    MatCheckboxModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatDialogModule,
    MatStepperModule
  ],
  template: `
    <div class="checkout-page">
      <div class="checkout-container">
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
                <span class="breadcrumb-current">Checkout</span>
              </li>
            </ol>
            <div class="breadcrumb-decoration"></div>
          </div>
        </nav>

        <!-- Page Header -->
        <div class="page-header">
          <span class="page-eyebrow">Gilded Orchard &bull; Secure Checkout</span>
          <h1 class="page-title">Checkout</h1>
          <p class="page-subtitle">Complete your order</p>
        </div>

        @if (cartService.isEmpty()) {
          <!-- Empty Cart -->
          <mat-card class="empty-cart-card">
            <div class="empty-cart-content">
              <div class="empty-icon">
                <i class="bi bi-cart-x"></i>
              </div>
              <h2>Your cart is empty</h2>
              <p>Add some items to your cart before checkout.</p>
              <button mat-flat-button color="primary" [routerLink]="['/shop/products']" class="shop-btn">
                <i class="bi bi-bag me-2"></i>
                Continue Shopping
              </button>
            </div>
          </mat-card>
        } @else {
          <div class="checkout-layout">
            <!-- Checkout Form -->
            <div class="checkout-form-column">
              <!-- Shipping Address -->
              <mat-card class="checkout-card">
                <div class="card-header">
                  <div class="step-number">1</div>
                  <div class="header-text">
                    <span class="card-eyebrow">Delivery Details</span>
                    <h2>Shipping Address</h2>
                  </div>
                </div>

                <form [formGroup]="shippingForm" class="address-form">
                  <div class="form-row">
                    <div class="bs-field full-width">
                      <label class="bs-label" for="co-fullName">Full Name *</label>
                      <div class="input-group">
                        <span class="input-group-text"><i class="bi bi-person"></i></span>
                        <input id="co-fullName" type="text" class="form-control" formControlName="fullName"
                          placeholder="John Doe"
                          [class.is-invalid]="shippingForm.get('fullName')?.invalid && shippingForm.get('fullName')?.touched">
                      </div>
                      <div class="bs-error" *ngIf="shippingForm.get('fullName')?.hasError('required') && shippingForm.get('fullName')?.touched">
                        Full name is required
                      </div>
                    </div>
                  </div>

                  <div class="form-row two-columns">
                    <div class="bs-field">
                      <label class="bs-label" for="co-email">Email *</label>
                      <div class="input-group">
                        <span class="input-group-text"><i class="bi bi-envelope"></i></span>
                        <input id="co-email" type="email" class="form-control" formControlName="email"
                          placeholder="john@example.com"
                          [class.is-invalid]="shippingForm.get('email')?.invalid && shippingForm.get('email')?.touched">
                      </div>
                      <div class="bs-error" *ngIf="shippingForm.get('email')?.hasError('required') && shippingForm.get('email')?.touched">
                        Email is required
                      </div>
                      <div class="bs-error" *ngIf="shippingForm.get('email')?.hasError('email') && shippingForm.get('email')?.touched">
                        Enter a valid email
                      </div>
                    </div>

                    <div class="bs-field">
                      <label class="bs-label" for="co-phone">Phone Number *</label>
                      <div class="input-group">
                        <span class="input-group-text"><i class="bi bi-telephone"></i></span>
                        <input id="co-phone" type="tel" class="form-control" formControlName="phoneNumber"
                          placeholder="+91 98765 43210"
                          [class.is-invalid]="shippingForm.get('phoneNumber')?.invalid && shippingForm.get('phoneNumber')?.touched">
                      </div>
                      <div class="bs-error" *ngIf="shippingForm.get('phoneNumber')?.hasError('required') && shippingForm.get('phoneNumber')?.touched">
                        Phone number is required
                      </div>
                    </div>
                  </div>

                  <div class="form-row">
                    <div class="bs-field full-width">
                      <label class="bs-label" for="co-addr1">Address Line 1 *</label>
                      <div class="input-group">
                        <span class="input-group-text"><i class="bi bi-geo-alt"></i></span>
                        <input id="co-addr1" type="text" class="form-control" formControlName="addressLine1"
                          placeholder="123 Main Street"
                          [class.is-invalid]="shippingForm.get('addressLine1')?.invalid && shippingForm.get('addressLine1')?.touched">
                      </div>
                      <div class="bs-error" *ngIf="shippingForm.get('addressLine1')?.hasError('required') && shippingForm.get('addressLine1')?.touched">
                        Address is required
                      </div>
                    </div>
                  </div>

                  <div class="form-row">
                    <div class="bs-field full-width">
                      <label class="bs-label" for="co-addr2">Address Line 2 (Optional)</label>
                      <div class="input-group">
                        <span class="input-group-text"><i class="bi bi-building"></i></span>
                        <input id="co-addr2" type="text" class="form-control" formControlName="addressLine2"
                          placeholder="Apartment, suite, etc.">
                      </div>
                    </div>
                  </div>

                  <div class="form-row three-columns">
                    <div class="bs-field">
                      <label class="bs-label" for="co-city">City *</label>
                      <input id="co-city" type="text" class="form-control" formControlName="city"
                        placeholder="New York"
                        [class.is-invalid]="shippingForm.get('city')?.invalid && shippingForm.get('city')?.touched">
                      <div class="bs-error" *ngIf="shippingForm.get('city')?.hasError('required') && shippingForm.get('city')?.touched">
                        City is required
                      </div>
                    </div>

                    <div class="bs-field">
                      <label class="bs-label" for="co-state">State *</label>
                      <input id="co-state" type="text" class="form-control" formControlName="state"
                        placeholder="NY"
                        [class.is-invalid]="shippingForm.get('state')?.invalid && shippingForm.get('state')?.touched">
                      <div class="bs-error" *ngIf="shippingForm.get('state')?.hasError('required') && shippingForm.get('state')?.touched">
                        State is required
                      </div>
                    </div>

                    <div class="bs-field">
                      <label class="bs-label" for="co-postal">Postal Code *</label>
                      <input id="co-postal" type="text" class="form-control" formControlName="postalCode"
                        placeholder="10001"
                        [class.is-invalid]="shippingForm.get('postalCode')?.invalid && shippingForm.get('postalCode')?.touched">
                      <div class="bs-error" *ngIf="shippingForm.get('postalCode')?.hasError('required') && shippingForm.get('postalCode')?.touched">
                        Postal code is required
                      </div>
                    </div>
                  </div>

                  <div class="form-row">
                    <div class="bs-field full-width">
                      <label class="bs-label" for="co-country">Country</label>
                      <div class="input-group">
                        <span class="input-group-text"><i class="bi bi-globe"></i></span>
                        <select id="co-country" class="form-select" formControlName="country">
                          <option value="India">India</option>
                        </select>
                      </div>
                      <div class="bs-hint">We currently ship within India only.</div>
                    </div>
                  </div>
                </form>
              </mat-card>

              <!-- Payment Method -->
              <mat-card class="checkout-card">
                <div class="card-header">
                  <div class="step-number">2</div>
                  <div class="header-text">
                    <span class="card-eyebrow">How You'll Pay</span>
                    <h2>Payment Method</h2>
                  </div>
                </div>

                <div class="payment-options">
                  @if (showOnlinePayment()) {
                    <div class="payment-option"
                         [class.selected]="selectedPaymentMethod() === 'Card'"
                         (click)="selectedPaymentMethod.set('Card')">
                      <div class="option-radio">
                        <div class="radio-inner" [class.checked]="selectedPaymentMethod() === 'Card'"></div>
                      </div>
                      <div class="option-icon">
                        <i class="bi bi-credit-card"></i>
                      </div>
                      <div class="option-content">
                        <h4>Card / UPI / Net Banking</h4>
                        <p>Pay securely with Credit/Debit Card, UPI, or Net Banking</p>
                      </div>
                      <div class="option-badge recommended">Recommended</div>
                    </div>
                  }

                  @if (showCod()) {
                    <div class="payment-option"
                         [class.selected]="selectedPaymentMethod() === 'COD'"
                         (click)="selectedPaymentMethod.set('COD')">
                      <div class="option-radio">
                        <div class="radio-inner" [class.checked]="selectedPaymentMethod() === 'COD'"></div>
                      </div>
                      <div class="option-icon cod">
                        <i class="bi bi-cash-stack"></i>
                      </div>
                      <div class="option-content">
                        <h4>Cash on Delivery (COD)</h4>
                        <p>Pay with cash when your order is delivered</p>
                      </div>
                    </div>
                  }

                  @if (!showOnlinePayment() && !showCod()) {
                    <div class="cod-notice" style="background: var(--go-surface-container); color: var(--go-error); border: 1px solid var(--go-outline-variant);">
                      <i class="bi bi-exclamation-triangle-fill"></i>
                      <span>No payment methods are currently available. Please contact us to place your order.</span>
                    </div>
                  }
                </div>

                @if (selectedPaymentMethod() === 'COD' && showCod()) {
                  <div class="cod-notice">
                    <i class="bi bi-info-circle"></i>
                    <span>Please keep exact change ready at the time of delivery</span>
                  </div>
                }
              </mat-card>

              <!-- Order Notes -->
              <mat-card class="checkout-card">
                <div class="card-header">
                  <div class="step-number">3</div>
                  <div class="header-text">
                    <span class="card-eyebrow">A Personal Touch</span>
                    <h2>Order Notes (Optional)</h2>
                  </div>
                </div>

                <div class="bs-field full-width">
                  <label class="bs-label" for="co-notes">Special instructions for delivery</label>
                  <textarea id="co-notes" class="form-control" [(ngModel)]="orderNotes" [ngModelOptions]="{ standalone: true }"
                    rows="3" placeholder="Leave at door, call before delivery, etc."></textarea>
                </div>
              </mat-card>

              <!-- Items Review -->
              <mat-card class="checkout-card items-card">
                <div class="card-header">
                  <div class="step-number">4</div>
                  <div class="header-text">
                    <span class="card-eyebrow">Your Selection</span>
                    <h2>Review Items</h2>
                  </div>
                </div>

                <div class="items-list">
                  @for (item of cartService.cartItems(); track item.id) {
                    <div class="checkout-item">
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
                        <h4 class="item-name">{{ item.productName }}</h4>
                        @if (item.size || item.color) {
                          <p class="item-variants">
                            @if (item.size) { <span>Size: {{ item.size }}</span> }
                            @if (item.color) { <span>Color: {{ item.color }}</span> }
                          </p>
                        }
                        <p class="item-qty">Qty: {{ item.quantity }}</p>
                      </div>
                      <div class="item-price">
                        ₹{{ item.subtotal.toFixed(2) }}
                      </div>
                    </div>
                  }
                </div>
              </mat-card>
            </div>

            <!-- Order Summary -->
            <div class="summary-column">
              <mat-card class="summary-card go-heritage-border">
                <div class="summary-header">
                  <i class="bi bi-receipt"></i>
                  <div class="summary-header-text">
                    <span class="summary-eyebrow">Order Summary</span>
                    <h2>The Reserve Ledger</h2>
                  </div>
                </div>

                <mat-divider></mat-divider>

                <div class="summary-content">
                  <div class="summary-row">
                    <span class="label">Subtotal ({{ cartService.totalItems() }} items)</span>
                    <span class="value">₹{{ subtotal().toFixed(2) }}</span>
                  </div>

                  <div class="summary-row">
                    <span class="label">Shipping</span>
                    <span class="value" [class.free]="shippingCost() === 0">
                      @if (shippingCost() === 0) {
                        FREE
                      } @else {
                        ₹{{ shippingCost().toFixed(2) }}
                      }
                    </span>
                  </div>

                  @if (tax() > 0) {
                    @if (isIntraState()) {
                      <div class="summary-row">
                        <span class="label">CGST</span>
                        <span class="value">₹{{ taxBreakdown().cgst.toFixed(2) }}</span>
                      </div>
                      <div class="summary-row">
                        <span class="label">SGST</span>
                        <span class="value">₹{{ taxBreakdown().sgst.toFixed(2) }}</span>
                      </div>
                    } @else {
                      <div class="summary-row">
                        <span class="label">
                          IGST
                          @if (!shippingState()) {
                            <small class="text-muted ms-1">(estimated)</small>
                          }
                        </span>
                        <span class="value">₹{{ taxBreakdown().igst.toFixed(2) }}</span>
                      </div>
                    }
                  } @else {
                    <div class="summary-row">
                      <span class="label">Tax</span>
                      <span class="value">₹0.00</span>
                    </div>
                  }

                  @if (appliedPromo(); as promo) {
                    <div class="summary-row" style="color: var(--go-success);">
                      <span class="label">
                        <i class="bi bi-tag-fill me-1"></i>
                        Promo ({{ promo.code }})
                      </span>
                      <span class="value">-₹{{ promo.discountAmount.toFixed(2) }}</span>
                    </div>
                  }

                  <mat-divider></mat-divider>

                  <div class="summary-total">
                    <span class="total-label">Total</span>
                    <span class="total-value">₹{{ total().toFixed(2) }}</span>
                  </div>

                  <!-- Promo code input (only when SuperAdmin has enabled the system) -->
                  @if (showPromoInput()) {
                    <div class="promo-section" style="margin-top: 1rem; padding-top: 1rem; border-top: 1px dashed var(--go-outline-variant);">
                      @if (!appliedPromo()) {
                        <label class="promo-label" style="display: block; font-size: 0.6875rem; font-weight: 600; color: var(--go-gold); margin-bottom: 0.5rem; text-transform: uppercase; letter-spacing: 0.12em;">
                          <i class="bi bi-tag"></i> Have a promo code?
                        </label>
                        <div style="display: flex; gap: 0.5rem;">
                          <input type="text"
                                 [(ngModel)]="promoInput"
                                 (keyup.enter)="applyPromoCode()"
                                 placeholder="Enter code"
                                 style="flex: 1; padding: 0.6rem 0.85rem; border: 1px solid var(--go-outline-variant); background: var(--go-surface-low); color: var(--go-on-surface); border-radius: 2px; font-size: 0.875rem; text-transform: uppercase; letter-spacing: 0.08em;"
                                 [disabled]="applyingPromo()" />
                          <button type="button"
                                  (click)="applyPromoCode()"
                                  [disabled]="applyingPromo() || !promoInput.trim()"
                                  style="padding: 0 1.15rem; border-radius: 2px; border: 1px solid var(--go-gold); background: var(--go-gold); color: var(--go-on-gold); font-size: 0.72rem; font-weight: 700; cursor: pointer; text-transform: uppercase; letter-spacing: 0.12em;">
                            @if (applyingPromo()) { <span class="spinner-border spinner-border-sm"></span> }
                            @else { Apply }
                          </button>
                        </div>
                        @if (promoError()) {
                          <p style="color: var(--go-error); font-size: 0.78rem; margin: 0.45rem 0 0;">
                            <i class="bi bi-exclamation-circle"></i> {{ promoError() }}
                          </p>
                        }
                      } @else {
                        <div style="display: flex; align-items: center; gap: 0.6rem; padding: 0.6rem 0.85rem; background: rgba(127, 206, 140, 0.08); border: 1px solid var(--go-outline-variant); border-radius: 2px; color: var(--go-success); font-size: 0.85rem;">
                          <i class="bi bi-check-circle-fill"></i>
                          <div style="flex: 1;">
                            <strong>{{ appliedPromo()!.code }}</strong> applied &mdash;
                            <span>{{ appliedPromo()!.message }}</span>
                          </div>
                          <button type="button" (click)="removePromoCode()"
                                  style="background: transparent; border: none; color: var(--go-success); cursor: pointer; padding: 0.2rem 0.4rem;"
                                  title="Remove">
                            <i class="bi bi-x-lg"></i>
                          </button>
                        </div>
                      }
                    </div>
                  }

                  <!-- Free Shipping Progress -->
                  @if (freeShippingThreshold() > 0 && subtotal() < freeShippingThreshold()) {
                    <div class="shipping-progress">
                      <p class="progress-text">
                        Add <strong>₹{{ (freeShippingThreshold() - subtotal()).toFixed(2) }}</strong> more for free shipping
                      </p>
                      <div class="progress-bar">
                        <div class="progress-fill" [style.width.%]="(subtotal() / freeShippingThreshold()) * 100"></div>
                      </div>
                    </div>
                  }

                  <!-- Pay Now / Place Order Button -->
                  <button
                    class="pay-btn"
                    [class.cod-btn]="selectedPaymentMethod() === 'COD'"
                    [disabled]="!shippingForm.valid || processing()"
                    (click)="proceedToPayment()">
                    @if (processing()) {
                      <mat-spinner diameter="20"></mat-spinner>
                      <span>Processing...</span>
                    } @else if (selectedPaymentMethod() === 'COD') {
                      <i class="bi bi-bag-check"></i>
                      <span>Place Order - ₹{{ total().toFixed(2) }}</span>
                    } @else {
                      <i class="bi bi-lock-fill"></i>
                      <span>Pay ₹{{ total().toFixed(2) }}</span>
                    }
                  </button>

                  <!-- Security Info -->
                  <div class="security-info">
                    <div class="security-item">
                      <i class="bi bi-shield-lock"></i>
                      <span>SSL Encrypted</span>
                    </div>
                    <div class="security-item">
                      @if (selectedPaymentMethod() === 'COD') {
                        <i class="bi bi-cash-stack"></i>
                        <span>Pay on Delivery</span>
                      } @else {
                        <i class="bi bi-credit-card"></i>
                        <span>Secure Payment</span>
                      }
                    </div>
                  </div>

                  <!-- Payment Methods -->
                  <div class="payment-methods">
                    <span>We accept:</span>
                    <div class="methods-icons">
                      <i class="bi bi-credit-card-2-front"></i>
                      <i class="bi bi-phone"></i>
                      <i class="bi bi-bank"></i>
                      <i class="bi bi-cash-stack"></i>
                    </div>
                  </div>
                </div>
              </mat-card>

              <!-- Return to Cart -->
              <a [routerLink]="['/shop/cart']" class="back-to-cart">
                <i class="bi bi-arrow-left"></i>
                <span>Return to Cart</span>
              </a>
            </div>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .checkout-page {
      min-height: calc(100vh - 80px);
      background:
        radial-gradient(1200px 600px at 50% -10%, rgba(242, 202, 80, 0.05), transparent 60%),
        var(--go-bg, #0f0f0e);
      color: var(--go-on-surface, #e5e2e1);
      padding: 2.5rem 1rem 3.5rem;
      /* Final safety net: never let a stray wide child (e.g. a Material field
         that fails to shrink) trigger horizontal scroll / mobile zoom-out. */
      overflow-x: hidden;
    }

    .checkout-container {
      max-width: 1200px;
      margin: 0 auto;
      width: 100%;
    }

    /* Modern Breadcrumb */
    .breadcrumb-nav {
      margin-bottom: 2rem;
    }

    .breadcrumb-container {
      position: relative;
      display: inline-flex;
      align-items: center;
      background: var(--go-surface-container, #1a1918);
      backdrop-filter: blur(10px);
      border-radius: 50px;
      padding: 0.625rem 1.25rem;
      box-shadow: 0 1px 0 rgba(242, 202, 80, 0.06) inset;
      border: 1px solid var(--go-outline-variant, #4d4635);
      overflow: hidden;
    }

    .breadcrumb-decoration {
      position: absolute;
      top: 0;
      right: 0;
      width: 60px;
      height: 100%;
      background: linear-gradient(90deg, transparent 0%, rgba(242, 202, 80, 0.06) 100%);
      pointer-events: none;
    }

    .breadcrumb-modern {
      display: flex;
      align-items: center;
      gap: 0;
      margin: 0;
      padding: 0;
      list-style: none;
      position: relative;
      z-index: 1;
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
      text-transform: uppercase;
      letter-spacing: 0.08em;
      padding: 0.25rem 0.5rem;
      border-radius: 4px;
      transition: all 0.2s ease;
    }

    .breadcrumb-link i {
      font-size: 0.875rem;
      transition: transform 0.2s ease;
    }

    .breadcrumb-link:hover {
      color: var(--go-gold, #f2ca50);
      background: rgba(242, 202, 80, 0.08);
    }

    .breadcrumb-link:hover i {
      transform: scale(1.1);
    }

    .breadcrumb-separator {
      display: flex;
      align-items: center;
      padding: 0 0.25rem;
      color: var(--go-outline-variant, #4d4635);
      font-size: 0.625rem;
    }

    .breadcrumb-item-modern.active .breadcrumb-current {
      display: flex;
      align-items: center;
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      padding: 0.25rem 0.7rem;
      background: var(--go-gold, #f2ca50);
      color: var(--go-on-gold, #3c2f00);
      border-radius: 4px;
      letter-spacing: 0.12em;
    }

    @media (max-width: 640px) {
      .breadcrumb-container {
        padding: 0.5rem 1rem;
      }

      .breadcrumb-link,
      .breadcrumb-item-modern.active .breadcrumb-current {
        font-size: 0.75rem;
      }

      .breadcrumb-link span {
        display: none;
      }

      .breadcrumb-link i {
        font-size: 1rem;
      }
    }

    /* Page Header */
    .page-header {
      margin-bottom: 2.5rem;
      text-align: center;
    }

    .page-eyebrow {
      display: block;
      font-size: 0.6875rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.3em;
      color: var(--go-gold, #f2ca50);
      margin-bottom: 0.9rem;
    }

    .page-title {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-style: italic;
      font-size: 2.6rem;
      font-weight: 600;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0 0 0.5rem;
      letter-spacing: -0.01em;
    }

    .page-subtitle {
      color: var(--go-on-surface-variant, #d0c5af);
      font-style: italic;
      margin: 0;
    }

    /* Empty Cart */
    .empty-cart-card {
      max-width: 480px;
      margin: 4rem auto;
      border-radius: 4px !important;
      background: var(--go-surface-container, #1a1918) !important;
      color: var(--go-on-surface, #e5e2e1) !important;
      border: 1px solid var(--go-outline-variant, #4d4635);
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5) !important;
    }

    .empty-cart-content {
      padding: 3rem 2rem;
      text-align: center;
    }

    .empty-icon {
      width: 100px;
      height: 100px;
      margin: 0 auto 1.5rem;
      background: var(--go-surface-high, #242321);
      border: 1px solid rgba(242, 202, 80, 0.25);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .empty-icon i {
      font-size: 3rem;
      color: var(--go-gold, #f2ca50);
    }

    .empty-cart-content h2 {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-style: italic;
      font-size: 1.6rem;
      font-weight: 600;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0 0 0.5rem;
    }

    .empty-cart-content p {
      color: var(--go-on-surface-variant, #d0c5af);
      margin: 0 0 2rem;
    }

    /* Checkout Layout */
    .checkout-layout {
      display: grid;
      /* minmax(0, ...) lets the column shrink to the viewport instead of being
         forced wider by a child's min-content (Material form-field) — fixes
         the mobile horizontal-overflow where fields ran past the screen edge. */
      grid-template-columns: minmax(0, 1fr);
      gap: 2rem;
      width: 100%;
    }

    @media (min-width: 1024px) {
      .checkout-layout {
        grid-template-columns: minmax(0, 1fr) 400px;
        align-items: start;
      }
    }

    /* Checkout Form Column */
    .checkout-form-column {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
      min-width: 0;
    }

    /* Checkout Card */
    .checkout-card {
      border-radius: 4px !important;
      background: var(--go-surface-container, #1a1918) !important;
      color: var(--go-on-surface, #e5e2e1) !important;
      border: 1px solid var(--go-outline-variant, #4d4635);
      box-shadow: 0 12px 40px rgba(0, 0, 0, 0.4) !important;
      padding: 1.75rem;
      min-width: 0;
    }

    .card-header {
      display: flex;
      align-items: center;
      gap: 1rem;
      margin-bottom: 1.5rem;
      padding-bottom: 1.25rem;
      border-bottom: 1px solid var(--go-hairline, rgba(242, 202, 80, 0.12));
    }

    .header-text {
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
    }

    .card-eyebrow {
      font-size: 0.625rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.22em;
      color: var(--go-gold, #f2ca50);
    }

    .step-number {
      width: 40px;
      height: 40px;
      background: transparent;
      color: var(--go-gold, #f2ca50);
      border: 1px solid rgba(242, 202, 80, 0.35);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-weight: 600;
      font-size: 1.05rem;
    }

    .card-header h2 {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-style: italic;
      font-size: 1.4rem;
      font-weight: 600;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0;
    }

    /* Form Styles */
    .address-form {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .form-row {
      display: flex;
      gap: 1rem;
      min-width: 0;
    }

    /* Flex children must allow shrinking below their content width, otherwise
       a Material form-field's intrinsic min-width overflows the row. */
    .form-row > * {
      min-width: 0;
    }

    .form-row.two-columns > * {
      flex: 1;
    }

    .form-row.three-columns > * {
      flex: 1;
    }

    .full-width {
      width: 100%;
      min-width: 0;
      max-width: 100%;
    }

    /* Bootstrap form fields. Unlike Material's MDC field (which carries an
       intrinsic min-width that overflowed narrow viewports), these are plain
       block inputs with border-box sizing, so width:100% always fits the
       column and they collapse cleanly into a single column on mobile. */
    .bs-field {
      display: flex;
      flex-direction: column;
      min-width: 0;
      width: 100%;
      margin-bottom: 0.75rem;
    }

    .bs-label {
      font-size: 0.6875rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      color: var(--go-gold, #f2ca50);
      margin-bottom: 0.45rem;
    }

    /* The input-group is the full-width flex row; keep it on one line. */
    .bs-field .input-group {
      width: 100%;
      min-width: 0;
      max-width: 100%;
      flex-wrap: nowrap;
    }

    /* Standalone fields (no icon addon) fill the column directly. */
    .bs-field > .form-control,
    .bs-field > .form-select {
      width: 100%;
      min-width: 0;
      max-width: 100%;
      box-sizing: border-box;
    }

    /* Inside an input-group the control must use Bootstrap's flex sizing
       (flex:1 1 auto; width:1%) — forcing width:100% here pushes the input
       onto its own line below the icon. min-width:0 lets it still shrink. */
    .bs-field .input-group > .form-control,
    .bs-field .input-group > .form-select {
      flex: 1 1 auto;
      width: 1%;
      min-width: 0;
      box-sizing: border-box;
    }

    .bs-field .input-group-text {
      background: var(--go-surface-high, #242321);
      border-color: var(--go-outline-variant, #4d4635);
      color: var(--go-gold, #f2ca50);
    }

    .bs-field .form-control,
    .bs-field .form-select {
      background-color: var(--go-surface-low, #1c1b1b);
      border-color: var(--go-outline-variant, #4d4635);
      color: var(--go-on-surface, #e5e2e1);
      padding: 0.65rem 0.85rem;
      font-size: 0.9375rem;
    }

    .bs-field .form-control::placeholder {
      color: var(--go-on-surface-faint, rgba(208, 197, 175, 0.6));
    }

    .bs-field .form-control:focus,
    .bs-field .form-select:focus {
      background-color: var(--go-surface-low, #1c1b1b);
      color: var(--go-on-surface, #e5e2e1);
      border-color: var(--go-gold, #f2ca50);
      box-shadow: 0 0 0 0.2rem rgba(242, 202, 80, 0.15);
    }

    /* Keep dark background on autofilled fields (Chrome forces a light fill). */
    .bs-field .form-control:-webkit-autofill,
    .bs-field .form-control:-webkit-autofill:focus {
      -webkit-text-fill-color: var(--go-on-surface, #e5e2e1);
      -webkit-box-shadow: 0 0 0 1000px var(--go-surface-low, #1c1b1b) inset;
      caret-color: var(--go-on-surface, #e5e2e1);
    }

    .bs-field .form-select option {
      background-color: var(--go-surface-low, #1c1b1b);
      color: var(--go-on-surface, #e5e2e1);
    }

    .bs-error {
      color: var(--go-error, #ffb4ab);
      font-size: 0.78rem;
      margin-top: 0.3rem;
    }

    .bs-hint {
      color: var(--go-on-surface-variant, #d0c5af);
      font-size: 0.78rem;
      margin-top: 0.3rem;
    }

    @media (max-width: 640px) {
      .form-row.two-columns,
      .form-row.three-columns {
        flex-direction: column;
        gap: 0.5rem;
      }
    }

    /* Items Card */
    .items-card .items-list {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .checkout-item {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 1rem;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 4px;
    }

    .item-image {
      width: 64px;
      height: 64px;
      border-radius: 2px;
      overflow: hidden;
      flex-shrink: 0;
      border: 1px solid rgba(242, 202, 80, 0.15);
    }

    .item-image img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .image-placeholder {
      width: 100%;
      height: 100%;
      background: var(--go-surface-high, #242321);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--go-on-surface-variant, #d0c5af);
    }

    .item-details {
      flex: 1;
      min-width: 0;
    }

    .item-name {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-size: 1.05rem;
      font-weight: 600;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0 0 0.25rem;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .item-variants {
      font-size: 0.75rem;
      color: var(--go-on-surface-variant, #d0c5af);
      margin: 0 0 0.25rem;
    }

    .item-variants span {
      margin-right: 0.75rem;
    }

    .item-qty {
      font-size: 0.75rem;
      color: var(--go-on-surface-faint, rgba(208, 197, 175, 0.6));
      margin: 0;
    }

    .item-price {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-size: 1.05rem;
      font-weight: 600;
      color: var(--go-gold, #f2ca50);
      flex-shrink: 0;
      white-space: nowrap;
    }

    /* Summary Column */
    .summary-column {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    @media (min-width: 1024px) {
      .summary-column {
        position: sticky;
        top: 100px;
      }
    }

    .summary-card {
      border-radius: 4px !important;
      background: var(--go-surface-container, #1a1918) !important;
      color: var(--go-on-surface, #e5e2e1) !important;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5) !important;
      overflow: hidden;
    }

    .summary-header {
      display: flex;
      align-items: center;
      gap: 0.85rem;
      padding: 1.4rem 1.5rem;
      background: var(--go-surface-lowest, #080807);
      color: var(--go-on-surface, #e5e2e1);
      border-bottom: 1px solid var(--go-hairline, rgba(242, 202, 80, 0.12));
    }

    .summary-header i {
      font-size: 1.4rem;
      color: var(--go-gold, #f2ca50);
    }

    .summary-header-text {
      display: flex;
      flex-direction: column;
      gap: 0.1rem;
    }

    .summary-eyebrow {
      font-size: 0.6rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.24em;
      color: var(--go-gold, #f2ca50);
    }

    .summary-header h2 {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-style: italic;
      font-size: 1.35rem;
      font-weight: 600;
      margin: 0;
      color: var(--go-on-surface, #e5e2e1);
    }

    .summary-content {
      padding: 1.5rem;
    }

    .summary-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.75rem 0;
    }

    .summary-row .label {
      color: var(--go-on-surface-variant, #d0c5af);
      font-size: 0.9375rem;
    }

    .summary-row .value {
      font-weight: 600;
      color: var(--go-on-surface, #e5e2e1);
    }

    .summary-row .value.free {
      color: var(--go-success, #7fce8c);
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    mat-divider {
      margin: 0.5rem 0;
      border-top-color: var(--go-hairline, rgba(242, 202, 80, 0.12)) !important;
    }

    .summary-total {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem 0;
    }

    .total-label {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-style: italic;
      font-size: 1.3rem;
      font-weight: 600;
      color: var(--go-on-surface, #e5e2e1);
    }

    .total-value {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-size: 1.7rem;
      font-weight: 700;
      color: var(--go-gold, #f2ca50);
    }

    /* Shipping Progress */
    .shipping-progress {
      padding: 1rem;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 4px;
      margin-bottom: 1rem;
    }

    .progress-text {
      font-size: 0.8125rem;
      color: var(--go-on-surface-variant, #d0c5af);
      margin: 0 0 0.5rem;
    }

    .progress-text strong {
      color: var(--go-gold, #f2ca50);
    }

    .progress-bar {
      height: 4px;
      background: var(--go-surface-high, #242321);
      border-radius: 2px;
      overflow: hidden;
    }

    .progress-fill {
      height: 100%;
      background: linear-gradient(90deg, var(--go-gold, #f2ca50) 0%, var(--go-gold-container, #d4af37) 100%);
      border-radius: 2px;
      transition: width 0.5s ease;
    }

    /* Pay Button */
    .pay-btn {
      width: 100%;
      margin-top: 0.5rem;
      padding: 1.1rem 1.5rem;
      background: var(--go-gold, #f2ca50);
      color: var(--go-on-gold, #3c2f00);
      border: none;
      border-radius: 2px;
      font-size: 0.8rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.18em;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.6rem;
      transition: all 0.3s ease;
      box-shadow: 0 8px 24px rgba(242, 202, 80, 0.2);
    }

    .pay-btn:hover:not(:disabled) {
      filter: brightness(1.1);
      transform: translateY(-2px);
      box-shadow: 0 10px 30px rgba(242, 202, 80, 0.3);
    }

    .pay-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
      transform: none;
    }

    /* Security Info */
    .security-info {
      display: flex;
      justify-content: center;
      gap: 1.5rem;
      padding: 1rem 0;
      color: var(--go-on-surface-variant, #d0c5af);
      font-size: 0.75rem;
    }

    .security-item {
      display: flex;
      align-items: center;
      gap: 0.375rem;
    }

    .security-item i {
      color: var(--go-gold, #f2ca50);
    }

    /* Payment Methods */
    .payment-methods {
      text-align: center;
      padding-top: 0.5rem;
      font-size: 0.75rem;
      color: var(--go-on-surface-variant, #d0c5af);
    }

    .methods-icons {
      display: flex;
      justify-content: center;
      gap: 0.75rem;
      margin-top: 0.5rem;
      font-size: 1.25rem;
      color: var(--go-outline, #99907c);
    }

    /* Back to Cart */
    .back-to-cart {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      color: var(--go-gold, #f2ca50);
      font-weight: 600;
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      text-decoration: none;
      transition: all 0.2s;
    }

    .back-to-cart:hover {
      color: var(--go-gold-dim, #e9c349);
      gap: 0.75rem;
    }

    /* Spinner */
    ::ng-deep .pay-btn .mat-mdc-progress-spinner circle {
      stroke: var(--go-on-gold, #3c2f00) !important;
    }

    /* Payment Options */
    .payment-options {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .payment-option {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 1rem 1.25rem;
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 4px;
      background: var(--go-surface-low, #1c1b1b);
      cursor: pointer;
      transition: all 0.2s ease;
      position: relative;
    }

    .payment-option:hover {
      border-color: var(--go-outline, #99907c);
      background: var(--go-surface-high, #242321);
    }

    .payment-option.selected {
      border-color: var(--go-gold, #f2ca50);
      background: var(--go-gold-soft, rgba(242, 202, 80, 0.1));
    }

    .option-radio {
      width: 20px;
      height: 20px;
      border: 2px solid var(--go-outline, #99907c);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: all 0.2s ease;
    }

    .payment-option.selected .option-radio {
      border-color: var(--go-gold, #f2ca50);
    }

    .radio-inner {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: transparent;
      transition: all 0.2s ease;
    }

    .radio-inner.checked {
      background: var(--go-gold, #f2ca50);
    }

    .option-icon {
      width: 44px;
      height: 44px;
      border-radius: 2px;
      background: var(--go-surface-high, #242321);
      border: 1px solid rgba(242, 202, 80, 0.25);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .option-icon.cod {
      background: var(--go-surface-high, #242321);
      border-color: rgba(242, 202, 80, 0.25);
    }

    .option-icon i {
      font-size: 1.25rem;
      color: var(--go-gold, #f2ca50);
    }

    .option-content {
      flex: 1;
      min-width: 0;
    }

    .option-content h4 {
      font-size: 0.9375rem;
      font-weight: 600;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0 0 0.25rem;
    }

    .option-content p {
      font-size: 0.8125rem;
      color: var(--go-on-surface-variant, #d0c5af);
      margin: 0;
    }

    .option-badge {
      font-size: 0.625rem;
      font-weight: 600;
      padding: 0.25rem 0.7rem;
      border-radius: 9999px;
      text-transform: uppercase;
      letter-spacing: 0.12em;
    }

    .option-badge.recommended {
      background: var(--go-secondary-container, #5c4033);
      color: var(--go-gold, #f2ca50);
    }

    .cod-notice {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      margin-top: 1rem;
      padding: 0.875rem 1rem;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 4px;
      font-size: 0.8125rem;
      color: var(--go-on-surface-variant, #d0c5af);
    }

    .cod-notice i {
      font-size: 1rem;
      flex-shrink: 0;
      color: var(--go-gold, #f2ca50);
    }

    /* COD Button Style — same gold treatment as the primary Place Order button */
    .pay-btn.cod-btn {
      background: var(--go-gold, #f2ca50);
      color: var(--go-on-gold, #3c2f00);
      box-shadow: 0 8px 24px rgba(242, 202, 80, 0.2);
    }

    .pay-btn.cod-btn:hover:not(:disabled) {
      box-shadow: 0 10px 30px rgba(242, 202, 80, 0.3);
    }

    @media (max-width: 640px) {
      /* Tighter cards so content has more room edge-to-edge on phones. */
      .checkout-card {
        padding: 1.15rem;
      }

      .card-header {
        gap: 0.75rem;
        margin-bottom: 1.15rem;
      }

      /* Keep radio + icon + text on one row; the badge floats top-right so it
         never competes for horizontal space and forces an overflow. */
      .payment-option {
        gap: 0.75rem;
        padding: 0.875rem 1rem;
        padding-top: 1.25rem;
      }

      .option-icon {
        width: 38px;
        height: 38px;
      }

      .option-icon i {
        font-size: 1.1rem;
      }

      .option-badge {
        position: absolute;
        top: 8px;
        right: 10px;
        font-size: 0.625rem;
        padding: 0.15rem 0.5rem;
      }

      .option-content {
        flex: 1;
        min-width: 0;
      }

      .option-content h4 {
        font-size: 0.875rem;
      }

      /* Allow the description to wrap to as many lines as it needs. */
      .option-content p {
        font-size: 0.75rem;
        white-space: normal;
        word-break: break-word;
      }

      .cod-notice {
        font-size: 0.78rem;
        padding: 0.75rem 0.875rem;
      }

      /* Page chrome */
      .checkout-page {
        padding: 1.25rem 0.75rem;
      }

      .page-title {
        font-size: 1.6rem;
      }

      .page-subtitle {
        font-size: 0.9rem;
      }

      .checkout-layout {
        gap: 1.25rem;
      }

      /* Order Summary card */
      .summary-header {
        padding: 1rem 1.15rem;
      }

      .summary-content {
        padding: 1.15rem;
      }

      .summary-row {
        padding: 0.6rem 0;
      }

      .summary-row .label,
      .summary-row .value {
        font-size: 0.875rem;
      }

      .total-value {
        font-size: 1.3rem;
      }

      /* Review Items rows */
      .checkout-item {
        gap: 0.75rem;
        padding: 0.75rem;
      }

      .item-image {
        width: 56px;
        height: 56px;
      }

      .item-name {
        font-size: 0.875rem;
      }
    }

    /* Very small phones — drop the item thumbnail to keep text + price readable. */
    @media (max-width: 360px) {
      .item-image {
        display: none;
      }
    }
  `]
})
export class CheckoutComponent implements OnInit {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private snackBar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  cartService = inject(CartService);
  private orderService = inject(OrderService);
  private authService = inject(AuthService);
  private themeService = inject(ThemeService);

  private paymentService = inject(PaymentService);
  private promoCodeService = inject(PromoCodeService);

  processing = signal(false);

  // Promo-code state. `appliedPromo` is the server's response; the discount is
  // applied to the order total and the code is forwarded on submit so the
  // backend can re-validate and persist it on the order row.
  promoInput = '';
  applyingPromo = signal(false);
  appliedPromo = signal<ApplyPromoCodeResponse | null>(null);
  promoError = signal<string | null>(null);
  // Only offer promo entry when the store has promos enabled AND a product in the
  // cart actually has an active code — otherwise we don't show it to the customer.
  showPromoInput = computed(() => this.themeService.theme()?.enablePromoCodes === true && this.cartService.hasActivePromo());
  orderNotes = '';
  selectedPaymentMethod = signal<'Card' | 'COD'>('Card');

  constructor() {
    // If the SuperAdmin has hidden whichever payment method the user currently
    // has selected, flip the selection to the one that's still visible. Runs
    // whenever the flags change (initial theme load, SuperAdmin edits).
    effect(() => {
      const cod = this.showCod();
      const online = this.showOnlinePayment();
      const current = this.selectedPaymentMethod();
      if (current === 'Card' && !online && cod) {
        this.selectedPaymentMethod.set('COD');
      } else if (current === 'COD' && !cod && online) {
        this.selectedPaymentMethod.set('Card');
      }
    });
  }

  // Payment gateways available at checkout (Razorpay etc.). If empty, the
  // online-payment option falls back to the legacy mock modal so checkout
  // doesn't break before a gateway is configured.
  enabledGateways = signal<EnabledGateway[]>([]);
  defaultGateway = computed<EnabledGateway | null>(() => {
    const list = this.enabledGateways();
    if (!list.length) return null;
    return list.find(g => g.isDefault) ?? list[0];
  });

  // Visibility of the two top-level payment methods at checkout, driven by the
  // SuperAdmin toggles on the Payment Gateways page. Defaults to true so
  // existing installs keep their previous behaviour.
  showCod = computed(() => this.themeService.theme()?.allowCod !== false);
  showOnlinePayment = computed(() => this.themeService.theme()?.allowOnlinePayment !== false);

  // Guest checkout mode
  isGuestMode = signal(false);
  isAuthenticated = computed(() => this.authService.isAuthenticated());

  // Shipping is driven by the global brand settings (admin-editable). The flat
  // rate and the free-shipping threshold come from /brand/theme; a threshold of
  // 0 disables free shipping. Fall back to sane defaults if the theme is absent.
  shippingRate = computed(() => this.themeService.theme()?.shippingCharge ?? 50);
  freeShippingThreshold = computed(() => this.themeService.theme()?.freeShippingThreshold ?? 500);

  // Reactive shipping state — synced from shippingForm.value.state in ngOnInit
  shippingState = signal<string>('');

  subtotal = computed(() => this.cartService.totalAmount());
  shippingCost = computed(() => {
    const threshold = this.freeShippingThreshold();
    return (threshold > 0 && this.subtotal() >= threshold) ? 0 : this.shippingRate();
  });

  // GST: intra-state when shipping state matches merchant home state, else inter-state
  isIntraState = computed(() => {
    const ship = (this.shippingState() || '').trim().toLowerCase();
    const merchant = (this.themeService.theme()?.merchantState || '').trim().toLowerCase();
    return ship.length > 0 && merchant.length > 0 && ship === merchant;
  });

  // Per-line GST sum (intra-state -> CGST+SGST split, else IGST)
  taxBreakdown = computed(() => {
    const intra = this.isIntraState();
    let totalTax = 0;
    let cgst = 0;
    let sgst = 0;
    let igst = 0;
    for (const item of this.cartService.cartItems()) {
      if (item.isTaxable === false) continue;
      const rate = Number(item.taxRatePercent ?? 0);
      if (rate <= 0) continue;
      const lineTaxable = Number(item.productPrice) * Number(item.quantity);
      const lineTax = Math.round((lineTaxable * rate / 100) * 100) / 100;
      totalTax += lineTax;
      if (intra) {
        const half = Math.round((lineTax / 2) * 100) / 100;
        cgst += half;
        sgst += lineTax - half;
      } else {
        igst += lineTax;
      }
    }
    return {
      cgst: Math.round(cgst * 100) / 100,
      sgst: Math.round(sgst * 100) / 100,
      igst: Math.round(igst * 100) / 100,
      total: Math.round(totalTax * 100) / 100
    };
  });

  tax = computed(() => this.taxBreakdown().total);
  total = computed(() => {
    const raw = this.subtotal() + this.shippingCost() + this.tax();
    const discount = this.appliedPromo()?.discountAmount ?? 0;
    return Math.max(0, raw - discount);
  });

  shippingForm: FormGroup = this.fb.group({
    fullName: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    phoneNumber: ['', [Validators.required, Validators.minLength(10)]],
    addressLine1: ['', [Validators.required]],
    addressLine2: [''],
    city: ['', [Validators.required]],
    state: ['', [Validators.required]],
    postalCode: ['', [Validators.required]],
    // Locked to India for now (single-country shipping). Disabled so the user
    // can't change it; the value is still read via get('country').value on submit.
    country: [{ value: 'India', disabled: true }, [Validators.required]]
  });

  ngOnInit() {
    // Sync shipping state into a signal so the GST split (CGST+SGST vs IGST) is reactive
    this.shippingState.set(this.shippingForm.get('state')?.value || '');
    this.shippingForm.get('state')?.valueChanges.subscribe(value => {
      this.shippingState.set(value || '');
    });

    // Make sure the brand theme (which carries merchantState) is loaded — this is
    // already loaded on app boot but call again defensively in case it was cleared.
    if (!this.themeService.theme()) {
      this.themeService.initializeTheme().catch(() => {});
    }

    // Promo: detect whether any cart product has an active code, and inherit a
    // code the customer may have already applied on the cart page.
    this.cartService.refreshActivePromo();
    const cartPromo = this.cartService.appliedPromo();
    if (cartPromo && !this.appliedPromo()) {
      this.appliedPromo.set(cartPromo);
    }

    // Check if guest mode is enabled via query param
    this.route.queryParams.subscribe(params => {
      if (params['mode'] === 'guest') {
        this.isGuestMode.set(true);
      }
    });

    // If not authenticated and not in guest mode, redirect to checkout options
    if (!this.authService.isAuthenticated() && !this.isGuestMode()) {
      // Check query param again after a tick (route might not be ready)
      setTimeout(() => {
        const mode = this.route.snapshot.queryParams['mode'];
        if (mode !== 'guest') {
          this.router.navigate(['/shop/checkout-options']);
        }
      }, 0);
    }

    // Load cart if authenticated
    if (this.authService.isAuthenticated()) {
      this.cartService.loadCart().subscribe();
    }

    // Discover which payment gateways the SuperAdmin has enabled. If at least
    // one is enabled, the "Pay" button routes through the real gateway flow;
    // otherwise the mock payment modal is used as a development fallback.
    this.paymentService.listEnabledGateways().subscribe(resp => {
      this.enabledGateways.set(resp?.data || []);
      // Razorpay's checkout.js is tiny but external — preload it so the first
      // "Pay" click feels instant. The promise is cached inside PaymentService.
      if (this.enabledGateways().some(g => g.provider === 'razorpay')) {
        this.paymentService.loadRazorpayScript().subscribe();
      }
    });

    // Pre-fill user info if available
    const user = this.authService.user();
    if (user) {
      this.shippingForm.patchValue({
        fullName: `${user.firstName} ${user.lastName}`,
        email: user.email
      });
    }
  }

  applyPromoCode(): void {
    const code = this.promoInput.trim();
    if (!code) return;

    this.applyingPromo.set(true);
    this.promoError.set(null);

    const items = this.cartService.cartItems().map(i => ({
      productId: i.productId,
      quantity: i.quantity,
      unitPrice: i.productPrice
    }));

    this.promoCodeService.apply({ code, items }).subscribe({
      next: (resp) => {
        this.applyingPromo.set(false);
        if (resp.success && resp.data.valid) {
          this.appliedPromo.set(resp.data);
          this.cartService.appliedPromo.set(resp.data);
          this.promoInput = '';
        } else {
          this.promoError.set(resp.data.message || 'Invalid promo code');
          this.appliedPromo.set(null);
          this.cartService.appliedPromo.set(null);
        }
      },
      error: () => {
        this.applyingPromo.set(false);
        this.promoError.set('Could not apply the code. Try again.');
      }
    });
  }

  removePromoCode(): void {
    this.appliedPromo.set(null);
    this.cartService.appliedPromo.set(null);
    this.promoError.set(null);
    this.promoInput = '';
  }

  proceedToPayment() {
    if (this.shippingForm.invalid) {
      this.shippingForm.markAllAsTouched();
      this.snackBar.open('Please fill in all required fields', 'Close', {
        duration: 3000,
        horizontalPosition: 'end',
        verticalPosition: 'top'
      });
      return;
    }

    // Refuse if the SuperAdmin has disabled both payment modes — checkout
    // has nothing to offer and the UI shows the "no methods available" banner.
    if (!this.showCod() && !this.showOnlinePayment()) {
      this.snackBar.open('No payment methods are available right now.', 'Close', { duration: 4000 });
      return;
    }

    // If COD is selected, create order directly without payment modal
    if (this.selectedPaymentMethod() === 'COD') {
      this.createOrder(undefined, 'COD');
      return;
    }

    // Online payment — route through a configured gateway if one exists.
    // Falls back to the legacy mock modal only when no gateway is configured,
    // which makes local dev usable before the SuperAdmin adds Razorpay keys.
    const gateway = this.defaultGateway();
    if (gateway) {
      this.payWithGateway(gateway);
      return;
    }

    const paymentData: PaymentData = {
      amount: this.total(),
      customerName: this.shippingForm.get('fullName')?.value,
      customerEmail: this.shippingForm.get('email')?.value,
      customerPhone: this.shippingForm.get('phoneNumber')?.value
    };

    const dialogRef = this.dialog.open(PaymentModalComponent, {
      data: paymentData,
      panelClass: 'payment-dialog',
      maxWidth: '460px',
      width: '95vw',
      disableClose: true
    });

    dialogRef.afterClosed().subscribe((result: PaymentResult) => {
      if (result?.success) {
        this.createOrder(result.paymentId!, 'Card');
      }
    });
  }

  /**
   * Real-money path: ask the backend to create an order on the gateway, open
   * the gateway's hosted checkout, and on success verify the signature before
   * letting our own order flow proceed. Only Razorpay is implemented today;
   * other providers will dispatch through a switch on gateway.provider here.
   */
  private payWithGateway(gateway: EnabledGateway): void {
    if (gateway.provider !== 'razorpay') {
      this.snackBar.open(
        `Payments via "${gateway.displayName}" aren't supported yet by this app.`,
        'Close', { duration: 4000 });
      return;
    }

    this.processing.set(true);

    const fullName = this.shippingForm.get('fullName')?.value || '';
    const email    = this.shippingForm.get('email')?.value || '';
    const phone    = this.shippingForm.get('phoneNumber')?.value || '';
    const amount   = this.total();

    this.paymentService.loadRazorpayScript().subscribe(loaded => {
      if (!loaded) {
        this.processing.set(false);
        this.snackBar.open('Could not load Razorpay checkout. Check your connection.', 'Close', { duration: 4000 });
        return;
      }

      this.paymentService.createOrder({
        gatewayId: gateway.id,
        amount,
        currency: 'INR',
        receipt: `cart-${Date.now()}`,
        notes: { customerEmail: email, customerName: fullName }
      }).subscribe({
        next: (resp) => {
          if (!resp.success || !resp.data?.providerOrderId || !resp.data.keyId) {
            this.processing.set(false);
            this.snackBar.open(resp.message || 'Could not start payment. Try again.', 'Close', { duration: 4000 });
            return;
          }

          // Razorpay expects amount in paise. Backend echoes the rupee amount
          // back; we convert here for the checkout SDK.
          const amountPaise = Math.round((resp.data.amount ?? amount) * 100);

          this.paymentService.openRazorpayCheckout({
            key: resp.data.keyId,
            amount: amountPaise,
            currency: resp.data.currency || 'INR',
            order_id: resp.data.providerOrderId,
            name: this.themeService.getBrandName(),
            description: 'Order payment',
            image: this.themeService.getLogoUrl() || undefined,
            prefill: { name: fullName, email, contact: phone },
            theme: { color: '#667eea' },
            modal: {
              ondismiss: () => {
                // User closed the popup. Don't error — they may try again.
                this.processing.set(false);
              }
            },
            handler: (rzpResp) => {
              // Razorpay returned a payment success. We MUST verify the
              // signature server-side before treating it as paid.
              console.log('Razorpay payment handler called with response:', {
                orderId: rzpResp.razorpay_order_id,
                paymentId: rzpResp.razorpay_payment_id,
                signatureLength: rzpResp.razorpay_signature?.length
              });

              this.paymentService.verifyPayment({
                gatewayId: gateway.id,
                providerOrderId: rzpResp.razorpay_order_id,
                providerPaymentId: rzpResp.razorpay_payment_id,
                signature: rzpResp.razorpay_signature
              }).subscribe({
                next: (verify) => {
                  console.log('Payment verification response:', verify);
                  
                  if (verify.success) {
                    console.log('Payment verified successfully. Creating order...');
                    this.createOrder(rzpResp.razorpay_payment_id, 'Card');
                  } else {
                    console.error('Payment verification failed:', verify.message);
                    this.processing.set(false);
                    this.snackBar.open(
                      verify.message || 'Payment could not be verified. Please contact support.',
                      'Close', { duration: 6000 });
                  }
                },
                error: (err) => {
                  console.error('Payment verification error:', err);
                  this.processing.set(false);
                  this.snackBar.open(
                    err?.message || 'Payment verification failed. Please contact support.', 
                    'Close', { duration: 6000 });
                }
              });
            }
          });
        },
        error: (err) => {
          this.processing.set(false);
          this.snackBar.open(err?.error?.message || 'Could not start payment. Try again.', 'Close', { duration: 4000 });
        }
      });
    });
  }

  private createOrder(paymentId: string | undefined, paymentMethod: 'Card' | 'COD') {
    console.log('createOrder called with paymentId:', paymentId, 'paymentMethod:', paymentMethod);
    this.processing.set(true);

    const shippingAddress: CheckoutAddress = {
      fullName: this.shippingForm.get('fullName')?.value,
      phoneNumber: this.shippingForm.get('phoneNumber')?.value,
      addressLine1: this.shippingForm.get('addressLine1')?.value,
      addressLine2: this.shippingForm.get('addressLine2')?.value,
      city: this.shippingForm.get('city')?.value,
      state: this.shippingForm.get('state')?.value,
      postalCode: this.shippingForm.get('postalCode')?.value,
      country: this.shippingForm.get('country')?.value
    };

    const items: CheckoutItem[] = this.cartService.cartItems().map(item => ({
      productId: item.productId,
      productName: item.productName,
      quantity: item.quantity,
      unitPrice: item.productPrice,
      size: item.size ?? undefined,
      color: item.color ?? undefined,
      productImage: item.productImage ?? undefined
    }));

    // Check if this is a guest checkout or authenticated checkout
    console.log('Guest mode:', this.isGuestMode(), 'Authenticated:', this.authService.isAuthenticated());
    
    if (this.isGuestMode() || !this.authService.isAuthenticated()) {
      // Guest checkout
      console.log('Processing guest checkout');
      this.processGuestCheckout(shippingAddress, items, paymentMethod, paymentId);
    } else {
      // Authenticated checkout
      console.log('Processing authenticated checkout');
      this.processAuthenticatedCheckout(shippingAddress, items, paymentMethod, paymentId);
    }
  }

  private processGuestCheckout(
    shippingAddress: CheckoutAddress,
    items: CheckoutItem[],
    paymentMethod: 'Card' | 'COD',
    paymentId?: string
  ) {
    const guestEmail = this.shippingForm.get('email')?.value;
    const guestPhone = this.shippingForm.get('phoneNumber')?.value;

    const guestCheckoutRequest: GuestCheckoutRequest = {
      paymentMethod: paymentMethod,
      shippingAddress: shippingAddress,
      customerNotes: this.orderNotes,
      items: items,
      paymentId: paymentId,
      promoCode: this.appliedPromo()?.code,
      guestEmail: guestEmail,
      guestPhone: guestPhone
    };

    console.log('Sending guest checkout request:', {
      email: guestEmail,
      itemCount: items.length,
      paymentMethod: paymentMethod,
      total: this.total()
    });

    this.orderService.guestCheckout(guestCheckoutRequest).subscribe({
      next: (response) => {
        console.log('Guest checkout response:', response);
        this.processing.set(false);
        
        if (response.success && response.data) {
          console.log('Guest checkout successful. Order ID:', response.data.orderId);
          
          // Clear the guest cart
          this.cartService.clearGuestCart().subscribe({
            next: () => console.log('Guest cart cleared'),
            error: (err) => console.error('Error clearing guest cart:', err)
          });

          // Show success
          this.snackBar.open('Order placed successfully!', 'Close', {
            duration: 5000,
            horizontalPosition: 'end',
            verticalPosition: 'top'
          });

          // Navigate to order confirmation page with guest flag
          console.log('Navigating to order confirmation...');
          this.router.navigate(['/shop/order-confirmation'], {
            queryParams: {
              orderId: response.data.orderId,
              orderNumber: response.data.orderNumber,
              email: guestEmail,
              guest: 'true'
            }
          });
        } else {
          console.error('Guest checkout failed:', response.message);
          this.snackBar.open(response.message || 'Failed to place order', 'Close', {
            duration: 5000,
            horizontalPosition: 'end',
            verticalPosition: 'top'
          });
        }
      },
      error: (error) => {
        console.error('Guest checkout error:', error);
        this.processing.set(false);
        this.snackBar.open(error?.error?.message || error?.message || 'Failed to place order. Please try again.', 'Close', {
          duration: 5000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
      }
    });
  }

  private processAuthenticatedCheckout(
    shippingAddress: CheckoutAddress,
    items: CheckoutItem[],
    paymentMethod: 'Card' | 'COD',
    paymentId?: string
  ) {
    const userId = this.authService.getUserId();
    if (!userId) {
      this.processing.set(false);
      this.snackBar.open('Please login to complete your order', 'Close', { duration: 3000 });
      this.router.navigate(['/auth/login']);
      return;
    }

    const checkoutRequest: CheckoutRequest = {
      userId: userId,
      paymentMethod: paymentMethod,
      shippingAddress: shippingAddress,
      customerNotes: this.orderNotes,
      items: items,
      paymentId: paymentId,
      promoCode: this.appliedPromo()?.code
    };

    console.log('Sending authenticated checkout request:', {
      userId: userId,
      itemCount: items.length,
      paymentMethod: paymentMethod,
      total: this.total()
    });

    this.orderService.checkout(checkoutRequest).subscribe({
      next: (response) => {
        console.log('Authenticated checkout response:', response);
        this.processing.set(false);
        
        if (response.success && response.data) {
          console.log('Checkout successful. Order ID:', response.data.orderId);
          
          // Clear the cart
          this.cartService.clearCart().subscribe({
            next: () => console.log('Cart cleared'),
            error: (err) => console.error('Error clearing cart:', err)
          });

          // Show success and navigate to order confirmation
          this.snackBar.open('Order placed successfully!', 'View Order', {
            duration: 5000,
            horizontalPosition: 'end',
            verticalPosition: 'top'
          }).onAction().subscribe(() => {
            this.router.navigate(['/orders', response.data!.orderId]);
          });

          // Navigate to order confirmation page
          console.log('Navigating to order confirmation...');
          this.router.navigate(['/shop/order-confirmation'], {
            queryParams: {
              orderId: response.data.orderId,
              orderNumber: response.data.orderNumber
            }
          });
        } else {
          console.error('Checkout failed:', response.message);
          this.snackBar.open(response.message || 'Failed to place order', 'Close', {
            duration: 5000,
            horizontalPosition: 'end',
            verticalPosition: 'top'
          });
        }
      },
      error: (error) => {
        console.error('Checkout error:', error);
        this.processing.set(false);
        this.snackBar.open(error?.error?.message || error?.message || 'Failed to place order. Please try again.', 'Close', {
          duration: 5000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
      }
    });
  }
}
