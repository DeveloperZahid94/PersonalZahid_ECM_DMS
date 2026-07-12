import { Component, inject, OnInit, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { CartService } from '../../../core/services/cart.service';
import { AuthService } from '../../../core/services/auth.service';
import { PromoCodeService } from '../../../core/services/promo-code.service';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatDividerModule,
    MatInputModule,
    MatFormFieldModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="cart-page">
      <div class="cart-container">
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
              <li class="breadcrumb-item-modern active">
                <span class="breadcrumb-current">Shopping Cart</span>
              </li>
            </ol>
            <div class="breadcrumb-decoration"></div>
          </div>
        </nav>

        <!-- Page Header -->
        <div class="page-header">
          <div class="header-content">
            <h1 class="page-title">Shopping Cart</h1>
            <p class="page-subtitle">
              @if (cartService.totalItems() > 0) {
                {{ cartService.totalItems() }} {{ cartService.totalItems() === 1 ? 'item' : 'items' }} in your cart
              } @else {
                Your cart is empty
              }
            </p>
          </div>
          @if (!cartService.isEmpty()) {
            <button class="clear-cart-btn" (click)="clearCart()">
              <i class="bi bi-trash3"></i>
              <span>Clear All</span>
            </button>
          }
        </div>

        @if (cartService.isEmpty()) {
          <!-- Empty Cart State -->
          <mat-card class="empty-cart-card">
            <div class="empty-cart-content">
              <div class="empty-icon">
                <i class="bi bi-cart-x"></i>
              </div>
              <h2>Your cart is empty</h2>
              <p>Looks like you haven't added anything to your cart yet.</p>
              <button mat-flat-button color="primary" [routerLink]="['/shop/products']" class="shop-btn">
                <i class="bi bi-bag me-2"></i>
                Start Shopping
              </button>
            </div>
          </mat-card>
        } @else {
          <div class="cart-layout">
            <!-- Cart Items Column -->
            <div class="cart-items-column">
              @for (item of cartService.cartItems(); track item.id; let i = $index) {
                <mat-card class="cart-item-card" [@fadeInUp]="i">
                  <div class="item-content">
                    <!-- Product Image -->
                    <div class="item-image-wrapper">
                      @if (item.productImage) {
                        <img [src]="item.productImage" [alt]="item.productName" class="item-image">
                      } @else {
                        <div class="item-image-placeholder">
                          <i class="bi bi-image"></i>
                        </div>
                      }
                    </div>

                    <!-- Product Details -->
                    <div class="item-details">
                      <div class="item-header">
                        <h3 class="item-name">{{ item.productName }}</h3>
                        <button class="remove-btn" (click)="removeItem(item.id)" title="Remove item">
                          <i class="bi bi-x-lg"></i>
                        </button>
                      </div>

                      @if (item.size || item.color) {
                        <div class="item-variants">
                          @if (item.size) {
                            <span class="variant-badge">
                              <i class="bi bi-rulers"></i>
                              Size: {{ item.size }}
                            </span>
                          }
                          @if (item.color) {
                            <span class="variant-badge">
                              <i class="bi bi-palette"></i>
                              Color: {{ item.color }}
                            </span>
                          }
                        </div>
                      }

                      <p class="item-sku">SKU: {{ item.id.substring(0, 8).toUpperCase() }}</p>

                      <div class="item-footer">
                        <!-- Quantity Controls -->
                        <div class="quantity-controls">
                          <button
                            class="qty-btn"
                            (click)="decrementQuantity(item)"
                            [disabled]="item.quantity <= 1">
                            <i class="bi bi-dash"></i>
                          </button>
                          <span class="qty-value">{{ item.quantity }}</span>
                          <button
                            class="qty-btn"
                            (click)="incrementQuantity(item)"
                            [disabled]="item.quantity >= item.stockAvailable">
                            <i class="bi bi-plus"></i>
                          </button>
                        </div>

                        <!-- Price -->
                        <div class="item-price">
                          <span class="price-total">₹{{ item.subtotal.toFixed(2) }}</span>
                          @if (item.quantity > 1) {
                            <span class="price-unit">₹{{ item.productPrice.toFixed(2) }} each</span>
                          }
                        </div>
                      </div>
                    </div>
                  </div>
                </mat-card>
              }

              <!-- Continue Shopping -->
              <div class="continue-shopping">
                <a [routerLink]="['/shop/products']" class="continue-link">
                  <i class="bi bi-arrow-left"></i>
                  <span>Continue Shopping</span>
                </a>
              </div>
            </div>

            <!-- Order Summary Column -->
            <div class="summary-column">
              <mat-card class="summary-card">
                <div class="summary-header">
                  <i class="bi bi-receipt"></i>
                  <h2>Order Summary</h2>
                </div>

                <mat-divider></mat-divider>

                <div class="summary-content">
                  <!-- Line Items -->
                  <div class="summary-row">
                    <span class="label">Subtotal ({{ cartService.totalItems() }} items)</span>
                    <span class="value">₹{{ subtotal().toFixed(2) }}</span>
                  </div>

                  <div class="summary-row">
                    <span class="label">
                      Shipping
                      <i class="bi bi-info-circle info-icon" title="Standard shipping rates apply"></i>
                    </span>
                    <span class="value" [class.free]="subtotal() >= freeShippingThreshold">
                      @if (subtotal() >= freeShippingThreshold) {
                        FREE
                      } @else {
                        ₹{{ shippingCost().toFixed(2) }}
                      }
                    </span>
                  </div>

                  <div class="summary-row">
                    <span class="label">Estimated GST</span>
                    <span class="value">₹{{ tax().toFixed(2) }}</span>
                  </div>

                  @if (cartService.appliedPromo(); as promo) {
                    <div class="summary-row" style="color:#16a34a;">
                      <span class="label"><i class="bi bi-tag-fill me-1"></i>Promo ({{ promo.code }})</span>
                      <span class="value">-₹{{ promo.discountAmount.toFixed(2) }}</span>
                    </div>
                  }

                  <mat-divider></mat-divider>

                  <!-- Total -->
                  <div class="summary-total">
                    <span class="total-label">Total</span>
                    <span class="total-value">₹{{ total().toFixed(2) }}</span>
                  </div>

                  <!-- Promo Code (only shown when a cart product has an active promo) -->
                  @if (cartService.hasActivePromo()) {
                    <div class="promo-section">
                      @if (!cartService.appliedPromo()) {
                        <label class="promo-label">Have a promo code?</label>
                        <div class="promo-input-group">
                          <input
                            type="text"
                            [(ngModel)]="promoCode"
                            placeholder="Enter code"
                            class="promo-input"
                            [disabled]="applyingPromo()">
                          <button class="promo-btn" (click)="applyPromoCode()" [disabled]="applyingPromo() || !promoCode.trim()">
                            {{ applyingPromo() ? 'Applying...' : 'Apply' }}
                          </button>
                        </div>
                        @if (promoError()) {
                          <p class="promo-error">{{ promoError() }}</p>
                        }
                      } @else {
                        <div class="promo-applied">
                          <i class="bi bi-check-circle-fill"></i>
                          <span><strong>{{ cartService.appliedPromo()!.code }}</strong> — {{ cartService.appliedPromo()!.message }}</span>
                          <button class="promo-remove" (click)="removePromoCode()" title="Remove"><i class="bi bi-x-lg"></i></button>
                        </div>
                      }
                    </div>
                  }

                  <!-- Checkout Button -->
                  <button class="checkout-btn" (click)="proceedToCheckout()">
                    <span>Proceed to Checkout</span>
                    <i class="bi bi-arrow-right"></i>
                  </button>

                  <!-- Secure Badge -->
                  <div class="secure-badge">
                    <i class="bi bi-shield-lock"></i>
                    <span>Secure Checkout</span>
                  </div>

                  <!-- Payment Methods -->
                  <div class="payment-methods">
                    <i class="bi bi-credit-card-2-front"></i>
                    <i class="bi bi-paypal"></i>
                    <i class="bi bi-wallet2"></i>
                    <i class="bi bi-cash-stack"></i>
                  </div>
                </div>
              </mat-card>

              <!-- Free Shipping Banner -->
              @if (subtotal() < freeShippingThreshold) {
                <div class="shipping-banner progress-banner">
                  <div class="banner-icon">
                    <i class="bi bi-truck"></i>
                  </div>
                  <div class="banner-content">
                    <p class="banner-title">Free Shipping</p>
                    <p class="banner-text">
                      Add <strong>₹{{ (freeShippingThreshold - subtotal()).toFixed(2) }}</strong> more for free shipping!
                    </p>
                    <div class="progress-bar">
                      <div class="progress-fill" [style.width.%]="(subtotal() / freeShippingThreshold) * 100"></div>
                    </div>
                  </div>
                </div>
              } @else {
                <div class="shipping-banner success-banner">
                  <div class="banner-icon success">
                    <i class="bi bi-check-circle-fill"></i>
                  </div>
                  <div class="banner-content">
                    <p class="banner-title success">Congratulations!</p>
                    <p class="banner-text">You've qualified for <strong>FREE SHIPPING</strong></p>
                  </div>
                </div>
              }
            </div>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .cart-page {
      min-height: calc(100vh - 80px);
      background: linear-gradient(135deg, #f5f7fa 0%, #e4e8ec 100%);
      padding: 2rem 1rem;
    }

    .cart-container {
      max-width: 1200px;
      margin: 0 auto;
    }

    /* Modern Breadcrumb */
    .breadcrumb-nav {
      margin-bottom: 2rem;
    }

    .breadcrumb-container {
      position: relative;
      display: inline-flex;
      align-items: center;
      background: linear-gradient(135deg, rgba(255, 255, 255, 0.95) 0%, rgba(249, 250, 251, 0.9) 100%);
      backdrop-filter: blur(10px);
      border-radius: 50px;
      padding: 0.625rem 1.25rem;
      box-shadow:
        0 1px 3px rgba(0, 0, 0, 0.05),
        0 4px 12px rgba(0, 0, 0, 0.03),
        inset 0 1px 0 rgba(255, 255, 255, 0.8);
      border: 1px solid rgba(229, 231, 235, 0.8);
      overflow: hidden;
    }

    .breadcrumb-decoration {
      position: absolute;
      top: 0;
      right: 0;
      width: 60px;
      height: 100%;
      background: linear-gradient(90deg, transparent 0%, rgba(59, 130, 246, 0.05) 100%);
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
      color: #6b7280;
      text-decoration: none;
      font-size: 0.8125rem;
      font-weight: 500;
      padding: 0.25rem 0.5rem;
      border-radius: 6px;
      transition: all 0.2s ease;
    }

    .breadcrumb-link i {
      font-size: 0.875rem;
      transition: transform 0.2s ease;
    }

    .breadcrumb-link:hover {
      color: #3b82f6;
      background: rgba(59, 130, 246, 0.08);
    }

    .breadcrumb-link:hover i {
      transform: scale(1.1);
    }

    .breadcrumb-separator {
      display: flex;
      align-items: center;
      padding: 0 0.25rem;
      color: #d1d5db;
      font-size: 0.625rem;
    }

    .breadcrumb-item-modern.active .breadcrumb-current {
      display: flex;
      align-items: center;
      font-size: 0.8125rem;
      font-weight: 600;
      padding: 0.25rem 0.625rem;
      background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
      color: white;
      border-radius: 6px;
      letter-spacing: 0.01em;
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
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 2rem;
    }

    .page-title {
      font-size: 2rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 0.5rem;
      letter-spacing: -0.02em;
    }

    .page-subtitle {
      color: #64748b;
      font-size: 0.9375rem;
      margin: 0;
    }

    .clear-cart-btn {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.625rem 1rem;
      background: #fef2f2;
      color: #dc2626;
      border: 1px solid #fecaca;
      border-radius: 0.5rem;
      font-size: 0.875rem;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s;
    }

    .clear-cart-btn:hover {
      background: #fee2e2;
      border-color: #fca5a5;
    }

    /* Empty Cart */
    .empty-cart-card {
      max-width: 480px;
      margin: 4rem auto;
      border-radius: 1.5rem !important;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08) !important;
    }

    .empty-cart-content {
      padding: 3rem 2rem;
      text-align: center;
    }

    .empty-icon {
      width: 100px;
      height: 100px;
      margin: 0 auto 1.5rem;
      background: linear-gradient(135deg, #e0e7ff 0%, #c7d2fe 100%);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .empty-icon i {
      font-size: 3rem;
      color: #6366f1;
    }

    .empty-cart-content h2 {
      font-size: 1.5rem;
      font-weight: 700;
      color: #1e293b;
      margin: 0 0 0.5rem;
    }

    .empty-cart-content p {
      color: #64748b;
      margin: 0 0 2rem;
    }

    .shop-btn {
      padding: 0.875rem 2rem !important;
      border-radius: 0.75rem !important;
      font-weight: 600 !important;
    }

    /* Cart Layout */
    .cart-layout {
      display: grid;
      grid-template-columns: 1fr;
      gap: 2rem;
    }

    /* On mobile, summary comes first */
    .summary-column {
      order: -1;
    }

    .cart-items-column {
      order: 1;
    }

    @media (min-width: 1024px) {
      .cart-layout {
        grid-template-columns: 1fr 380px;
        align-items: start;
      }

      .summary-column {
        order: 1;
      }

      .cart-items-column {
        order: 0;
      }
    }

    /* Cart Items */
    .cart-items-column {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .cart-item-card {
      border-radius: 1rem !important;
      box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06) !important;
      transition: all 0.3s ease !important;
      overflow: hidden;
    }

    .cart-item-card:hover {
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1) !important;
      transform: translateY(-2px);
    }

    .item-content {
      display: flex;
      gap: 1.25rem;
      padding: 1.25rem;
    }

    .item-image-wrapper {
      width: 100px;
      height: 120px;
      border-radius: 0.75rem;
      overflow: hidden;
      flex-shrink: 0;
      background: #f1f5f9;
    }

    @media (min-width: 640px) {
      .item-image-wrapper {
        width: 120px;
        height: 140px;
      }
    }

    .item-image {
      width: 100%;
      height: 100%;
      object-fit: cover;
      transition: transform 0.3s;
    }

    .cart-item-card:hover .item-image {
      transform: scale(1.05);
    }

    .item-image-placeholder {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #94a3b8;
      font-size: 2rem;
    }

    .item-details {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .item-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 1rem;
      margin-bottom: 0.5rem;
    }

    .item-name {
      font-size: 1rem;
      font-weight: 700;
      color: #1e293b;
      margin: 0;
      line-height: 1.3;
    }

    @media (min-width: 640px) {
      .item-name {
        font-size: 1.125rem;
      }
    }

    .remove-btn {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      border: none;
      background: #f1f5f9;
      color: #64748b;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
      flex-shrink: 0;
    }

    .remove-btn:hover {
      background: #fee2e2;
      color: #dc2626;
    }

    .item-variants {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-bottom: 0.5rem;
    }

    .variant-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
      padding: 0.25rem 0.625rem;
      background: #f1f5f9;
      border-radius: 1rem;
      font-size: 0.75rem;
      color: #475569;
    }

    .variant-badge i {
      font-size: 0.75rem;
    }

    .item-sku {
      font-size: 0.75rem;
      color: #94a3b8;
      margin: 0 0 auto;
    }

    .item-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 1rem;
      flex-wrap: wrap;
      gap: 1rem;
    }

    /* Quantity Controls */
    .quantity-controls {
      display: flex;
      align-items: center;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 0.5rem;
      overflow: hidden;
    }

    .qty-btn {
      width: 36px;
      height: 36px;
      border: none;
      background: transparent;
      color: #475569;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
      font-size: 1.125rem;
    }

    .qty-btn:hover:not(:disabled) {
      background: #e2e8f0;
      color: #1e293b;
    }

    .qty-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    .qty-value {
      min-width: 40px;
      text-align: center;
      font-weight: 600;
      color: #1e293b;
      font-size: 0.9375rem;
    }

    /* Item Price */
    .item-price {
      text-align: right;
    }

    .price-total {
      display: block;
      font-size: 1.125rem;
      font-weight: 700;
      color: #1e293b;
    }

    .price-unit {
      font-size: 0.75rem;
      color: #94a3b8;
    }

    /* Continue Shopping */
    .continue-shopping {
      padding-top: 1rem;
    }

    .continue-link {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      color: #3b82f6;
      font-weight: 600;
      font-size: 0.9375rem;
      text-decoration: none;
      transition: all 0.2s;
    }

    .continue-link:hover {
      color: #2563eb;
      gap: 0.75rem;
    }

    /* Summary Card */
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
      border-radius: 1rem !important;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08) !important;
      overflow: hidden;
    }

    .summary-header {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 1.25rem 1.5rem;
      background: linear-gradient(135deg, #1e293b 0%, #334155 100%);
      color: white;
    }

    .summary-header i {
      font-size: 1.25rem;
    }

    .summary-header h2 {
      font-size: 1.125rem;
      font-weight: 700;
      margin: 0;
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
      color: #64748b;
      font-size: 0.9375rem;
      display: flex;
      align-items: center;
      gap: 0.375rem;
    }

    .info-icon {
      font-size: 0.875rem;
      cursor: help;
    }

    .summary-row .value {
      font-weight: 600;
      color: #1e293b;
    }

    .summary-row .value.free {
      color: #16a34a;
      font-weight: 700;
    }

    mat-divider {
      margin: 0.5rem 0;
    }

    .summary-total {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem 0;
    }

    .total-label {
      font-size: 1.125rem;
      font-weight: 700;
      color: #1e293b;
    }

    .total-value {
      font-size: 1.5rem;
      font-weight: 800;
      color: #3b82f6;
    }

    /* Promo Section */
    .promo-section {
      padding: 1rem 0;
    }

    .promo-error {
      margin: 0.5rem 0 0;
      font-size: 0.78rem;
      color: #dc2626;
    }

    .promo-applied {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      padding: 0.6rem 0.85rem;
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      border-radius: 8px;
      color: #047857;
      font-size: 0.85rem;
    }

    .promo-applied span { flex: 1; }

    .promo-remove {
      background: transparent;
      border: none;
      color: #047857;
      cursor: pointer;
      padding: 0.2rem 0.35rem;
    }

    .promo-label {
      display: block;
      font-size: 0.8125rem;
      font-weight: 600;
      color: #64748b;
      margin-bottom: 0.5rem;
    }

    .promo-input-group {
      display: flex;
      gap: 0.5rem;
    }

    .promo-input {
      flex: 1;
      padding: 0.625rem 0.875rem;
      border: 1px solid #e2e8f0;
      border-radius: 0.5rem;
      font-size: 0.9375rem;
      background: #f8fafc;
      transition: all 0.2s;
    }

    .promo-input:focus {
      outline: none;
      border-color: #3b82f6;
      background: white;
      box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
    }

    .promo-btn {
      padding: 0.625rem 1rem;
      background: #f1f5f9;
      border: 1px solid #e2e8f0;
      border-radius: 0.5rem;
      font-weight: 600;
      color: #475569;
      cursor: pointer;
      transition: all 0.2s;
    }

    .promo-btn:hover {
      background: #e2e8f0;
      color: #1e293b;
    }

    /* Checkout Button */
    .checkout-btn {
      width: 100%;
      padding: 1rem 1.5rem;
      margin-top: 1rem;
      background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
      color: white;
      border: none;
      border-radius: 0.75rem;
      font-size: 1rem;
      font-weight: 700;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      transition: all 0.3s ease;
      box-shadow: 0 4px 14px rgba(59, 130, 246, 0.35);
    }

    .checkout-btn:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(59, 130, 246, 0.45);
    }

    .checkout-btn:active {
      transform: translateY(0);
    }

    /* Secure Badge */
    .secure-badge {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      padding: 1rem 0;
      color: #64748b;
      font-size: 0.8125rem;
    }

    .secure-badge i {
      color: #16a34a;
    }

    /* Payment Methods */
    .payment-methods {
      display: flex;
      justify-content: center;
      gap: 1rem;
      padding-top: 0.5rem;
      color: #94a3b8;
      font-size: 1.25rem;
    }

    /* Shipping Banner */
    .shipping-banner {
      display: flex;
      gap: 1rem;
      padding: 1rem;
      border-radius: 0.75rem;
      animation: slideIn 0.3s ease;
    }

    @keyframes slideIn {
      from {
        opacity: 0;
        transform: translateY(10px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .progress-banner {
      background: linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%);
      border: 1px solid #bfdbfe;
    }

    .success-banner {
      background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
      border: 1px solid #bbf7d0;
    }

    .banner-icon {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: white;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      color: #3b82f6;
      font-size: 1.125rem;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
    }

    .banner-icon.success {
      color: #16a34a;
    }

    .banner-content {
      flex: 1;
    }

    .banner-title {
      font-size: 0.8125rem;
      font-weight: 700;
      color: #1d4ed8;
      text-transform: uppercase;
      letter-spacing: 0.025em;
      margin: 0 0 0.25rem;
    }

    .banner-title.success {
      color: #16a34a;
    }

    .banner-text {
      font-size: 0.8125rem;
      color: #475569;
      margin: 0;
    }

    .banner-text strong {
      color: #1e293b;
    }

    .progress-bar {
      height: 4px;
      background: #bfdbfe;
      border-radius: 2px;
      margin-top: 0.75rem;
      overflow: hidden;
    }

    .progress-fill {
      height: 100%;
      background: linear-gradient(90deg, #3b82f6 0%, #2563eb 100%);
      border-radius: 2px;
      transition: width 0.5s ease;
    }

    /* Responsive */
    @media (max-width: 639px) {
      .cart-page {
        padding: 1rem 0.5rem;
      }

      .page-header {
        flex-direction: column;
        gap: 1rem;
      }

      .page-title {
        font-size: 1.5rem;
      }

      .item-content {
        padding: 1rem;
      }

      .item-footer {
        flex-direction: column;
        align-items: flex-start;
      }

      .item-price {
        text-align: left;
        width: 100%;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
    }
  `]
})
export class CartComponent implements OnInit {
  cartService = inject(CartService);
  router = inject(Router);
  private authService = inject(AuthService);
  private promoCodeService = inject(PromoCodeService);

  promoCode = '';
  freeShippingThreshold = 500;
  shippingRate = 12;

  applyingPromo = signal(false);
  promoError = signal<string | null>(null);
  discount = computed(() => this.cartService.appliedPromo()?.discountAmount ?? 0);

  subtotal = computed(() => this.cartService.totalAmount());
  shippingCost = computed(() => this.subtotal() >= this.freeShippingThreshold ? 0 : this.shippingRate);

  // Estimated GST — per-line sum of (price × qty × ratePercent / 100). Cart page
  // doesn't know the shipping state yet, so this is the total tax preview.
  // CGST/SGST vs IGST split is computed on the checkout page once a state is entered.
  tax = computed(() => {
    let total = 0;
    for (const item of this.cartService.cartItems()) {
      if (item.isTaxable === false) continue;
      const rate = Number(item.taxRatePercent ?? 0);
      if (rate <= 0) continue;
      total += Number(item.productPrice) * Number(item.quantity) * rate / 100;
    }
    return Math.round(total * 100) / 100;
  });

  total = computed(() => Math.max(0, this.subtotal() + this.shippingCost() + this.tax() - this.discount()));

  ngOnInit() {
    this.loadCart();
  }

  loadCart() {
    this.cartService.loadCart().subscribe({
      next: (cart) => {
        this.cartService.refreshActivePromo();
      },
      error: (error) => {
        console.error('Error loading cart:', error);
        this.cartService.refreshActivePromo();
      }
    });
  }

  incrementQuantity(item: any) {
    if (item.quantity < item.stockAvailable) {
      this.cartService.updateQuantity(item.id, item.quantity + 1).subscribe({
        next: () => this.loadCart()
      });
    }
  }

  decrementQuantity(item: any) {
    if (item.quantity > 1) {
      this.cartService.updateQuantity(item.id, item.quantity - 1).subscribe({
        next: () => this.loadCart()
      });
    }
  }

  removeItem(itemId: string) {
    this.cartService.removeItem(itemId).subscribe({
      next: () => this.loadCart()
    });
  }

  clearCart() {
    if (confirm('Are you sure you want to clear your cart?')) {
      this.cartService.clearCart().subscribe({
        next: () => this.loadCart()
      });
    }
  }

  applyPromoCode() {
    const code = this.promoCode.trim();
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
          this.cartService.appliedPromo.set(resp.data);
          this.promoCode = '';
        } else {
          this.promoError.set(resp.data.message || 'Invalid promo code');
          this.cartService.appliedPromo.set(null);
        }
      },
      error: () => {
        this.applyingPromo.set(false);
        this.promoError.set('Could not apply the code. Try again.');
      }
    });
  }

  removePromoCode() {
    this.cartService.appliedPromo.set(null);
    this.promoError.set(null);
  }

  proceedToCheckout() {
    // If user is authenticated, go directly to checkout
    // Otherwise, show checkout options (guest/login choice)
    if (this.authService.isAuthenticated()) {
      this.router.navigate(['/shop/checkout']);
    } else {
      this.router.navigate(['/shop/checkout-options']);
    }
  }
}
