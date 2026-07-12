import { Component, OnInit, inject, signal, computed, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatTabsModule } from '@angular/material/tabs';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { OrderService } from '../../../core/services/order.service';
import { ThemeService } from '../../../core/services/theme.service';
import { ReturnService } from '../../../core/services/return.service';
import { OrderDto, ReturnEligibility, ReturnEligibleItem, ReturnRequest } from '../../../core/models';

@Component({
  selector: 'app-order-detail',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatDividerModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    MatTabsModule,
    MatSnackBarModule
  ],
  template: `
    <div class="order-detail-page">
      <div class="order-detail-container">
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
                <a [routerLink]="['/shop/orders']" class="breadcrumb-link">
                  <span>My Orders</span>
                </a>
              </li>
              <li class="breadcrumb-separator">
                <i class="bi bi-chevron-right"></i>
              </li>
              <li class="breadcrumb-item-modern active">
                <span class="breadcrumb-current">{{ order()?.orderNumber || 'Order Details' }}</span>
              </li>
            </ol>
            <div class="breadcrumb-decoration"></div>
          </div>
        </nav>

        <!-- Loading State -->
        @if (isLoading()) {
          <div class="loading-state">
            <mat-spinner diameter="48"></mat-spinner>
            <p>Loading order details...</p>
          </div>
        }

        <!-- Error State -->
        @if (error() && !isLoading()) {
          <mat-card class="error-card">
            <div class="error-content">
              <div class="error-icon">
                <i class="bi bi-exclamation-triangle"></i>
              </div>
              <h3>Order not found</h3>
              <p>{{ error() }}</p>
              <button mat-flat-button color="primary" [routerLink]="['/shop/orders']">
                <i class="bi bi-arrow-left me-2"></i>
                Back to Orders
              </button>
            </div>
          </mat-card>
        }

        <!-- Order Content -->
        @if (!isLoading() && !error() && order()) {
          <!-- Order Header -->
          <div class="order-header-card">
            <div class="order-header-content">
              <div class="order-main-info">
                <div class="order-title">
                  <h1>Order {{ order()!.orderNumber }}</h1>
                  <span class="status-badge" [class]="getStatusClass(order()!.status)">
                    <i [class]="getStatusIcon(order()!.status)"></i>
                    {{ order()!.status }}
                  </span>
                </div>
                <p class="order-date">
                  <i class="bi bi-calendar3"></i>
                  Placed on {{ formatDate(order()!.createdAt) }}
                </p>
              </div>
              <div class="order-actions">
                @if (canCancelOrder()) {
                  <button mat-stroked-button color="warn" class="cancel-btn" (click)="cancelOrder()">
                    <i class="bi bi-x-circle me-2"></i>
                    Cancel Order
                  </button>
                }
                @if (returnEligibility()?.isEligible) {
                  <button mat-stroked-button class="action-btn" (click)="openReturnModal()">
                    <i class="bi bi-arrow-return-left me-2"></i>
                    Request Return
                  </button>
                }
                <button mat-stroked-button class="action-btn" (click)="downloadInvoice()">
                  <i class="bi bi-download me-2"></i>
                  Invoice
                </button>
                <button mat-stroked-button class="action-btn" (click)="contactSupport()">
                  <i class="bi bi-headset me-2"></i>
                  Support
                </button>
              </div>
            </div>

            <!-- Order Timeline -->
            @if (isActiveOrder()) {
              <div class="timeline-section">
                <h3 class="section-title">
                  <i class="bi bi-geo-alt"></i>
                  Order Progress
                </h3>
                <div class="timeline">
                  <div class="timeline-track">
                    <div class="timeline-fill" [style.width.%]="getProgressPercentage()"></div>
                  </div>
                  <div class="timeline-steps">
                    @for (step of timelineSteps; track step.status) {
                      <div class="timeline-step"
                           [class.completed]="isStepCompleted(step.status)"
                           [class.active]="order()!.status === step.status"
                           [class.cancelled]="order()!.status === 'Cancelled'">
                        <div class="step-icon">
                          <i [class]="step.icon"></i>
                        </div>
                        <div class="step-info">
                          <span class="step-title">{{ step.title }}</span>
                          @if (getStepTimestamp(step.status)) {
                            <span class="step-date">{{ getStepTimestamp(step.status) | date:'MMM d, h:mm a' }}</span>
                          } @else {
                            <span class="step-desc">{{ step.description }}</span>
                          }
                        </div>
                      </div>
                    }
                  </div>
                </div>
              </div>
            }

            <!-- Cancelled/Refunded Message -->
            @if (order()!.status === 'Cancelled' || order()!.status === 'Refunded') {
              <div class="status-message" [class.cancelled]="order()!.status === 'Cancelled'" [class.refunded]="order()!.status === 'Refunded'">
                <i [class]="order()!.status === 'Cancelled' ? 'bi bi-x-circle-fill' : 'bi bi-arrow-return-left'"></i>
                <div class="message-content">
                  <h4>Order {{ order()!.status }}</h4>
                  <p>
                    @if (order()!.status === 'Cancelled') {
                      This order has been cancelled. If you were charged, a refund will be processed.
                    } @else {
                      This order has been refunded. The amount will be credited back to your payment method.
                    }
                  </p>
                </div>
              </div>
            }

            <!-- Existing return requests for this order -->
            @if (orderReturns().length > 0) {
              <div class="returns-section">
                <h3 class="section-title">
                  <i class="bi bi-arrow-return-left"></i>
                  Return Requests
                </h3>
                @for (ret of orderReturns(); track ret.id) {
                  <div class="return-card">
                    <div class="return-card-head">
                      <span class="return-number">{{ ret.returnNumber }}</span>
                      <span class="return-status" [class]="'rs-' + ret.status.toLowerCase()">{{ ret.status }}</span>
                    </div>
                    <p class="return-meta">
                      {{ ret.items.length }} item{{ ret.items.length === 1 ? '' : 's' }}
                      · Refund ₹{{ ret.refundAmount.toFixed(2) }}
                      · {{ ret.createdAt | date:'MMM d, y' }}
                    </p>
                    @if (ret.pickupScheduledDate) {
                      <p class="return-meta"><i class="bi bi-truck me-1"></i>Pickup scheduled for {{ ret.pickupScheduledDate | date:'MMM d, y' }}</p>
                    }
                    @if (ret.adminNotes) {
                      <p class="return-note"><i class="bi bi-info-circle me-1"></i>{{ ret.adminNotes }}</p>
                    }
                  </div>
                }
              </div>
            }
          </div>

          <!-- Main Content Grid -->
          <div class="content-grid">
            <!-- Left Column: Order Items -->
            <div class="items-column">
              <mat-card class="items-card">
                <div class="card-header">
                  <h2>
                    <i class="bi bi-bag"></i>
                    Order Items
                  </h2>
                  <span class="item-count">{{ getTotalItems() }} items</span>
                </div>

                <div class="items-list">
                  @for (item of (order()!.items || []); track item.id) {
                    <div class="order-item">
                      <div class="item-image-wrapper">
                        @if (item.productImage) {
                          <img [src]="item.productImage" [alt]="item.productName" class="item-image">
                        } @else {
                          <div class="item-image-placeholder">
                            <i class="bi bi-image"></i>
                          </div>
                        }
                      </div>
                      <div class="item-details">
                        <h4 class="item-name">{{ item.productName }}</h4>
                        <p class="item-sku">SKU: {{ item.productSku }}</p>
                        <div class="item-meta">
                          <span class="quantity">Qty: {{ item.quantity }}</span>
                          <span class="unit-price">₹{{ item.unitPrice?.toFixed(2) || '0.00' }} each</span>
                        </div>
                      </div>
                      <div class="item-total">
                        <span class="total-price">₹{{ item.totalPrice?.toFixed(2) || '0.00' }}</span>
                      </div>
                    </div>
                  }
                </div>
              </mat-card>

              <!-- Shipping Address Card -->
              @if (order()!.shippingAddress) {
                <mat-card class="address-card">
                  <div class="card-header">
                    <h2>
                      <i class="bi bi-truck"></i>
                      Shipping Address
                    </h2>
                  </div>
                  <div class="address-content">
                    <p class="address-name">{{ order()!.shippingAddress.fullName }}</p>
                    <p class="address-line">{{ order()!.shippingAddress.addressLine1 }}</p>
                    @if (order()!.shippingAddress.addressLine2) {
                      <p class="address-line">{{ order()!.shippingAddress.addressLine2 }}</p>
                    }
                    <p class="address-line">
                      {{ order()!.shippingAddress.city }}, {{ order()!.shippingAddress.state }} {{ order()!.shippingAddress.postalCode }}
                    </p>
                    <p class="address-line">{{ order()!.shippingAddress.country }}</p>
                    @if (order()!.shippingAddress.phone) {
                      <p class="address-phone">
                        <i class="bi bi-telephone"></i>
                        {{ order()!.shippingAddress.phone }}
                      </p>
                    }
                  </div>
                </mat-card>
              }

              <!-- Billing Address Card (if different) -->
              @if (order()!.billingAddress && !isSameAddress()) {
                <mat-card class="address-card">
                  <div class="card-header">
                    <h2>
                      <i class="bi bi-credit-card"></i>
                      Billing Address
                    </h2>
                  </div>
                  <div class="address-content">
                    <p class="address-name">{{ order()!.billingAddress!.fullName }}</p>
                    <p class="address-line">{{ order()!.billingAddress!.addressLine1 }}</p>
                    @if (order()!.billingAddress!.addressLine2) {
                      <p class="address-line">{{ order()!.billingAddress!.addressLine2 }}</p>
                    }
                    <p class="address-line">
                      {{ order()!.billingAddress!.city }}, {{ order()!.billingAddress!.state }} {{ order()!.billingAddress!.postalCode }}
                    </p>
                    <p class="address-line">{{ order()!.billingAddress!.country }}</p>
                    <p class="address-phone">
                      <i class="bi bi-telephone"></i>
                      {{ order()!.billingAddress!.phone }}
                    </p>
                  </div>
                </mat-card>
              }
            </div>

            <!-- Right Column: Order Summary -->
            <div class="summary-column">
              <mat-card class="summary-card">
                <div class="summary-header">
                  <i class="bi bi-receipt"></i>
                  <h2>Order Summary</h2>
                </div>

                <mat-divider></mat-divider>

                <div class="summary-content">
                  <div class="summary-row">
                    <span class="label">Subtotal</span>
                    <span class="value">₹{{ (order()!.subtotal || 0).toFixed(2) }}</span>
                  </div>
                  <div class="summary-row">
                    <span class="label">Shipping</span>
                    <span class="value" [class.free]="(order()!.shippingAmount || 0) === 0">
                      @if ((order()!.shippingAmount || 0) === 0) {
                        FREE
                      } @else {
                        ₹{{ (order()!.shippingAmount || 0).toFixed(2) }}
                      }
                    </span>
                  </div>
                  <div class="summary-row">
                    <span class="label">Tax</span>
                    <span class="value">₹{{ (order()!.taxAmount || 0).toFixed(2) }}</span>
                  </div>
                  @if ((order()!.discountAmount || 0) > 0) {
                    <div class="summary-row discount">
                      <span class="label">Discount</span>
                      <span class="value">-₹{{ (order()!.discountAmount || 0).toFixed(2) }}</span>
                    </div>
                  }

                  <mat-divider></mat-divider>

                  <div class="summary-total">
                    <span class="total-label">Total</span>
                    <span class="total-value">₹{{ (order()!.totalAmount || 0).toFixed(2) }}</span>
                  </div>
                </div>
              </mat-card>

              <!-- Payment Info Card -->
              <mat-card class="payment-card">
                <div class="card-header">
                  <h2>
                    <i class="bi bi-credit-card-2-front"></i>
                    Payment Information
                  </h2>
                </div>
                <div class="payment-content">
                  <div class="payment-row">
                    <span class="label">Method</span>
                    <span class="value">{{ formatPaymentMethod(order()!.paymentMethod) }}</span>
                  </div>
                  <div class="payment-row">
                    <span class="label">Status</span>
                    <span class="payment-status" [class]="getPaymentStatusClass(order()!.paymentStatus)">
                      <i [class]="getPaymentStatusIcon(order()!.paymentStatus)"></i>
                      {{ order()!.paymentStatus }}
                    </span>
                  </div>
                </div>
              </mat-card>

              <!-- Order Notes -->
              @if (order()!.notes) {
                <mat-card class="notes-card">
                  <div class="card-header">
                    <h2>
                      <i class="bi bi-sticky"></i>
                      Order Notes
                    </h2>
                  </div>
                  <div class="notes-content">
                    <p>{{ order()!.notes }}</p>
                  </div>
                </mat-card>
              }

              <!-- Need Help Card -->
              <mat-card class="help-card">
                <div class="help-content">
                  <div class="help-icon">
                    <i class="bi bi-question-circle"></i>
                  </div>
                  <div class="help-text">
                    <h4>Need Help?</h4>
                    <p>Contact our support team for any questions about your order.</p>
                  </div>
                  <button mat-flat-button color="primary" class="help-btn" (click)="contactSupport()">
                    Contact Support
                  </button>
                </div>
              </mat-card>
            </div>
          </div>

          <!-- Back Button -->
          <div class="back-section">
            <a [routerLink]="['/shop/orders']" class="back-link">
              <i class="bi bi-arrow-left"></i>
              <span>Back to All Orders</span>
            </a>
          </div>
        }
      </div>

      <!-- Invoice Modal -->
      @if (showInvoice()) {
        <div class="invoice-overlay" (click)="closeInvoice()">
          <div class="invoice-modal" (click)="$event.stopPropagation()">
            <div class="invoice-modal-header">
              <h3>Invoice Preview</h3>
              <div class="invoice-actions">
                <button class="invoice-action-btn print" (click)="printInvoice()" matTooltip="Print Invoice">
                  <i class="bi bi-printer"></i>
                  <span>Print</span>
                </button>
                <button class="invoice-action-btn download" (click)="downloadAsPDF()" matTooltip="Download PDF">
                  <i class="bi bi-download"></i>
                  <span>Download PDF</span>
                </button>
                <button class="invoice-close-btn" (click)="closeInvoice()">
                  <i class="bi bi-x-lg"></i>
                </button>
              </div>
            </div>

            <div class="invoice-content" #invoiceContent>
              <div class="invoice-paper">
                <!-- Invoice Header -->
                <div class="invoice-header">
                  <div class="invoice-brand">
                    @if (themeService.getLogoUrl()) {
                      <img [src]="themeService.getLogoUrl()" alt="Logo" class="invoice-logo">
                    } @else {
                      <div class="invoice-brand-icon">
                        <i class="bi bi-bag-heart-fill"></i>
                      </div>
                    }
                    <div class="invoice-brand-info">
                      <h1 class="brand-name">{{ themeService.getBrandName() || 'ARN-ME' }}</h1>
                      <p class="brand-tagline">Premium Dry Fruits, Saffron & Shilajit</p>
                    </div>
                  </div>
                  <div class="invoice-title-section">
                    <h2 class="invoice-title">INVOICE</h2>
                    <div class="invoice-meta">
                      <div class="meta-row">
                        <span class="meta-label">Invoice No:</span>
                        <span class="meta-value">INV-{{ order()?.orderNumber }}</span>
                      </div>
                      <div class="meta-row">
                        <span class="meta-label">Date:</span>
                        <span class="meta-value">{{ formatInvoiceDate(order()?.createdAt || '') }}</span>
                      </div>
                      <div class="meta-row status">
                        <span class="meta-label">Status:</span>
                        <span class="meta-value status-badge-invoice" [class]="getStatusClass(order()?.paymentStatus || '')">
                          {{ order()?.paymentStatus }}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Decorative Line -->
                <div class="invoice-divider">
                  <div class="divider-line"></div>
                  <div class="divider-diamond"></div>
                  <div class="divider-line"></div>
                </div>

                <!-- Address Section -->
                <div class="invoice-addresses">
                  <div class="address-block bill-to">
                    <h4 class="address-title">
                      <i class="bi bi-person"></i>
                      Bill To
                    </h4>
                    <div class="address-details">
                      <p class="address-name">{{ order()?.shippingAddress?.fullName }}</p>
                      <p>{{ order()?.shippingAddress?.addressLine1 }}</p>
                      @if (order()?.shippingAddress?.addressLine2) {
                        <p>{{ order()?.shippingAddress?.addressLine2 }}</p>
                      }
                      <p>{{ order()?.shippingAddress?.city }}, {{ order()?.shippingAddress?.state }} {{ order()?.shippingAddress?.postalCode }}</p>
                      <p>{{ order()?.shippingAddress?.country }}</p>
                      @if (order()?.shippingAddress?.phone) {
                        <p class="address-phone"><i class="bi bi-telephone"></i> {{ order()?.shippingAddress?.phone }}</p>
                      }
                    </div>
                  </div>
                  <div class="address-block ship-to">
                    <h4 class="address-title">
                      <i class="bi bi-truck"></i>
                      Ship To
                    </h4>
                    <div class="address-details">
                      <p class="address-name">{{ order()?.shippingAddress?.fullName }}</p>
                      <p>{{ order()?.shippingAddress?.addressLine1 }}</p>
                      @if (order()?.shippingAddress?.addressLine2) {
                        <p>{{ order()?.shippingAddress?.addressLine2 }}</p>
                      }
                      <p>{{ order()?.shippingAddress?.city }}, {{ order()?.shippingAddress?.state }} {{ order()?.shippingAddress?.postalCode }}</p>
                      <p>{{ order()?.shippingAddress?.country }}</p>
                    </div>
                  </div>
                  <div class="address-block payment-info">
                    <h4 class="address-title">
                      <i class="bi bi-credit-card"></i>
                      Payment Info
                    </h4>
                    <div class="address-details">
                      <p><strong>Method:</strong> {{ formatPaymentMethod(order()?.paymentMethod || '') }}</p>
                      <p><strong>Order ID:</strong> {{ order()?.orderNumber }}</p>
                      <p><strong>Order Date:</strong> {{ formatShortDate(order()?.createdAt || '') }}</p>
                    </div>
                  </div>
                </div>

                <!-- Items Table -->
                <div class="invoice-items-section">
                  <table class="invoice-table">
                    <thead>
                      <tr>
                        <th class="col-item">Item Description</th>
                        <th class="col-sku">SKU</th>
                        <th class="col-qty">Qty</th>
                        <th class="col-price">Unit Price</th>
                        <th class="col-total">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (item of (order()?.items || []); track item.id; let i = $index) {
                        <tr [class.alt-row]="i % 2 === 1">
                          <td class="col-item">
                            <div class="item-info">
                              <span class="item-name">{{ item.productName }}</span>
                            </div>
                          </td>
                          <td class="col-sku">{{ item.productSku }}</td>
                          <td class="col-qty">{{ item.quantity }}</td>
                          <td class="col-price">₹{{ (item.unitPrice || 0).toFixed(2) }}</td>
                          <td class="col-total">₹{{ (item.totalPrice || 0).toFixed(2) }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>

                <!-- Summary Section -->
                <div class="invoice-summary-section">
                  <div class="invoice-notes">
                    <h4>Notes</h4>
                    <p>{{ order()?.notes || 'Thank you for your business! We appreciate your purchase and hope you enjoy your items.' }}</p>
                  </div>
                  <div class="invoice-totals">
                    <div class="total-row">
                      <span class="total-label">Subtotal</span>
                      <span class="total-value">₹{{ (order()?.subtotal || 0).toFixed(2) }}</span>
                    </div>
                    <div class="total-row">
                      <span class="total-label">Shipping</span>
                      <span class="total-value" [class.free]="(order()?.shippingAmount || 0) === 0">
                        @if ((order()?.shippingAmount || 0) === 0) {
                          FREE
                        } @else {
                          ₹{{ (order()?.shippingAmount || 0).toFixed(2) }}
                        }
                      </span>
                    </div>
                    <div class="total-row">
                      <span class="total-label">Tax</span>
                      <span class="total-value">₹{{ (order()?.taxAmount || 0).toFixed(2) }}</span>
                    </div>
                    @if ((order()?.discountAmount || 0) > 0) {
                      <div class="total-row discount">
                        <span class="total-label">Discount</span>
                        <span class="total-value">-₹{{ (order()?.discountAmount || 0).toFixed(2) }}</span>
                      </div>
                    }
                    <div class="total-row grand-total">
                      <span class="total-label">Grand Total</span>
                      <span class="total-value">₹{{ (order()?.totalAmount || 0).toFixed(2) }}</span>
                    </div>
                  </div>
                </div>

                <!-- Invoice Footer -->
                <div class="invoice-footer">
                  <div class="footer-divider"></div>
                  <div class="footer-content">
                    <div class="footer-contact">
                      <p><i class="bi bi-envelope"></i> support&#64;arn-me.com</p>
                      <p><i class="bi bi-globe"></i> www.arn-me.com</p>
                      <p><i class="bi bi-telephone"></i> +1 (555) 123-4567</p>
                    </div>
                    <div class="footer-message">
                      <p class="thank-you">Thank you for your purchase!</p>
                      <p class="return-policy">For returns or exchanges, please contact us within 30 days of delivery.</p>
                    </div>
                  </div>
                  <div class="footer-watermark">
                    <span>Generated on {{ getCurrentDate() }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- Return Request Modal -->
      @if (showReturnModal()) {
        <div class="return-modal-backdrop" (click)="closeReturnModal()">
          <div class="return-modal" (click)="$event.stopPropagation()">
            <div class="return-modal-head">
              <h3>Request a Return</h3>
              <button class="rm-close" (click)="closeReturnModal()"><i class="bi bi-x-lg"></i></button>
            </div>

            <p class="rm-hint">
              Select the items you'd like to return. Returns are accepted within
              {{ returnEligibility()?.returnWindowDays }} days of delivery.
            </p>

            <div class="rm-items">
              @for (item of returnableItems(); track item.orderItemId) {
                <div class="rm-item" [class.selected]="selection[item.orderItemId]?.selected">
                  <label class="rm-check">
                    <input type="checkbox"
                           [checked]="selection[item.orderItemId]?.selected"
                           (change)="toggleItem(item)" />
                  </label>
                  @if (item.productImage) {
                    <img [src]="item.productImage" [alt]="item.productName" class="rm-img" />
                  }
                  <div class="rm-info">
                    <span class="rm-name">{{ item.productName }}</span>
                    <span class="rm-sub">
                      @if (item.size) { <span>Size: {{ item.size }}</span> }
                      @if (item.color) { <span>· Color: {{ item.color }}</span> }
                      <span>· ₹{{ item.unitPrice.toFixed(2) }}</span>
                    </span>
                    <span class="rm-sub">Returnable: {{ item.returnableQuantity }} of {{ item.orderedQuantity }}</span>
                  </div>
                  @if (selection[item.orderItemId]?.selected) {
                    <div class="rm-qty">
                      <label>Qty</label>
                      <select [(ngModel)]="selection[item.orderItemId].quantity">
                        @for (q of qtyRange(item.returnableQuantity); track q) {
                          <option [value]="q">{{ q }}</option>
                        }
                      </select>
                    </div>
                  }
                </div>
              }
            </div>

            <div class="rm-reason">
              <label>Reason for return (optional)</label>
              <textarea rows="3" [(ngModel)]="returnReason"
                        placeholder="Tell us why you're returning these items..."></textarea>
            </div>

            <div class="rm-footer">
              <span class="rm-refund">Estimated refund: <strong>₹{{ selectedRefundTotal().toFixed(2) }}</strong></span>
              <div class="rm-actions">
                <button mat-stroked-button (click)="closeReturnModal()">Cancel</button>
                <button mat-flat-button color="primary"
                        [disabled]="submittingReturn() || !hasSelection()"
                        (click)="submitReturn()">
                  {{ submittingReturn() ? 'Submitting...' : 'Submit Return' }}
                </button>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- Return submitted — success modal -->
      @if (showReturnSuccess()) {
        <div class="rs-modal-backdrop" (click)="showReturnSuccess.set(false)">
          <div class="rs-modal" (click)="$event.stopPropagation()">
            <div class="rs-icon"><i class="bi bi-check-circle-fill"></i></div>
            <h3>Return request submitted</h3>
            <p>Your return request has been submitted and is pending review. We'll notify you as it progresses.</p>
            <button mat-flat-button color="primary" (click)="showReturnSuccess.set(false)">Got it</button>
          </div>
        </div>
      }

      <!-- Contact Support modal -->
      @if (showSupport()) {
        <div class="rs-modal-backdrop" (click)="closeSupport()">
          <div class="rs-modal" (click)="$event.stopPropagation()">
            <div class="rs-icon support"><i class="bi bi-headset"></i></div>
            <h3>Contact Support</h3>
            <p>Need help with order <strong>{{ order()?.orderNumber }}</strong>? Reach us here:</p>
            <div class="support-links">
              @if (supportPhone()) {
                <a class="support-link" [href]="supportPhoneLink()">
                  <i class="bi bi-telephone-fill"></i>
                  <span>{{ supportPhone() }}</span>
                </a>
              }
              <a class="support-link" [href]="supportEmailLink()">
                <i class="bi bi-envelope-fill"></i>
                <span>{{ supportEmail() }}</span>
              </a>
            </div>
            <button mat-stroked-button (click)="closeSupport()">Close</button>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    /* ---- Success / Support modal ---- */
    .rs-modal-backdrop {
      position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 1300;
      display: flex; align-items: center; justify-content: center; padding: 1rem;
    }
    .rs-modal {
      background: var(--go-surface-container, #1a1918); border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 4px; width: 100%; max-width: 420px;
      padding: 2rem 1.5rem; text-align: center; box-shadow: 0 20px 60px rgba(0,0,0,0.5);
    }
    .rs-modal h3 { margin: 0.75rem 0 0.5rem; font-size: 1.375rem; font-weight: 700; font-style: italic; color: var(--go-on-surface, #e5e2e1); font-family: var(--go-font-display, 'Playfair Display', Georgia, serif); }
    .rs-modal p { color: var(--go-on-surface-variant, #d0c5af); margin-bottom: 1.25rem; }
    .rs-icon { font-size: 3rem; line-height: 1; color: var(--go-success, #7fce8c); }
    .rs-icon.support { color: var(--go-gold, #f2ca50); }
    .support-links { display: flex; flex-direction: column; gap: 0.6rem; margin-bottom: 1.25rem; }
    .support-link {
      display: flex; align-items: center; justify-content: center; gap: 0.6rem;
      padding: 0.7rem 1rem; border: 1px solid var(--go-outline-variant, #4d4635); border-radius: 4px;
      text-decoration: none; color: var(--go-on-surface, #e5e2e1); font-weight: 600;
    }
    .support-link:hover { background: var(--go-gold-soft, rgba(242,202,80,0.1)); border-color: var(--go-gold, #f2ca50); }
    .support-link i { color: var(--go-gold, #f2ca50); }

    /* ---- Returns ---- */
    .returns-section { margin-top: 1.5rem; }
    .return-card {
      border: 1px solid var(--go-outline-variant, #4d4635); border-radius: 4px; padding: 1rem 1.25rem;
      margin-top: 0.75rem; background: var(--go-surface-low, #1c1b1b);
    }
    .return-card-head { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; }
    .return-number { font-weight: 600; color: var(--go-on-surface, #e5e2e1); }
    .return-status {
      font-size: 0.6875rem; font-weight: 600; padding: 0.2rem 0.6rem; border-radius: 999px; text-transform: uppercase; letter-spacing: 0.06em;
      border: 1px solid var(--go-outline-variant, #4d4635);
    }
    .rs-requested { background: rgba(242,202,80,0.1); color: var(--go-gold, #f2ca50); border-color: rgba(242,202,80,0.3); }
    .rs-approved { background: rgba(230,190,173,0.1); color: var(--go-secondary, #e6bead); border-color: rgba(230,190,173,0.3); }
    .rs-pickupscheduled { background: rgba(230,190,173,0.1); color: var(--go-secondary, #e6bead); border-color: rgba(230,190,173,0.3); }
    .rs-pickedup { background: rgba(230,190,173,0.1); color: var(--go-secondary, #e6bead); border-color: rgba(230,190,173,0.3); }
    .rs-received { background: rgba(242,202,80,0.1); color: var(--go-gold, #f2ca50); border-color: rgba(242,202,80,0.3); }
    .rs-refunded { background: rgba(127,206,140,0.12); color: var(--go-success, #7fce8c); border-color: rgba(127,206,140,0.3); }
    .rs-rejected { background: rgba(255,180,171,0.1); color: var(--go-error, #ffb4ab); border-color: rgba(255,180,171,0.3); }
    .rs-cancelled { background: var(--go-surface-low, #1c1b1b); color: var(--go-on-surface-variant, #d0c5af); }
    .return-meta { color: var(--go-on-surface-variant, #d0c5af); font-size: 0.875rem; margin: 0.4rem 0 0; }
    .return-note { color: var(--go-error, #ffb4ab); font-size: 0.8125rem; margin: 0.4rem 0 0; }

    .return-modal-backdrop {
      position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 1200;
      display: flex; align-items: center; justify-content: center; padding: 1rem;
    }
    .return-modal {
      background: var(--go-surface-container, #1a1918); border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 4px; width: 100%; max-width: 560px;
      max-height: 90vh; overflow-y: auto; padding: 1.5rem; box-shadow: 0 20px 60px rgba(0,0,0,0.5);
    }
    .return-modal-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.5rem; }
    .return-modal-head h3 { margin: 0; font-size: 1.375rem; font-weight: 700; font-style: italic; color: var(--go-on-surface, #e5e2e1); font-family: var(--go-font-display, 'Playfair Display', Georgia, serif); }
    .rm-close { background: none; border: none; font-size: 1.1rem; cursor: pointer; color: var(--go-on-surface-variant, #d0c5af); }
    .rm-hint { color: var(--go-on-surface-variant, #d0c5af); font-size: 0.875rem; margin-bottom: 1rem; }
    .rm-items { display: flex; flex-direction: column; gap: 0.5rem; }
    .rm-item {
      display: flex; align-items: center; gap: 0.75rem; border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 4px; padding: 0.75rem; background: var(--go-surface-low, #1c1b1b);
    }
    .rm-item.selected { border-color: var(--go-gold, #f2ca50); background: var(--go-gold-soft, rgba(242,202,80,0.1)); }
    .rm-img { width: 48px; height: 48px; object-fit: cover; border-radius: 2px; border: 1px solid var(--go-outline-variant, #4d4635); }
    .rm-info { display: flex; flex-direction: column; flex: 1; min-width: 0; }
    .rm-name { font-weight: 600; color: var(--go-on-surface, #e5e2e1); }
    .rm-sub { font-size: 0.8125rem; color: var(--go-on-surface-variant, #d0c5af); }
    .rm-qty { display: flex; flex-direction: column; align-items: center; }
    .rm-qty label { font-size: 0.7rem; color: var(--go-on-surface-variant, #d0c5af); }
    .rm-qty select { padding: 0.25rem 0.5rem; border: 1px solid var(--go-outline-variant, #4d4635); border-radius: 2px; background: var(--go-surface, #131313); color: var(--go-on-surface, #e5e2e1); }
    .rm-reason { margin-top: 1rem; display: flex; flex-direction: column; gap: 0.35rem; }
    .rm-reason label { font-size: 0.8125rem; font-weight: 600; color: var(--go-on-surface-variant, #d0c5af); }
    .rm-reason textarea { border: 1px solid var(--go-outline-variant, #4d4635); border-radius: 2px; padding: 0.6rem; resize: vertical; font-family: inherit; background: var(--go-surface, #131313); color: var(--go-on-surface, #e5e2e1); }
    .rm-reason textarea:focus { outline: none; border-color: var(--go-gold, #f2ca50); }
    .rm-footer { display: flex; align-items: center; justify-content: space-between; margin-top: 1.25rem; gap: 1rem; flex-wrap: wrap; }
    .rm-refund { color: var(--go-on-surface-variant, #d0c5af); font-size: 0.9375rem; }
    .rm-refund strong { color: var(--go-gold, #f2ca50); font-family: var(--go-font-display, 'Playfair Display', Georgia, serif); }
    .rm-actions { display: flex; gap: 0.5rem; }

    .order-detail-page {
      min-height: calc(100vh - 80px);
      background: var(--go-bg, #0f0f0e);
      color: var(--go-on-surface, #e5e2e1);
      font-family: var(--go-font-body, 'Hanken Grotesk', 'Inter', system-ui, sans-serif);
      padding: 2rem 1rem;
    }

    .order-detail-container {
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
      background: var(--go-surface-container, #1a1918);
      backdrop-filter: blur(10px);
      border-radius: 50px;
      padding: 0.625rem 1.25rem;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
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
      flex-wrap: wrap;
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
      font-size: 0.8125rem;
      font-weight: 500;
      padding: 0.25rem 0.5rem;
      border-radius: 2px;
      transition: all 0.2s ease;
    }

    .breadcrumb-link i {
      font-size: 0.875rem;
      transition: transform 0.2s ease;
    }

    .breadcrumb-link:hover {
      color: var(--go-gold, #f2ca50);
      background: var(--go-gold-soft, rgba(242, 202, 80, 0.1));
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
      font-size: 0.8125rem;
      font-weight: 600;
      padding: 0.25rem 0.625rem;
      background: var(--go-gold, #f2ca50);
      color: var(--go-on-gold, #3c2f00);
      border-radius: 2px;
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

    /* Loading State */
    .loading-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 6rem 2rem;
      gap: 1.5rem;
    }

    .loading-state p {
      color: var(--go-on-surface-variant, #d0c5af);
      font-size: 0.8125rem;
      margin: 0;
      text-transform: uppercase;
      letter-spacing: 0.2em;
    }

    /* Error State */
    .error-card {
      max-width: 480px;
      margin: 2rem auto;
      border-radius: 4px !important;
      background: var(--go-surface-container, #1a1918) !important;
      border: 1px solid var(--go-outline-variant, #4d4635);
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5) !important;
    }

    .error-content {
      padding: 3rem 2rem;
      text-align: center;
    }

    .error-icon {
      width: 80px;
      height: 80px;
      margin: 0 auto 1.5rem;
      background: rgba(255, 180, 171, 0.1);
      border: 1px solid rgba(255, 180, 171, 0.3);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .error-icon i {
      font-size: 2.5rem;
      color: var(--go-error, #ffb4ab);
    }

    .error-content h3 {
      font-size: 1.5rem;
      font-weight: 700;
      font-style: italic;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0 0 0.5rem;
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
    }

    .error-content p {
      color: var(--go-on-surface-variant, #d0c5af);
      margin: 0 0 1.5rem;
    }

    /* Order Header Card */
    .order-header-card {
      background: var(--go-surface-container, #1a1918);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 4px;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
      padding: 1.5rem;
      margin-bottom: 1.5rem;
    }

    .order-header-content {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      flex-wrap: wrap;
      gap: 1.5rem;
    }

    .order-title {
      display: flex;
      align-items: center;
      gap: 1rem;
      flex-wrap: wrap;
    }

    .order-title h1 {
      font-size: 1.75rem;
      font-weight: 700;
      font-style: italic;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0;
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
    }

    .order-date {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: var(--go-on-surface-variant, #d0c5af);
      font-size: 0.8125rem;
      margin: 0.5rem 0 0;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }

    .order-date i {
      font-size: 1rem;
    }

    .order-actions {
      display: flex;
      gap: 0.75rem;
      flex-wrap: wrap;
    }

    .action-btn {
      border-radius: 4px !important;
      font-weight: 600 !important;
    }

    .cancel-btn {
      border-radius: 4px !important;
      font-weight: 600 !important;
    }

    /* On-theme Angular Material buttons within this component */
    .order-actions ::ng-deep .mat-mdc-outlined-button:not(.mat-warn),
    .rm-actions ::ng-deep .mat-mdc-outlined-button {
      --mdc-outlined-button-label-text-color: var(--go-on-surface, #e5e2e1);
      --mdc-outlined-button-outline-color: var(--go-outline-variant, #4d4635);
      color: var(--go-on-surface, #e5e2e1) !important;
    }
    .order-actions ::ng-deep .mat-mdc-outlined-button:not(.mat-warn):hover,
    .rm-actions ::ng-deep .mat-mdc-outlined-button:hover {
      --mdc-outlined-button-outline-color: var(--go-gold, #f2ca50);
      color: var(--go-gold, #f2ca50) !important;
    }
    .order-actions ::ng-deep .cancel-btn {
      --mdc-outlined-button-label-text-color: var(--go-error, #ffb4ab);
      color: var(--go-error, #ffb4ab) !important;
    }
    ::ng-deep .help-btn.mat-mdc-unelevated-button,
    .rm-actions ::ng-deep .mat-mdc-unelevated-button.mat-primary {
      --mdc-filled-button-container-color: var(--go-gold, #f2ca50);
      --mdc-filled-button-label-text-color: var(--go-on-gold, #3c2f00);
      background-color: var(--go-gold, #f2ca50) !important;
      color: var(--go-on-gold, #3c2f00) !important;
    }

    /* Dark dividers inside cards */
    ::ng-deep .summary-card .mat-divider,
    ::ng-deep .summary-content .mat-divider {
      border-top-color: var(--go-outline-variant, #4d4635) !important;
    }

    /* Status Badge */
    .status-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.5rem 1rem;
      border-radius: 2rem;
      font-size: 0.6875rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid var(--go-outline-variant, #4d4635);
      color: var(--go-on-surface-variant, #d0c5af);
    }

    .status-badge i {
      font-size: 1rem;
    }

    .status-badge.pending {
      background: rgba(242, 202, 80, 0.1);
      border-color: rgba(242, 202, 80, 0.3);
      color: var(--go-gold, #f2ca50);
    }

    .status-badge.confirmed {
      background: rgba(230, 190, 173, 0.1);
      border-color: rgba(230, 190, 173, 0.3);
      color: var(--go-secondary, #e6bead);
    }

    .status-badge.processing {
      background: rgba(230, 190, 173, 0.1);
      border-color: rgba(230, 190, 173, 0.3);
      color: var(--go-secondary, #e6bead);
    }

    .status-badge.shipped {
      background: rgba(242, 202, 80, 0.12);
      border-color: rgba(242, 202, 80, 0.35);
      color: var(--go-gold, #f2ca50);
    }

    .status-badge.delivered {
      background: rgba(127, 206, 140, 0.12);
      border-color: rgba(127, 206, 140, 0.3);
      color: var(--go-success, #7fce8c);
    }

    .status-badge.cancelled {
      background: rgba(255, 180, 171, 0.1);
      border-color: rgba(255, 180, 171, 0.3);
      color: var(--go-error, #ffb4ab);
    }

    .status-badge.refunded {
      background: var(--go-surface-low, #1c1b1b);
      border-color: var(--go-outline-variant, #4d4635);
      color: var(--go-on-surface-variant, #d0c5af);
    }

    /* Timeline Section */
    .timeline-section {
      margin-top: 2rem;
      padding-top: 1.5rem;
      border-top: 1px solid var(--go-outline-variant, #4d4635);
    }

    .section-title {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.75rem;
      font-weight: 700;
      color: var(--go-on-surface-variant, #d0c5af);
      margin: 0 0 1.5rem;
      text-transform: uppercase;
      letter-spacing: 0.15em;
    }

    .section-title i {
      color: var(--go-gold, #f2ca50);
    }

    .timeline {
      position: relative;
    }

    .timeline-track {
      height: 4px;
      background: var(--go-surface-highest, #353534);
      border-radius: 2px;
      margin-bottom: 1rem;
      overflow: hidden;
    }

    .timeline-fill {
      height: 100%;
      background: linear-gradient(90deg, var(--go-gold-container, #d4af37) 0%, var(--go-gold, #f2ca50) 100%);
      border-radius: 2px;
      transition: width 0.5s ease;
    }

    .timeline-steps {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 0.5rem;
    }

    .timeline-step {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding: 1rem 0.5rem;
      border-radius: 0.75rem;
      transition: all 0.3s;
    }

    .timeline-step.completed {
      background: rgba(127, 206, 140, 0.06);
    }

    .timeline-step.active {
      background: var(--go-gold-soft, rgba(242, 202, 80, 0.1));
    }

    .timeline-step.cancelled {
      opacity: 0.5;
    }

    .step-icon {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: var(--go-surface-highest, #353534);
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 0.75rem;
      transition: all 0.3s;
    }

    .step-icon i {
      font-size: 1.25rem;
      color: var(--go-on-surface-faint, rgba(208, 197, 175, 0.6));
    }

    .timeline-step.completed .step-icon {
      background: rgba(127, 206, 140, 0.15);
      border: 1px solid rgba(127, 206, 140, 0.4);
    }

    .timeline-step.completed .step-icon i {
      color: var(--go-success, #7fce8c);
    }

    .timeline-step.active .step-icon {
      background: var(--go-gold, #f2ca50);
      box-shadow: 0 0 0 4px rgba(242, 202, 80, 0.2);
    }

    .timeline-step.active .step-icon i {
      color: var(--go-on-gold, #3c2f00);
    }

    .step-title {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--go-on-surface, #e5e2e1);
      margin-bottom: 0.25rem;
      text-transform: uppercase;
      letter-spacing: 0.06em;
    }

    .step-desc {
      font-size: 0.6875rem;
      color: var(--go-on-surface-variant, #d0c5af);
    }

    .step-date {
      font-size: 0.6875rem;
      color: var(--go-success, #7fce8c);
      font-weight: 600;
    }

    .timeline-step.active .step-date {
      color: var(--go-gold, #f2ca50);
    }

    /* Status Message */
    .status-message {
      display: flex;
      gap: 1rem;
      padding: 1.25rem;
      border-radius: 0.75rem;
      margin-top: 1.5rem;
    }

    .status-message.cancelled {
      background: rgba(255, 180, 171, 0.08);
      border: 1px solid rgba(255, 180, 171, 0.25);
    }

    .status-message.refunded {
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid var(--go-outline-variant, #4d4635);
    }

    .status-message i {
      font-size: 1.5rem;
      flex-shrink: 0;
    }

    .status-message.cancelled i {
      color: var(--go-error, #ffb4ab);
    }

    .status-message.refunded i {
      color: var(--go-on-surface-variant, #d0c5af);
    }

    .message-content h4 {
      font-size: 1rem;
      font-weight: 700;
      margin: 0 0 0.25rem;
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-style: italic;
    }

    .status-message.cancelled .message-content h4 {
      color: var(--go-error, #ffb4ab);
    }

    .status-message.refunded .message-content h4 {
      color: var(--go-on-surface, #e5e2e1);
    }

    .message-content p {
      font-size: 0.875rem;
      color: var(--go-on-surface-variant, #d0c5af);
      margin: 0;
    }

    /* Content Grid */
    .content-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 1.5rem;
    }

    @media (min-width: 1024px) {
      .content-grid {
        grid-template-columns: 1fr 380px;
        align-items: start;
      }
    }

    /* Items Card */
    .items-card {
      border-radius: 4px !important;
      background: var(--go-surface-container, #1a1918) !important;
      border: 1px solid var(--go-outline-variant, #4d4635);
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5) !important;
      overflow: hidden;
    }

    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1.25rem 1.5rem;
      background: var(--go-surface-low, #1c1b1b);
      border-bottom: 1px solid var(--go-outline-variant, #4d4635);
    }

    .card-header h2 {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.8125rem;
      font-weight: 700;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0;
      text-transform: uppercase;
      letter-spacing: 0.12em;
    }

    .card-header h2 i {
      color: var(--go-gold, #f2ca50);
    }

    .item-count {
      font-size: 0.6875rem;
      font-weight: 600;
      color: var(--go-gold, #f2ca50);
      background: var(--go-gold-soft, rgba(242, 202, 80, 0.1));
      border: 1px solid var(--go-hairline, rgba(242, 202, 80, 0.12));
      padding: 0.25rem 0.75rem;
      border-radius: 100px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
    }

    .items-list {
      padding: 0.5rem;
    }

    .order-item {
      display: flex;
      gap: 1rem;
      padding: 1rem;
      border-radius: 4px;
      transition: background 0.2s;
      border-bottom: 1px solid var(--go-outline-variant, #4d4635);
    }

    .order-item:last-child {
      border-bottom: none;
    }

    .order-item:hover {
      background: var(--go-surface-low, #1c1b1b);
    }

    .item-image-wrapper {
      width: 80px;
      height: 80px;
      border-radius: 4px;
      overflow: hidden;
      flex-shrink: 0;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid var(--go-outline-variant, #4d4635);
    }

    .item-image {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .item-image-placeholder {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--go-on-surface-faint, rgba(208, 197, 175, 0.6));
      font-size: 1.5rem;
    }

    .item-details {
      flex: 1;
      min-width: 0;
    }

    .item-name {
      font-size: 1rem;
      font-weight: 600;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0 0 0.25rem;
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
    }

    .item-sku {
      font-size: 0.75rem;
      color: var(--go-on-surface-faint, rgba(208, 197, 175, 0.6));
      margin: 0 0 0.5rem;
    }

    .item-meta {
      display: flex;
      gap: 1rem;
      font-size: 0.8125rem;
    }

    .quantity {
      color: var(--go-on-surface-variant, #d0c5af);
      font-weight: 500;
    }

    .unit-price {
      color: var(--go-on-surface-variant, #d0c5af);
    }

    .item-total {
      display: flex;
      align-items: center;
    }

    .total-price {
      font-size: 1.125rem;
      font-weight: 700;
      color: var(--go-gold, #f2ca50);
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
    }

    /* Address Card */
    .address-card {
      border-radius: 4px !important;
      background: var(--go-surface-container, #1a1918) !important;
      border: 1px solid var(--go-outline-variant, #4d4635);
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5) !important;
      margin-top: 1rem;
      overflow: hidden;
    }

    .address-content {
      padding: 1.25rem 1.5rem;
    }

    .address-name {
      font-size: 1rem;
      font-weight: 700;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0 0 0.5rem;
    }

    .address-line {
      font-size: 0.9375rem;
      color: var(--go-on-surface-variant, #d0c5af);
      margin: 0 0 0.25rem;
    }

    .address-phone {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.9375rem;
      color: var(--go-gold, #f2ca50);
      margin: 0.75rem 0 0;
    }

    /* Summary Card */
    .summary-card {
      border-radius: 4px !important;
      background: var(--go-surface-container, #1a1918) !important;
      border: 1px solid var(--go-outline-variant, #4d4635);
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5) !important;
      overflow: hidden;
    }

    .summary-header {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 1.25rem 1.5rem;
      background: var(--go-surface-lowest, #080807);
      color: var(--go-gold, #f2ca50);
      border-bottom: 1px solid var(--go-hairline, rgba(242, 202, 80, 0.12));
    }

    .summary-header i {
      font-size: 1.25rem;
    }

    .summary-header h2 {
      font-size: 1.125rem;
      font-weight: 700;
      font-style: italic;
      margin: 0;
      color: var(--go-on-surface, #e5e2e1);
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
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
    }

    .summary-row.discount .value {
      color: var(--go-success, #7fce8c);
    }

    .summary-total {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem 0;
    }

    .total-label {
      font-size: 1rem;
      font-weight: 700;
      color: var(--go-on-surface, #e5e2e1);
      text-transform: uppercase;
      letter-spacing: 0.1em;
    }

    .total-value {
      font-size: 1.75rem;
      font-weight: 700;
      color: var(--go-gold, #f2ca50);
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
    }

    /* Payment Card */
    .payment-card {
      border-radius: 4px !important;
      background: var(--go-surface-container, #1a1918) !important;
      border: 1px solid var(--go-outline-variant, #4d4635);
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5) !important;
      margin-top: 1rem;
      overflow: hidden;
    }

    .payment-content {
      padding: 1.25rem 1.5rem;
    }

    .payment-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.5rem 0;
    }

    .payment-row .label {
      color: var(--go-on-surface-variant, #d0c5af);
      font-size: 0.9375rem;
    }

    .payment-row .value {
      font-weight: 600;
      color: var(--go-on-surface, #e5e2e1);
    }

    .payment-status {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.375rem 0.75rem;
      border-radius: 2rem;
      font-size: 0.6875rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      border: 1px solid var(--go-outline-variant, #4d4635);
    }

    .payment-status.paid {
      background: rgba(127, 206, 140, 0.12);
      border-color: rgba(127, 206, 140, 0.3);
      color: var(--go-success, #7fce8c);
    }

    .payment-status.pending {
      background: rgba(242, 202, 80, 0.1);
      border-color: rgba(242, 202, 80, 0.3);
      color: var(--go-gold, #f2ca50);
    }

    .payment-status.failed {
      background: rgba(255, 180, 171, 0.1);
      border-color: rgba(255, 180, 171, 0.3);
      color: var(--go-error, #ffb4ab);
    }

    .payment-status.refunded {
      background: var(--go-surface-low, #1c1b1b);
      border-color: var(--go-outline-variant, #4d4635);
      color: var(--go-on-surface-variant, #d0c5af);
    }

    /* Notes Card */
    .notes-card {
      border-radius: 4px !important;
      background: var(--go-surface-container, #1a1918) !important;
      border: 1px solid var(--go-outline-variant, #4d4635);
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5) !important;
      margin-top: 1rem;
      overflow: hidden;
    }

    .notes-content {
      padding: 1.25rem 1.5rem;
    }

    .notes-content p {
      font-size: 0.9375rem;
      color: var(--go-on-surface-variant, #d0c5af);
      line-height: 1.6;
      margin: 0;
    }

    /* Help Card */
    .help-card {
      border-radius: 4px !important;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5) !important;
      margin-top: 1rem;
      background: var(--go-surface-container, #1a1918) !important;
      border: 1px solid var(--go-hairline, rgba(242, 202, 80, 0.12));
    }

    .help-content {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding: 1.5rem;
    }

    .help-icon {
      width: 56px;
      height: 56px;
      border-radius: 50%;
      background: var(--go-gold-soft, rgba(242, 202, 80, 0.1));
      border: 1px solid var(--go-hairline, rgba(242, 202, 80, 0.12));
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 1rem;
    }

    .help-icon i {
      font-size: 1.5rem;
      color: var(--go-gold, #f2ca50);
    }

    .help-text h4 {
      font-size: 1.125rem;
      font-weight: 700;
      font-style: italic;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0 0 0.25rem;
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
    }

    .help-text p {
      font-size: 0.8125rem;
      color: var(--go-on-surface-variant, #d0c5af);
      margin: 0 0 1rem;
    }

    .help-btn {
      border-radius: 0.5rem !important;
      font-weight: 600 !important;
    }

    /* Back Section */
    .back-section {
      margin-top: 2rem;
      padding-top: 1.5rem;
      border-top: 1px solid var(--go-outline-variant, #4d4635);
    }

    .back-link {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      color: var(--go-gold, #f2ca50);
      font-weight: 600;
      text-decoration: none;
      transition: all 0.2s;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      font-size: 0.75rem;
    }

    .back-link:hover {
      color: var(--go-gold-dim, #e9c349);
      gap: 0.75rem;
    }

    /* Responsive */
    @media (max-width: 768px) {
      .order-detail-page {
        padding: 1rem 0.5rem;
      }

      .order-header-card {
        padding: 1rem;
      }

      .order-title h1 {
        font-size: 1.25rem;
      }

      .order-actions {
        width: 100%;
      }

      .order-actions button {
        flex: 1;
      }

      .timeline-steps {
        grid-template-columns: repeat(2, 1fr);
      }

      .order-item {
        flex-wrap: wrap;
      }

      .item-total {
        width: 100%;
        justify-content: flex-end;
        margin-top: 0.5rem;
      }
    }

    @media (max-width: 480px) {
      .timeline-steps {
        grid-template-columns: 1fr;
      }

      .timeline-step {
        flex-direction: row;
        text-align: left;
        gap: 1rem;
      }

      .step-icon {
        margin-bottom: 0;
      }
    }

    /* Summary Column Sticky */
    @media (min-width: 1024px) {
      .summary-column {
        position: sticky;
        top: 100px;
      }
    }

    /* ========================================
       INVOICE MODAL STYLES
       ======================================== */
    .invoice-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.6);
      backdrop-filter: blur(4px);
      z-index: 2000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1rem;
      animation: fadeIn 0.2s ease;
    }

    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    .invoice-modal {
      background: var(--go-surface-dim, #0c0c0b);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 4px;
      width: 100%;
      max-width: 900px;
      max-height: 90vh;
      display: flex;
      flex-direction: column;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.6);
      animation: slideUp 0.3s ease;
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

    .invoice-modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem 1.5rem;
      background: var(--go-surface-lowest, #080807);
      border-bottom: 1px solid var(--go-hairline, rgba(242, 202, 80, 0.12));
      border-radius: 4px 4px 0 0;
    }

    .invoice-modal-header h3 {
      color: var(--go-on-surface, #e5e2e1);
      font-size: 1.125rem;
      font-weight: 700;
      font-style: italic;
      margin: 0;
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
    }

    .invoice-actions {
      display: flex;
      gap: 0.75rem;
      align-items: center;
    }

    .invoice-action-btn {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.5rem 1rem;
      border: none;
      border-radius: 8px;
      font-size: 0.875rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
    }

    .invoice-action-btn.print {
      background: rgba(255, 255, 255, 0.15);
      color: white;
    }

    .invoice-action-btn.print:hover {
      background: rgba(255, 255, 255, 0.25);
    }

    .invoice-action-btn.download {
      background: var(--go-gold, #f2ca50);
      color: var(--go-on-gold, #3c2f00);
    }

    .invoice-action-btn.download:hover {
      transform: translateY(-1px);
      filter: brightness(1.1);
    }

    .invoice-close-btn {
      width: 36px;
      height: 36px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(255, 255, 255, 0.1);
      border: none;
      border-radius: 8px;
      color: white;
      cursor: pointer;
      transition: all 0.2s;
    }

    .invoice-close-btn:hover {
      background: rgba(255, 255, 255, 0.2);
    }

    .invoice-content {
      flex: 1;
      overflow-y: auto;
      padding: 1.5rem;
    }

    /* Invoice Paper */
    .invoice-paper {
      background: white;
      border-radius: 8px;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
      padding: 2.5rem;
      min-height: 100%;
    }

    /* Invoice Header */
    .invoice-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 1.5rem;
    }

    .invoice-brand {
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .invoice-logo {
      height: 56px;
      width: auto;
      object-fit: contain;
    }

    .invoice-brand-icon {
      width: 56px;
      height: 56px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
      border-radius: 14px;
      color: white;
      font-size: 1.5rem;
    }

    .invoice-brand-info .brand-name {
      font-size: 1.5rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0;
      letter-spacing: -0.02em;
    }

    .invoice-brand-info .brand-tagline {
      font-size: 0.8125rem;
      color: #64748b;
      margin: 0.25rem 0 0;
    }

    .invoice-title-section {
      text-align: right;
    }

    .invoice-title {
      font-size: 2rem;
      font-weight: 800;
      color: #1e293b;
      margin: 0 0 1rem;
      letter-spacing: 0.1em;
      background: linear-gradient(135deg, #3b82f6 0%, #6366f1 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
    }

    .invoice-meta {
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
    }

    .meta-row {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
      font-size: 0.875rem;
    }

    .meta-label {
      color: #64748b;
    }

    .meta-value {
      font-weight: 600;
      color: #0f172a;
      min-width: 120px;
      text-align: left;
    }

    .status-badge-invoice {
      display: inline-flex;
      padding: 0.25rem 0.625rem;
      border-radius: 4px;
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
    }

    .status-badge-invoice.paid {
      background: #dcfce7;
      color: #15803d;
    }

    .status-badge-invoice.pending {
      background: #fef3c7;
      color: #b45309;
    }

    .status-badge-invoice.failed {
      background: #fee2e2;
      color: #dc2626;
    }

    /* Invoice Divider */
    .invoice-divider {
      display: flex;
      align-items: center;
      gap: 1rem;
      margin: 1.5rem 0;
    }

    .divider-line {
      flex: 1;
      height: 1px;
      background: linear-gradient(90deg, transparent 0%, #e2e8f0 50%, transparent 100%);
    }

    .divider-diamond {
      width: 8px;
      height: 8px;
      background: #3b82f6;
      transform: rotate(45deg);
    }

    /* Address Section */
    .invoice-addresses {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 1.5rem;
      margin-bottom: 2rem;
    }

    .address-block {
      padding: 1rem;
      background: #f8fafc;
      border-radius: 8px;
      border-left: 3px solid #3b82f6;
    }

    .address-block.ship-to {
      border-left-color: #10b981;
    }

    .address-block.payment-info {
      border-left-color: #8b5cf6;
    }

    .address-title {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.75rem;
      font-weight: 700;
      color: #3b82f6;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin: 0 0 0.75rem;
    }

    .ship-to .address-title {
      color: #10b981;
    }

    .payment-info .address-title {
      color: #8b5cf6;
    }

    .address-details p {
      font-size: 0.8125rem;
      color: #475569;
      margin: 0 0 0.25rem;
      line-height: 1.5;
    }

    .address-details .address-name {
      font-weight: 700;
      color: #0f172a;
      font-size: 0.9375rem;
    }

    .address-details .address-phone {
      margin-top: 0.5rem;
      color: #3b82f6;
    }

    .address-details .address-phone i {
      font-size: 0.75rem;
    }

    /* Items Table */
    .invoice-items-section {
      margin-bottom: 2rem;
    }

    .invoice-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.875rem;
    }

    .invoice-table thead tr {
      background: linear-gradient(135deg, #1e293b 0%, #334155 100%);
    }

    .invoice-table th {
      padding: 0.875rem 1rem;
      text-align: left;
      font-weight: 600;
      color: white;
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .invoice-table th:first-child {
      border-radius: 8px 0 0 0;
    }

    .invoice-table th:last-child {
      border-radius: 0 8px 0 0;
      text-align: right;
    }

    .invoice-table td {
      padding: 1rem;
      border-bottom: 1px solid #f1f5f9;
      color: #475569;
    }

    .invoice-table tbody tr:hover {
      background: #f8fafc;
    }

    .invoice-table .alt-row {
      background: #fafbfc;
    }

    .col-item {
      width: 40%;
    }

    .col-sku {
      width: 15%;
      color: #94a3b8 !important;
      font-family: monospace;
      font-size: 0.8125rem;
    }

    .col-qty {
      width: 10%;
      text-align: center !important;
    }

    .col-price {
      width: 15%;
      text-align: right !important;
    }

    .col-total {
      width: 20%;
      text-align: right !important;
      font-weight: 700 !important;
      color: #0f172a !important;
    }

    .item-info .item-name {
      font-weight: 600;
      color: #0f172a;
    }

    /* Summary Section */
    .invoice-summary-section {
      display: grid;
      grid-template-columns: 1fr 300px;
      gap: 2rem;
      margin-bottom: 2rem;
    }

    .invoice-notes {
      padding: 1rem;
      background: #fffbeb;
      border-radius: 8px;
      border-left: 3px solid #f59e0b;
    }

    .invoice-notes h4 {
      font-size: 0.75rem;
      font-weight: 700;
      color: #d97706;
      text-transform: uppercase;
      margin: 0 0 0.5rem;
    }

    .invoice-notes p {
      font-size: 0.8125rem;
      color: #78716c;
      margin: 0;
      line-height: 1.6;
    }

    .invoice-totals {
      background: #f8fafc;
      border-radius: 8px;
      padding: 1rem;
    }

    .invoice-totals .total-row {
      display: flex;
      justify-content: space-between;
      padding: 0.5rem 0;
      font-size: 0.875rem;
    }

    .invoice-totals .total-label {
      color: #64748b;
    }

    .invoice-totals .total-value {
      font-weight: 600;
      color: #0f172a;
    }

    .invoice-totals .total-value.free {
      color: #10b981;
    }

    .invoice-totals .discount .total-value {
      color: #10b981;
    }

    .invoice-totals .grand-total {
      margin-top: 0.5rem;
      padding-top: 0.75rem;
      border-top: 2px solid #e2e8f0;
    }

    .invoice-totals .grand-total .total-label {
      font-size: 1rem;
      font-weight: 700;
      color: #0f172a;
    }

    .invoice-totals .grand-total .total-value {
      font-size: 1.25rem;
      font-weight: 800;
      color: #3b82f6;
    }

    /* Invoice Footer */
    .invoice-footer {
      margin-top: 2rem;
    }

    .footer-divider {
      height: 2px;
      background: linear-gradient(90deg, #3b82f6, #8b5cf6, #ec4899);
      border-radius: 1px;
      margin-bottom: 1.5rem;
    }

    .footer-content {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 2rem;
    }

    .footer-contact p {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.8125rem;
      color: #64748b;
      margin: 0 0 0.375rem;
    }

    .footer-contact i {
      color: #3b82f6;
      font-size: 0.875rem;
    }

    .footer-message {
      text-align: right;
    }

    .footer-message .thank-you {
      font-size: 1.125rem;
      font-weight: 700;
      color: #0f172a;
      margin: 0 0 0.25rem;
    }

    .footer-message .return-policy {
      font-size: 0.75rem;
      color: #94a3b8;
      margin: 0;
    }

    .footer-watermark {
      margin-top: 1.5rem;
      text-align: center;
    }

    .footer-watermark span {
      font-size: 0.6875rem;
      color: #cbd5e1;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    /* Invoice Responsive */
    @media (max-width: 768px) {
      .invoice-modal {
        max-height: 100vh;
        border-radius: 0;
      }

      .invoice-modal-header {
        border-radius: 0;
        padding: 0.75rem 1rem;
      }

      .invoice-action-btn span {
        display: none;
      }

      .invoice-paper {
        padding: 1.5rem;
      }

      .invoice-header {
        flex-direction: column;
        gap: 1.5rem;
      }

      .invoice-title-section {
        text-align: left;
      }

      .meta-row {
        justify-content: flex-start;
      }

      .invoice-addresses {
        grid-template-columns: 1fr;
      }

      .invoice-table {
        font-size: 0.75rem;
      }

      .invoice-table th,
      .invoice-table td {
        padding: 0.625rem 0.5rem;
      }

      .col-sku {
        display: none;
      }

      .invoice-summary-section {
        grid-template-columns: 1fr;
      }

      .footer-content {
        flex-direction: column;
        gap: 1rem;
      }

      .footer-message {
        text-align: left;
      }
    }

    /* Print Styles */
    @media print {
      .invoice-overlay {
        position: static;
        background: none;
        padding: 0;
      }

      .invoice-modal {
        max-width: none;
        max-height: none;
        box-shadow: none;
        border-radius: 0;
      }

      .invoice-modal-header {
        display: none;
      }

      .invoice-content {
        padding: 0;
        overflow: visible;
      }

      .invoice-paper {
        box-shadow: none;
        padding: 0;
      }

      .invoice-table thead tr {
        background: #1e293b !important;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      .invoice-table th {
        color: white !important;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      .address-block {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }

      .footer-divider {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
    }
  `]
})
export class OrderDetailComponent implements OnInit {
  private orderService = inject(OrderService);
  private returnService = inject(ReturnService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private snackBar = inject(MatSnackBar);
  themeService = inject(ThemeService);

  @ViewChild('invoiceContent') invoiceContent!: ElementRef;

  order = signal<OrderDto | null>(null);
  isLoading = signal(false);
  error = signal<string | null>(null);
  showInvoice = signal(false);

  // ---- Support / success modals ----
  showSupport = signal(false);
  showReturnSuccess = signal(false);

  // ---- Returns ----
  returnEligibility = signal<ReturnEligibility | null>(null);
  orderReturns = signal<ReturnRequest[]>([]);
  showReturnModal = signal(false);
  submittingReturn = signal(false);
  returnReason = '';
  // orderItemId -> { selected, quantity }
  selection: Record<string, { selected: boolean; quantity: number }> = {};

  returnableItems = computed(() =>
    (this.returnEligibility()?.items || []).filter(i => i.returnableQuantity > 0)
  );

  selectedRefundTotal = computed(() => {
    const items = this.returnEligibility()?.items || [];
    return items.reduce((sum, it) => {
      const sel = this.selection[it.orderItemId];
      return sel?.selected ? sum + it.unitPrice * Number(sel.quantity) : sum;
    }, 0);
  });

  timelineSteps = [
    { status: 'Pending', title: 'Order Placed', description: 'Awaiting confirmation', icon: 'bi bi-cart-check' },
    { status: 'Confirmed', title: 'Confirmed', description: 'Order confirmed', icon: 'bi bi-check' },
    { status: 'Processing', title: 'Processing', description: 'Being prepared', icon: 'bi bi-gear' },
    { status: 'Shipped', title: 'Shipped', description: 'On the way', icon: 'bi bi-truck' },
    { status: 'Delivered', title: 'Delivered', description: 'Package delivered', icon: 'bi bi-house-check' }
  ];

  ngOnInit() {
    // Load store contact info (support phone/email) for the Support dialog.
    this.themeService.getStoreInfo().subscribe();
    this.route.params.subscribe(params => {
      const orderId = params['id'];
      if (orderId) {
        this.loadOrder(orderId);
      } else {
        this.error.set('Order ID not provided');
      }
    });
  }

  private snack(message: string) {
    this.snackBar.open(message, 'Close', { duration: 4000, horizontalPosition: 'center', verticalPosition: 'top' });
  }

  // Support contact pulled from store settings (with sensible fallbacks).
  supportEmail(): string { return this.themeService.storeInfo()?.supportEmail || 'support@arn-me.com'; }
  supportPhone(): string | null { return this.themeService.storeInfo()?.supportPhone || null; }

  loadOrder(orderId: string) {
    this.isLoading.set(true);
    this.error.set(null);

    this.orderService.getById(orderId).subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.order.set(response.data);
          this.loadReturnInfo(response.data);
        } else {
          this.error.set(response.message || 'Order not found');
        }
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Error loading order:', err);
        this.error.set('Failed to load order. Please try again.');
        this.isLoading.set(false);
      }
    });
  }

  formatDate(dateStr: string): string {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  getStatusClass(status: string): string {
    return status.toLowerCase();
  }

  getStatusIcon(status: string): string {
    const icons: Record<string, string> = {
      'Pending': 'bi bi-clock',
      'Confirmed': 'bi bi-check',
      'Processing': 'bi bi-gear',
      'Shipped': 'bi bi-truck',
      'Delivered': 'bi bi-check-circle',
      'Cancelled': 'bi bi-x-circle',
      'Refunded': 'bi bi-arrow-return-left'
    };
    return icons[status] || 'bi bi-circle';
  }

  canCancelOrder(): boolean {
    const status = this.order()?.status;
    return status === 'Pending' || status === 'Confirmed';
  }

  isActiveOrder(): boolean {
    const status = this.order()?.status;
    return ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'].includes(status || '');
  }

  getProgressPercentage(): number {
    const status = this.order()?.status;
    const percentages: Record<string, number> = {
      'Pending': 10,
      'Confirmed': 30,
      'Processing': 55,
      'Shipped': 80,
      'Delivered': 100
    };
    return percentages[status || ''] || 0;
  }

  isStepCompleted(stepStatus: string): boolean {
    const currentStatus = this.order()?.status;
    const statusOrder = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'];
    const currentIndex = statusOrder.indexOf(currentStatus || '');
    const stepIndex = statusOrder.indexOf(stepStatus);
    return currentIndex > stepIndex;
  }

  getStepTimestamp(stepStatus: string): string | null {
    const order = this.order();
    if (!order) return null;

    // Map step status to the corresponding timestamp field
    const timestampMap: Record<string, string | undefined> = {
      'Pending': order.createdAt,
      'Confirmed': order.confirmedAt,
      'Processing': order.processingAt,
      'Shipped': order.shippedAt,
      'Delivered': order.deliveredAt
    };

    const timestamp = timestampMap[stepStatus];

    // Only return timestamp if the step is completed or active
    if (timestamp && (this.isStepCompleted(stepStatus) || order.status === stepStatus)) {
      return timestamp;
    }

    return null;
  }

  getTotalItems(): number {
    return (this.order()?.items || []).reduce((sum, item) => sum + item.quantity, 0);
  }

  isSameAddress(): boolean {
    const shipping = this.order()?.shippingAddress;
    const billing = this.order()?.billingAddress;
    if (!billing) return true;
    return (
      shipping?.fullName === billing.fullName &&
      shipping?.addressLine1 === billing.addressLine1 &&
      shipping?.city === billing.city &&
      shipping?.postalCode === billing.postalCode
    );
  }

  formatPaymentMethod(method: string): string {
    const methods: Record<string, string> = {
      'credit_card': 'Credit Card',
      'debit_card': 'Debit Card',
      'paypal': 'PayPal',
      'cod': 'Cash on Delivery',
      'COD': 'Cash on Delivery',
      'Card': 'Credit/Debit Card',
      'bank_transfer': 'Bank Transfer',
      'UPI': 'UPI Payment',
      'NetBanking': 'Net Banking'
    };
    return methods[method] || method;
  }

  getPaymentStatusClass(status: string): string {
    return status.toLowerCase();
  }

  getPaymentStatusIcon(status: string): string {
    const icons: Record<string, string> = {
      'Paid': 'bi bi-check-circle-fill',
      'Pending': 'bi bi-clock-fill',
      'Failed': 'bi bi-x-circle-fill',
      'Refunded': 'bi bi-arrow-return-left',
      'Partially Refunded': 'bi bi-arrow-return-left'
    };
    return icons[status] || 'bi bi-circle';
  }

  cancelOrder() {
    const orderNumber = this.order()?.orderNumber;
    if (confirm(`Are you sure you want to cancel order ${orderNumber}?`)) {
      this.orderService.cancelOrder(this.order()!.id).subscribe({
        next: (response) => {
          if (response.success) {
            this.loadOrder(this.order()!.id);
          }
        },
        error: (err) => {
          console.error('Error cancelling order:', err);
          alert('Failed to cancel order. Please try again.');
        }
      });
    }
  }

  // ---- Returns ----------------------------------------------------

  /** Loads return eligibility (delivered orders only) and any existing returns. */
  private loadReturnInfo(order: OrderDto) {
    // Existing returns for this order (so the customer sees their request status).
    this.returnService.getMyReturns().subscribe({
      next: (returns) => this.orderReturns.set(returns.filter(r => r.orderId === order.id)),
      error: () => this.orderReturns.set([])
    });

    // Only delivered orders can be returned; the server has the final say.
    if (order.status === 'Delivered') {
      this.returnService.getEligibility(order.id).subscribe({
        next: (elig) => this.returnEligibility.set(elig),
        error: () => this.returnEligibility.set(null)
      });
    } else {
      this.returnEligibility.set(null);
    }
  }

  qtyRange(max: number): number[] {
    return Array.from({ length: Math.max(0, max) }, (_, i) => i + 1);
  }

  openReturnModal() {
    // Pre-seed selection state for each returnable item (unselected, qty 1).
    this.selection = {};
    for (const item of this.returnableItems()) {
      this.selection[item.orderItemId] = { selected: false, quantity: 1 };
    }
    this.returnReason = '';
    this.showReturnModal.set(true);
  }

  closeReturnModal() {
    this.showReturnModal.set(false);
  }

  toggleItem(item: ReturnEligibleItem) {
    const cur = this.selection[item.orderItemId] ?? { selected: false, quantity: 1 };
    this.selection[item.orderItemId] = { ...cur, selected: !cur.selected };
  }

  hasSelection(): boolean {
    return Object.values(this.selection).some(s => s.selected && Number(s.quantity) > 0);
  }

  submitReturn() {
    const order = this.order();
    if (!order || !this.hasSelection()) return;

    const items = Object.entries(this.selection)
      .filter(([, s]) => s.selected && Number(s.quantity) > 0)
      .map(([orderItemId, s]) => ({ orderItemId, quantity: Number(s.quantity) }));

    this.submittingReturn.set(true);
    this.returnService.createReturn({ orderId: order.id, reason: this.returnReason?.trim() || undefined, items }).subscribe({
      next: (res) => {
        this.submittingReturn.set(false);
        if (res.success) {
          this.showReturnModal.set(false);
          this.showReturnSuccess.set(true);
          this.loadReturnInfo(order);
        } else {
          this.snack(res.message || 'Could not submit the return request.');
        }
      },
      error: (err) => {
        this.submittingReturn.set(false);
        this.snack(err?.error?.message || 'Could not submit the return request. Please try again.');
      }
    });
  }

  downloadInvoice() {
    this.showInvoice.set(true);
    document.body.style.overflow = 'hidden';
  }

  closeInvoice() {
    this.showInvoice.set(false);
    document.body.style.overflow = '';
  }

  printInvoice() {
    const printContent = this.invoiceContent.nativeElement.innerHTML;
    const originalContent = document.body.innerHTML;
    const printStyles = `
      <style>
        @page { size: A4; margin: 20mm; }
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; }
        .invoice-paper { padding: 0 !important; }
        * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      </style>
    `;

    document.body.innerHTML = printStyles + printContent;
    window.print();
    document.body.innerHTML = originalContent;
    window.location.reload();
  }

  downloadAsPDF() {
    // Uses browser print dialog with Save as PDF option
    const printContent = this.invoiceContent.nativeElement.innerHTML;
    const printWindow = window.open('', '_blank');

    if (printWindow) {
      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Invoice - ${this.order()?.orderNumber}</title>
          <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.1/font/bootstrap-icons.css">
          <style>
            @page { size: A4; margin: 15mm; }
            * { box-sizing: border-box; margin: 0; padding: 0; }
            body {
              font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
              line-height: 1.5;
              color: #1e293b;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            .invoice-paper {
              max-width: 800px;
              margin: 0 auto;
              padding: 40px;
              background: white;
            }
            .invoice-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; }
            .invoice-brand { display: flex; align-items: center; gap: 16px; }
            .invoice-brand-icon { width: 56px; height: 56px; display: flex; align-items: center; justify-content: center; background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%); border-radius: 14px; color: white; font-size: 24px; }
            .brand-name { font-size: 24px; font-weight: 800; color: #0f172a; margin: 0; }
            .brand-tagline { font-size: 13px; color: #64748b; margin: 4px 0 0; }
            .invoice-title-section { text-align: right; }
            .invoice-title { font-size: 32px; font-weight: 800; color: #3b82f6; margin: 0 0 16px; letter-spacing: 2px; }
            .meta-row { display: flex; justify-content: flex-end; gap: 12px; font-size: 14px; margin-bottom: 6px; }
            .meta-label { color: #64748b; }
            .meta-value { font-weight: 600; color: #0f172a; min-width: 120px; text-align: left; }
            .status-badge-invoice { display: inline-block; padding: 4px 10px; border-radius: 4px; font-size: 12px; font-weight: 700; text-transform: uppercase; }
            .status-badge-invoice.paid { background: #dcfce7; color: #15803d; }
            .status-badge-invoice.pending { background: #fef3c7; color: #b45309; }
            .invoice-divider { display: flex; align-items: center; gap: 16px; margin: 24px 0; }
            .divider-line { flex: 1; height: 1px; background: #e2e8f0; }
            .divider-diamond { width: 8px; height: 8px; background: #3b82f6; transform: rotate(45deg); }
            .invoice-addresses { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; margin-bottom: 32px; }
            .address-block { padding: 16px; background: #f8fafc; border-radius: 8px; border-left: 3px solid #3b82f6; }
            .address-block.ship-to { border-left-color: #10b981; }
            .address-block.payment-info { border-left-color: #8b5cf6; }
            .address-title { display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 700; color: #3b82f6; text-transform: uppercase; margin: 0 0 12px; }
            .ship-to .address-title { color: #10b981; }
            .payment-info .address-title { color: #8b5cf6; }
            .address-details p { font-size: 13px; color: #475569; margin: 0 0 4px; }
            .address-details .address-name { font-weight: 700; color: #0f172a; font-size: 15px; }
            .invoice-table { width: 100%; border-collapse: collapse; margin-bottom: 32px; }
            .invoice-table thead tr { background: #1e293b; }
            .invoice-table th { padding: 14px 16px; text-align: left; font-weight: 600; color: white; font-size: 12px; text-transform: uppercase; }
            .invoice-table th:first-child { border-radius: 8px 0 0 0; }
            .invoice-table th:last-child { border-radius: 0 8px 0 0; text-align: right; }
            .invoice-table td { padding: 16px; border-bottom: 1px solid #f1f5f9; color: #475569; }
            .invoice-table .alt-row { background: #fafbfc; }
            .col-qty { text-align: center; }
            .col-price, .col-total { text-align: right; }
            .col-total { font-weight: 700; color: #0f172a; }
            .item-name { font-weight: 600; color: #0f172a; }
            .invoice-summary-section { display: grid; grid-template-columns: 1fr 300px; gap: 32px; margin-bottom: 32px; }
            .invoice-notes { padding: 16px; background: #fffbeb; border-radius: 8px; border-left: 3px solid #f59e0b; }
            .invoice-notes h4 { font-size: 12px; font-weight: 700; color: #d97706; text-transform: uppercase; margin: 0 0 8px; }
            .invoice-notes p { font-size: 13px; color: #78716c; margin: 0; }
            .invoice-totals { background: #f8fafc; border-radius: 8px; padding: 16px; }
            .total-row { display: flex; justify-content: space-between; padding: 8px 0; font-size: 14px; }
            .total-label { color: #64748b; }
            .total-value { font-weight: 600; color: #0f172a; }
            .total-value.free { color: #10b981; }
            .discount .total-value { color: #10b981; }
            .grand-total { margin-top: 8px; padding-top: 12px; border-top: 2px solid #e2e8f0; }
            .grand-total .total-label { font-size: 16px; font-weight: 700; color: #0f172a; }
            .grand-total .total-value { font-size: 20px; font-weight: 800; color: #3b82f6; }
            .invoice-footer { margin-top: 32px; }
            .footer-divider { height: 2px; background: linear-gradient(90deg, #3b82f6, #8b5cf6, #ec4899); margin-bottom: 24px; }
            .footer-content { display: flex; justify-content: space-between; gap: 32px; }
            .footer-contact p { display: flex; align-items: center; gap: 8px; font-size: 13px; color: #64748b; margin: 0 0 6px; }
            .footer-contact i { color: #3b82f6; }
            .footer-message { text-align: right; }
            .thank-you { font-size: 18px; font-weight: 700; color: #0f172a; margin: 0 0 4px; }
            .return-policy { font-size: 12px; color: #94a3b8; margin: 0; }
            .footer-watermark { margin-top: 24px; text-align: center; }
            .footer-watermark span { font-size: 11px; color: #cbd5e1; text-transform: uppercase; }
          </style>
        </head>
        <body>
          ${printContent}
          <script>
            setTimeout(() => {
              window.print();
              window.close();
            }, 500);
          </script>
        </body>
        </html>
      `);
      printWindow.document.close();
    }
  }

  formatInvoiceDate(dateStr: string): string {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  formatShortDate(dateStr: string): string {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  getCurrentDate(): string {
    return new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  contactSupport() {
    this.showSupport.set(true);
  }

  closeSupport() {
    this.showSupport.set(false);
  }

  supportEmailLink(): string {
    return `mailto:${this.supportEmail()}?subject=Order ${this.order()?.orderNumber || ''} Support Request`;
  }

  supportPhoneLink(): string {
    return `tel:${(this.supportPhone() || '').replace(/\s+/g, '')}`;
  }
}
