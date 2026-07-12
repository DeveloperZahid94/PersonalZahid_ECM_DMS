import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { OrderService } from '../../../core/services/order.service';
import { AuthService } from '../../../core/services/auth.service';
import { OrderDto } from '../../../core/models';

@Component({
  selector: 'app-orders',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatDividerModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    MatFormFieldModule,
    MatMenuModule,
    MatTooltipModule
  ],
  template: `
    <div class="orders-page">
      <!-- Hero Section -->
      <section class="hero-section">
        <div class="hero-background">
          <div class="hero-gradient"></div>
          <div class="hero-pattern"></div>
        </div>
        <div class="hero-content">
          <div class="hero-icon">
            <i class="bi bi-box-seam"></i>
          </div>
          <h1 class="hero-title">My Orders</h1>
          <p class="hero-subtitle">Track, manage, and review your order history</p>
        </div>
        <div class="hero-decoration">
          <div class="floating-shape shape-1"></div>
          <div class="floating-shape shape-2"></div>
          <div class="floating-shape shape-3"></div>
        </div>
      </section>

      <div class="orders-container">
        <!-- Stats Summary Cards -->
        @if (!isLoading() && orders().length > 0) {
          <div class="stats-grid">
            <div class="stat-card glass">
              <div class="stat-icon-wrapper blue">
                <i class="bi bi-receipt"></i>
              </div>
              <div class="stat-info">
                <span class="stat-number">{{ orders().length }}</span>
                <span class="stat-label">Total Orders</span>
              </div>
            </div>
            <div class="stat-card glass">
              <div class="stat-icon-wrapper amber">
                <i class="bi bi-hourglass-split"></i>
              </div>
              <div class="stat-info">
                <span class="stat-number">{{ getActiveOrdersCount() }}</span>
                <span class="stat-label">In Progress</span>
              </div>
            </div>
            <div class="stat-card glass">
              <div class="stat-icon-wrapper green">
                <i class="bi bi-check2-circle"></i>
              </div>
              <div class="stat-info">
                <span class="stat-number">{{ getStatusCount('Delivered') }}</span>
                <span class="stat-label">Delivered</span>
              </div>
            </div>
            <div class="stat-card glass">
              <div class="stat-icon-wrapper purple">
                <i class="bi bi-currency-rupee"></i>
              </div>
              <div class="stat-info">
                <span class="stat-number">₹{{ getTotalSpent().toFixed(0) }}</span>
                <span class="stat-label">Total Spent</span>
              </div>
            </div>
          </div>
        }

        <!-- Filter & Sort Bar -->
        <div class="toolbar-section">
          <div class="filter-pills">
            <button class="filter-pill" [class.active]="selectedStatus() === 'all'" (click)="setStatusFilter('all')">
              <span class="pill-text">All</span>
              <span class="pill-badge">{{ orders().length }}</span>
            </button>
            <button class="filter-pill" [class.active]="selectedStatus() === 'Pending'" (click)="setStatusFilter('Pending')">
              <i class="bi bi-clock"></i>
              <span class="pill-text">Pending</span>
              @if (getStatusCount('Pending') > 0) {
                <span class="pill-badge warning">{{ getStatusCount('Pending') }}</span>
              }
            </button>
            <button class="filter-pill" [class.active]="selectedStatus() === 'Processing'" (click)="setStatusFilter('Processing')">
              <i class="bi bi-gear"></i>
              <span class="pill-text">Processing</span>
              @if (getStatusCount('Processing') > 0) {
                <span class="pill-badge info">{{ getStatusCount('Processing') }}</span>
              }
            </button>
            <button class="filter-pill" [class.active]="selectedStatus() === 'Shipped'" (click)="setStatusFilter('Shipped')">
              <i class="bi bi-truck"></i>
              <span class="pill-text">Shipped</span>
              @if (getStatusCount('Shipped') > 0) {
                <span class="pill-badge purple">{{ getStatusCount('Shipped') }}</span>
              }
            </button>
            <button class="filter-pill" [class.active]="selectedStatus() === 'Delivered'" (click)="setStatusFilter('Delivered')">
              <i class="bi bi-check-circle"></i>
              <span class="pill-text">Delivered</span>
              @if (getStatusCount('Delivered') > 0) {
                <span class="pill-badge success">{{ getStatusCount('Delivered') }}</span>
              }
            </button>
          </div>

          <div class="toolbar-actions">
            <div class="sort-dropdown">
              <button class="sort-btn" [matMenuTriggerFor]="sortMenu">
                <i class="bi bi-sort-down"></i>
                <span>{{ getSortLabel() }}</span>
                <i class="bi bi-chevron-down"></i>
              </button>
              <mat-menu #sortMenu="matMenu" class="sort-menu">
                <button mat-menu-item (click)="sortBy = 'newest'; onSortChange()">
                  <i class="bi bi-arrow-down me-2"></i>Newest First
                </button>
                <button mat-menu-item (click)="sortBy = 'oldest'; onSortChange()">
                  <i class="bi bi-arrow-up me-2"></i>Oldest First
                </button>
                <button mat-menu-item (click)="sortBy = 'highest'; onSortChange()">
                  <i class="bi bi-sort-numeric-down me-2"></i>Highest Amount
                </button>
                <button mat-menu-item (click)="sortBy = 'lowest'; onSortChange()">
                  <i class="bi bi-sort-numeric-up me-2"></i>Lowest Amount
                </button>
              </mat-menu>
            </div>
            <button class="refresh-btn" (click)="loadOrders()" [disabled]="isLoading()" matTooltip="Refresh orders">
              <i class="bi bi-arrow-clockwise" [class.spin]="isLoading()"></i>
            </button>
          </div>
        </div>

        <!-- Loading State -->
        @if (isLoading()) {
          <div class="loading-state">
            <div class="loading-spinner">
              <div class="spinner-ring"></div>
              <i class="bi bi-box-seam"></i>
            </div>
            <p class="loading-text">Loading your orders...</p>
          </div>
        }

        <!-- Error State -->
        @if (error() && !isLoading()) {
          <div class="error-state glass">
            <div class="error-icon-wrapper">
              <i class="bi bi-exclamation-triangle"></i>
            </div>
            <h3>Unable to load orders</h3>
            <p>{{ error() }}</p>
            <button class="retry-btn" (click)="loadOrders()">
              <i class="bi bi-arrow-clockwise me-2"></i>
              Try Again
            </button>
          </div>
        }

        <!-- Empty State -->
        @if (!isLoading() && !error() && filteredOrders().length === 0) {
          <div class="empty-state glass">
            <div class="empty-illustration">
              <div class="empty-box">
                <i class="bi bi-box-seam"></i>
              </div>
              <div class="empty-sparkle sparkle-1"></div>
              <div class="empty-sparkle sparkle-2"></div>
              <div class="empty-sparkle sparkle-3"></div>
            </div>
            @if (selectedStatus() === 'all') {
              <h2>No orders yet</h2>
              <p>Your order history will appear here once you make a purchase.</p>
            } @else {
              <h2>No {{ selectedStatus().toLowerCase() }} orders</h2>
              <p>You don't have any orders with this status.</p>
            }
            <button class="shop-now-btn" [routerLink]="['/shop/products']">
              <i class="bi bi-bag me-2"></i>
              Start Shopping
            </button>
          </div>
        }

        <!-- Orders List -->
        @if (!isLoading() && !error() && filteredOrders().length > 0) {
          <div class="orders-list">
            @for (order of filteredOrders(); track order.id; let i = $index) {
              <div class="order-card glass" [style.animation-delay]="(i * 0.05) + 's'" (click)="viewOrderDetail(order.id)">
                <!-- Order Header -->
                <div class="order-card-header">
                  <div class="order-meta">
                    <span class="order-number">{{ order.orderNumber }}</span>
                    <span class="order-date">
                      <i class="bi bi-calendar3"></i>
                      {{ formatDate(order.createdAt) }}
                    </span>
                  </div>
                  <div class="status-chip" [class]="getStatusClass(order.status)">
                    <i [class]="getStatusIcon(order.status)"></i>
                    <span>{{ order.status }}</span>
                  </div>
                </div>

                <!-- Progress Tracker for Active Orders -->
                @if (isActiveOrder(order)) {
                  <div class="progress-tracker">
                    <div class="progress-bar-bg">
                      <div class="progress-bar-fill" [style.width.%]="getProgressPercentage(order.status)"></div>
                    </div>
                    <div class="progress-milestones">
                      <div class="milestone" [class.completed]="isStepCompleted(order.status, 'Confirmed')" [class.current]="order.status === 'Confirmed'">
                        <div class="milestone-dot">
                          <i class="bi bi-check"></i>
                        </div>
                        <span>Confirmed</span>
                      </div>
                      <div class="milestone" [class.completed]="isStepCompleted(order.status, 'Processing')" [class.current]="order.status === 'Processing'">
                        <div class="milestone-dot">
                          <i class="bi bi-check"></i>
                        </div>
                        <span>Processing</span>
                      </div>
                      <div class="milestone" [class.completed]="isStepCompleted(order.status, 'Shipped')" [class.current]="order.status === 'Shipped'">
                        <div class="milestone-dot">
                          <i class="bi bi-check"></i>
                        </div>
                        <span>Shipped</span>
                      </div>
                      <div class="milestone" [class.completed]="isStepCompleted(order.status, 'Delivered')" [class.current]="order.status === 'Delivered'">
                        <div class="milestone-dot">
                          <i class="bi bi-check"></i>
                        </div>
                        <span>Delivered</span>
                      </div>
                    </div>
                  </div>
                }

                <!-- Order Items -->
                <div class="order-items">
                  @for (item of (order.items || []).slice(0, 3); track item.id) {
                    <div class="order-item">
                      <div class="item-image-container">
                        @if (item.productImage) {
                          <img [src]="item.productImage" [alt]="item.productName">
                        } @else {
                          <div class="no-image">
                            <i class="bi bi-image"></i>
                          </div>
                        }
                        <span class="item-quantity">{{ item.quantity }}</span>
                      </div>
                      <div class="item-details">
                        <span class="item-name">{{ item.productName }}</span>
                        <span class="item-price">₹{{ (item.unitPrice * item.quantity).toFixed(2) }}</span>
                      </div>
                    </div>
                  }
                  @if ((order.items || []).length > 3) {
                    <div class="more-items-indicator">
                      <span>+{{ (order.items || []).length - 3 }} more items</span>
                    </div>
                  }
                </div>

                <!-- Order Footer -->
                <div class="order-card-footer">
                  <div class="order-totals">
                    <div class="total-row">
                      <span class="total-label">{{ getTotalItems(order) }} items</span>
                      <span class="payment-badge" [class]="getPaymentStatusClass(order.paymentStatus)">
                        {{ order.paymentStatus }}
                      </span>
                    </div>
                    <div class="total-amount">
                      <span class="currency">₹</span>
                      <span class="amount">{{ (order.totalAmount || 0).toFixed(2) }}</span>
                    </div>
                  </div>
                  <div class="order-actions">
                    @if (canCancelOrder(order)) {
                      <button class="action-btn cancel" matTooltip="Cancel Order" (click)="cancelOrder(order); $event.stopPropagation()">
                        <i class="bi bi-x-lg"></i>
                      </button>
                    }
                    @if (order.status === 'Shipped') {
                      <button class="action-btn track" matTooltip="Track Shipment" (click)="trackOrder(order); $event.stopPropagation()">
                        <i class="bi bi-geo-alt-fill"></i>
                      </button>
                    }
                    <button class="view-details-btn" (click)="viewOrderDetail(order.id); $event.stopPropagation()">
                      <span>View Details</span>
                      <i class="bi bi-arrow-right"></i>
                    </button>
                  </div>
                </div>
              </div>
            }
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .orders-page {
      min-height: calc(100vh - 80px);
      background: var(--go-bg, #0f0f0e);
      color: var(--go-on-surface, #e5e2e1);
      font-family: var(--go-font-body, 'Hanken Grotesk', 'Inter', system-ui, sans-serif);
    }

    /* Hero Section */
    .hero-section {
      position: relative;
      padding: 4rem 1.5rem 5rem;
      overflow: hidden;
      border-bottom: 1px solid var(--go-hairline, rgba(242, 202, 80, 0.12));
    }

    .hero-background {
      position: absolute;
      inset: 0;
      z-index: 0;
    }

    .hero-gradient {
      position: absolute;
      inset: 0;
      background:
        radial-gradient(120% 90% at 50% -10%, rgba(242, 202, 80, 0.12) 0%, transparent 60%),
        linear-gradient(160deg, var(--go-surface-dim, #0c0c0b) 0%, var(--go-bg, #0f0f0e) 55%, var(--go-surface-lowest, #080807) 100%);
    }

    .hero-pattern {
      position: absolute;
      inset: 0;
      background-image: url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23f2ca50' fill-opacity='0.05'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E");
      opacity: 0.6;
    }

    .hero-content {
      position: relative;
      z-index: 2;
      max-width: 1100px;
      margin: 0 auto;
      text-align: center;
    }

    .hero-icon {
      width: 80px;
      height: 80px;
      margin: 0 auto 1.5rem;
      background: var(--go-gold-soft, rgba(242, 202, 80, 0.1));
      backdrop-filter: blur(10px);
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 1px solid var(--go-gold, #f2ca50);
      box-shadow: inset 0 0 0 4px rgba(242, 202, 80, 0.06);
    }

    .hero-icon i {
      font-size: 2.5rem;
      color: var(--go-gold, #f2ca50);
    }

    .hero-title {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-size: 2.75rem;
      font-weight: 700;
      font-style: italic;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0 0 0.75rem;
      letter-spacing: -0.02em;
    }

    .hero-subtitle {
      font-size: 0.8125rem;
      color: var(--go-on-surface-variant, #d0c5af);
      margin: 0;
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: 0.3em;
    }

    .hero-decoration {
      position: absolute;
      inset: 0;
      z-index: 1;
      pointer-events: none;
      overflow: hidden;
    }

    .floating-shape {
      position: absolute;
      border-radius: 50%;
      background: rgba(242, 202, 80, 0.05);
      animation: float 20s ease-in-out infinite;
    }

    .shape-1 {
      width: 300px;
      height: 300px;
      top: -100px;
      right: -50px;
      animation-delay: 0s;
    }

    .shape-2 {
      width: 200px;
      height: 200px;
      bottom: -50px;
      left: 10%;
      animation-delay: -5s;
    }

    .shape-3 {
      width: 150px;
      height: 150px;
      top: 50%;
      left: -30px;
      animation-delay: -10s;
    }

    @keyframes float {
      0%, 100% { transform: translate(0, 0) rotate(0deg); }
      25% { transform: translate(10px, -20px) rotate(5deg); }
      50% { transform: translate(-5px, 10px) rotate(-3deg); }
      75% { transform: translate(15px, 5px) rotate(3deg); }
    }

    /* Container */
    .orders-container {
      max-width: 1100px;
      margin: -2rem auto 0;
      padding: 0 1.5rem 3rem;
      position: relative;
      z-index: 10;
    }

    /* Glass Effect */
    .glass {
      background: var(--go-surface-container, #1a1918);
      backdrop-filter: blur(20px);
      border: 1px solid var(--go-outline-variant, #4d4635);
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
    }

    /* Stats Grid */
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 1rem;
      margin-bottom: 1.5rem;
    }

    @media (min-width: 768px) {
      .stats-grid {
        grid-template-columns: repeat(4, 1fr);
      }
    }

    .stat-card {
      padding: 1.25rem;
      border-radius: 4px;
      display: flex;
      align-items: center;
      gap: 1rem;
      transition: all 0.3s ease;
    }

    .stat-card:hover {
      transform: translateY(-2px);
      border-color: var(--go-gold, #f2ca50);
      background: var(--go-surface-high, #242321);
    }

    .stat-icon-wrapper {
      width: 52px;
      height: 52px;
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      background: var(--go-gold-soft, rgba(242, 202, 80, 0.1));
      border: 1px solid var(--go-hairline, rgba(242, 202, 80, 0.12));
    }

    .stat-icon-wrapper i {
      font-size: 1.5rem;
    }

    .stat-icon-wrapper.blue {
      color: var(--go-gold, #f2ca50);
    }

    .stat-icon-wrapper.amber {
      color: var(--go-gold, #f2ca50);
    }

    .stat-icon-wrapper.green {
      color: var(--go-success, #7fce8c);
    }

    .stat-icon-wrapper.purple {
      color: var(--go-secondary, #e6bead);
    }

    .stat-info {
      display: flex;
      flex-direction: column;
    }

    .stat-number {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-size: 1.75rem;
      font-weight: 700;
      color: var(--go-gold, #f2ca50);
      line-height: 1.2;
    }

    .stat-label {
      font-size: 0.6875rem;
      color: var(--go-on-surface-variant, #d0c5af);
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: 0.12em;
    }

    /* Toolbar Section */
    .toolbar-section {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 1rem;
      margin-bottom: 1.5rem;
      padding: 1rem 1.25rem;
      background: var(--go-surface-container, #1a1918);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 4px;
    }

    .filter-pills {
      display: flex;
      gap: 0.5rem;
      flex-wrap: wrap;
    }

    .filter-pill {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.5rem 1rem;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 100px;
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--go-on-surface-variant, #d0c5af);
      cursor: pointer;
      transition: all 0.2s ease;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }

    .filter-pill:hover {
      border-color: var(--go-gold, #f2ca50);
      color: var(--go-gold, #f2ca50);
    }

    .filter-pill.active {
      background: var(--go-gold, #f2ca50);
      color: var(--go-on-gold, #3c2f00);
      border-color: var(--go-gold, #f2ca50);
    }

    .filter-pill i {
      font-size: 0.875rem;
    }

    .pill-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 20px;
      height: 20px;
      padding: 0 6px;
      background: rgba(242, 202, 80, 0.12);
      color: var(--go-gold, #f2ca50);
      border-radius: 100px;
      font-size: 0.6875rem;
      font-weight: 700;
    }

    .filter-pill.active .pill-badge {
      background: rgba(60, 47, 0, 0.25);
      color: var(--go-on-gold, #3c2f00);
    }

    .pill-badge.warning { background: rgba(242, 202, 80, 0.15); color: var(--go-gold, #f2ca50); }
    .pill-badge.info { background: rgba(230, 190, 173, 0.15); color: var(--go-secondary, #e6bead); }
    .pill-badge.purple { background: rgba(230, 190, 173, 0.15); color: var(--go-secondary, #e6bead); }
    .pill-badge.success { background: rgba(127, 206, 140, 0.15); color: var(--go-success, #7fce8c); }

    .toolbar-actions {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    .sort-btn {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.5rem 1rem;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 4px;
      font-size: 0.8125rem;
      font-weight: 500;
      color: var(--go-on-surface-variant, #d0c5af);
      cursor: pointer;
      transition: all 0.2s;
    }

    .sort-btn:hover {
      border-color: var(--go-gold, #f2ca50);
      color: var(--go-gold, #f2ca50);
    }

    .sort-btn i:last-child {
      font-size: 0.625rem;
      margin-left: 0.25rem;
    }

    .refresh-btn {
      width: 40px;
      height: 40px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 4px;
      color: var(--go-on-surface-variant, #d0c5af);
      cursor: pointer;
      transition: all 0.2s;
    }

    .refresh-btn:hover:not(:disabled) {
      border-color: var(--go-gold, #f2ca50);
      color: var(--go-gold, #f2ca50);
    }

    .refresh-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .refresh-btn i.spin {
      animation: spin 1s linear infinite;
    }

    @keyframes spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }

    /* Loading State */
    .loading-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 5rem 2rem;
      gap: 1.5rem;
    }

    .loading-spinner {
      position: relative;
      width: 80px;
      height: 80px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .spinner-ring {
      position: absolute;
      inset: 0;
      border: 3px solid var(--go-outline-variant, #4d4635);
      border-top-color: var(--go-gold, #f2ca50);
      border-radius: 50%;
      animation: spin 1s linear infinite;
    }

    .loading-spinner i {
      font-size: 2rem;
      color: var(--go-gold, #f2ca50);
    }

    .loading-text {
      font-size: 0.8125rem;
      color: var(--go-on-surface-variant, #d0c5af);
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: 0.2em;
    }

    /* Error State */
    .error-state {
      max-width: 480px;
      margin: 0 auto;
      padding: 3rem 2rem;
      border-radius: 20px;
      text-align: center;
    }

    .error-icon-wrapper {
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

    .error-icon-wrapper i {
      font-size: 2.5rem;
      color: var(--go-error, #ffb4ab);
    }

    .error-state h3 {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-size: 1.5rem;
      font-weight: 700;
      font-style: italic;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0 0 0.5rem;
    }

    .error-state p {
      color: var(--go-on-surface-variant, #d0c5af);
      margin: 0 0 1.5rem;
    }

    .retry-btn {
      display: inline-flex;
      align-items: center;
      padding: 0.875rem 2rem;
      background: var(--go-gold, #f2ca50);
      color: var(--go-on-gold, #3c2f00);
      border: none;
      border-radius: 4px;
      font-size: 0.75rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.2s;
      text-transform: uppercase;
      letter-spacing: 0.15em;
    }

    .retry-btn:hover {
      transform: translateY(-2px);
      filter: brightness(1.1);
    }

    /* Empty State */
    .empty-state {
      max-width: 480px;
      margin: 0 auto;
      padding: 3rem 2rem;
      border-radius: 20px;
      text-align: center;
    }

    .empty-illustration {
      position: relative;
      width: 120px;
      height: 120px;
      margin: 0 auto 1.5rem;
    }

    .empty-box {
      width: 100%;
      height: 100%;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid var(--go-hairline, rgba(242, 202, 80, 0.12));
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .empty-box i {
      font-size: 3.5rem;
      color: var(--go-gold, #f2ca50);
    }

    .empty-sparkle {
      position: absolute;
      width: 12px;
      height: 12px;
      background: var(--go-gold, #f2ca50);
      border-radius: 50%;
      animation: sparkle 2s ease-in-out infinite;
    }

    .sparkle-1 { top: 0; right: 10px; animation-delay: 0s; }
    .sparkle-2 { top: 30%; right: -5px; animation-delay: 0.5s; }
    .sparkle-3 { bottom: 10px; left: 5px; animation-delay: 1s; }

    @keyframes sparkle {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(0.5); opacity: 0.5; }
    }

    .empty-state h2 {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-size: 1.75rem;
      font-weight: 700;
      font-style: italic;
      color: var(--go-on-surface, #e5e2e1);
      margin: 0 0 0.5rem;
    }

    .empty-state p {
      color: var(--go-on-surface-variant, #d0c5af);
      margin: 0 0 2rem;
      line-height: 1.6;
    }

    .shop-now-btn {
      display: inline-flex;
      align-items: center;
      padding: 0.875rem 2rem;
      background: var(--go-gold, #f2ca50);
      color: var(--go-on-gold, #3c2f00);
      border: none;
      border-radius: 4px;
      font-size: 0.75rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.3s;
      text-decoration: none;
      text-transform: uppercase;
      letter-spacing: 0.15em;
    }

    .shop-now-btn:hover {
      transform: translateY(-2px);
      filter: brightness(1.1);
      color: var(--go-on-gold, #3c2f00);
    }

    /* Orders List */
    .orders-list {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .order-card {
      border-radius: 4px;
      padding: 1.5rem;
      cursor: pointer;
      transition: all 0.3s ease;
      animation: slideUp 0.4s ease-out backwards;
      position: relative;
    }

    .order-card::before {
      content: '';
      position: absolute;
      inset: 4px;
      border: 1px solid var(--go-hairline, rgba(242, 202, 80, 0.12));
      pointer-events: none;
      border-radius: 2px;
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

    .order-card:hover {
      transform: translateY(-4px);
      background: var(--go-surface-high, #242321);
      border-color: var(--go-gold, #f2ca50);
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
    }

    /* Order Card Header */
    .order-card-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 1rem;
      flex-wrap: wrap;
      gap: 0.75rem;
    }

    .order-meta {
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
    }

    .order-number {
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
      font-size: 1.25rem;
      font-weight: 700;
      color: var(--go-on-surface, #e5e2e1);
      letter-spacing: -0.01em;
    }

    .order-date {
      display: flex;
      align-items: center;
      gap: 0.375rem;
      font-size: 0.75rem;
      color: var(--go-on-surface-variant, #d0c5af);
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }

    .order-date i {
      font-size: 0.75rem;
    }

    .status-chip {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.5rem 1rem;
      border-radius: 100px;
      font-size: 0.6875rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid var(--go-outline-variant, #4d4635);
      color: var(--go-on-surface-variant, #d0c5af);
    }

    .status-chip i {
      font-size: 0.875rem;
    }

    .status-chip.pending {
      background: rgba(242, 202, 80, 0.1);
      border-color: rgba(242, 202, 80, 0.3);
      color: var(--go-gold, #f2ca50);
    }

    .status-chip.confirmed {
      background: rgba(230, 190, 173, 0.1);
      border-color: rgba(230, 190, 173, 0.3);
      color: var(--go-secondary, #e6bead);
    }

    .status-chip.processing {
      background: rgba(230, 190, 173, 0.1);
      border-color: rgba(230, 190, 173, 0.3);
      color: var(--go-secondary, #e6bead);
    }

    .status-chip.shipped {
      background: rgba(242, 202, 80, 0.12);
      border-color: rgba(242, 202, 80, 0.35);
      color: var(--go-gold, #f2ca50);
    }

    .status-chip.delivered {
      background: rgba(127, 206, 140, 0.12);
      border-color: rgba(127, 206, 140, 0.3);
      color: var(--go-success, #7fce8c);
    }

    .status-chip.cancelled {
      background: rgba(255, 180, 171, 0.1);
      border-color: rgba(255, 180, 171, 0.3);
      color: var(--go-error, #ffb4ab);
    }

    .status-chip.refunded {
      background: var(--go-surface-low, #1c1b1b);
      border-color: var(--go-outline-variant, #4d4635);
      color: var(--go-on-surface-variant, #d0c5af);
    }

    /* Progress Tracker */
    .progress-tracker {
      padding: 1rem;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid var(--go-hairline, rgba(242, 202, 80, 0.12));
      border-radius: 4px;
      margin-bottom: 1rem;
    }

    .progress-bar-bg {
      height: 6px;
      background: var(--go-surface-highest, #353534);
      border-radius: 3px;
      margin-bottom: 1rem;
      overflow: hidden;
    }

    .progress-bar-fill {
      height: 100%;
      background: linear-gradient(90deg, var(--go-gold-container, #d4af37) 0%, var(--go-gold, #f2ca50) 100%);
      border-radius: 3px;
      transition: width 0.6s ease;
    }

    .progress-milestones {
      display: flex;
      justify-content: space-between;
    }

    .milestone {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.5rem;
      flex: 1;
    }

    .milestone-dot {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: var(--go-surface-highest, #353534);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.3s;
    }

    .milestone-dot i {
      font-size: 0.75rem;
      color: transparent;
    }

    .milestone.completed .milestone-dot {
      background: var(--go-gold, #f2ca50);
    }

    .milestone.completed .milestone-dot i {
      color: var(--go-on-gold, #3c2f00);
    }

    .milestone.current .milestone-dot {
      background: var(--go-bg, #0f0f0e);
      border: 3px solid var(--go-gold, #f2ca50);
      box-shadow: 0 0 0 4px rgba(242, 202, 80, 0.2);
    }

    .milestone span {
      font-size: 0.6875rem;
      font-weight: 600;
      color: var(--go-on-surface-faint, rgba(208, 197, 175, 0.6));
      text-transform: uppercase;
      letter-spacing: 0.03em;
      text-align: center;
    }

    .milestone.completed span,
    .milestone.current span {
      color: var(--go-on-surface-variant, #d0c5af);
    }

    /* Order Items */
    .order-items {
      display: flex;
      gap: 0.75rem;
      padding: 1rem 0;
      overflow-x: auto;
      scrollbar-width: none;
    }

    .order-items::-webkit-scrollbar {
      display: none;
    }

    .order-item {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.75rem;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid var(--go-hairline, rgba(242, 202, 80, 0.12));
      border-radius: 4px;
      min-width: 200px;
      flex-shrink: 0;
    }

    .item-image-container {
      position: relative;
      flex-shrink: 0;
    }

    .item-image-container img {
      width: 56px;
      height: 56px;
      border-radius: 2px;
      object-fit: cover;
      border: 1px solid var(--go-outline-variant, #4d4635);
    }

    .item-image-container .no-image {
      width: 56px;
      height: 56px;
      border-radius: 2px;
      background: var(--go-surface-highest, #353534);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--go-on-surface-faint, rgba(208, 197, 175, 0.6));
    }

    .item-quantity {
      position: absolute;
      top: -6px;
      right: -6px;
      min-width: 20px;
      height: 20px;
      padding: 0 5px;
      background: var(--go-gold, #f2ca50);
      color: var(--go-on-gold, #3c2f00);
      border-radius: 100px;
      font-size: 0.6875rem;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .item-details {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      min-width: 0;
    }

    .item-name {
      font-size: 0.875rem;
      font-weight: 600;
      color: var(--go-on-surface, #e5e2e1);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 110px;
    }

    .item-price {
      font-size: 0.8125rem;
      color: var(--go-gold, #f2ca50);
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
    }

    .more-items-indicator {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0 1rem;
      color: var(--go-gold, #f2ca50);
      font-size: 0.8125rem;
      font-weight: 600;
      white-space: nowrap;
    }

    /* Order Card Footer */
    .order-card-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-top: 1rem;
      border-top: 1px solid var(--go-outline-variant, #4d4635);
      flex-wrap: wrap;
      gap: 1rem;
    }

    .order-totals {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    .total-row {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    .total-label {
      font-size: 0.75rem;
      color: var(--go-on-surface-variant, #d0c5af);
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }

    .payment-badge {
      display: inline-flex;
      padding: 0.25rem 0.625rem;
      border-radius: 2px;
      font-size: 0.6875rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      border: 1px solid var(--go-outline-variant, #4d4635);
    }

    .payment-badge.paid {
      background: rgba(127, 206, 140, 0.12);
      border-color: rgba(127, 206, 140, 0.3);
      color: var(--go-success, #7fce8c);
    }

    .payment-badge.pending {
      background: rgba(242, 202, 80, 0.1);
      border-color: rgba(242, 202, 80, 0.3);
      color: var(--go-gold, #f2ca50);
    }

    .payment-badge.failed {
      background: rgba(255, 180, 171, 0.1);
      border-color: rgba(255, 180, 171, 0.3);
      color: var(--go-error, #ffb4ab);
    }

    .payment-badge.refunded {
      background: var(--go-surface-low, #1c1b1b);
      border-color: var(--go-outline-variant, #4d4635);
      color: var(--go-on-surface-variant, #d0c5af);
    }

    .total-amount {
      display: flex;
      align-items: baseline;
    }

    .total-amount .currency {
      font-size: 1rem;
      font-weight: 600;
      color: var(--go-gold, #f2ca50);
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
    }

    .total-amount .amount {
      font-size: 1.75rem;
      font-weight: 700;
      color: var(--go-gold, #f2ca50);
      margin-left: 2px;
      font-family: var(--go-font-display, 'Playfair Display', Georgia, serif);
    }

    .order-actions {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .action-btn {
      width: 40px;
      height: 40px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--go-surface-low, #1c1b1b);
      border: 1px solid var(--go-outline-variant, #4d4635);
      border-radius: 4px;
      color: var(--go-on-surface-variant, #d0c5af);
      cursor: pointer;
      transition: all 0.2s;
    }

    .action-btn:hover {
      border-color: var(--go-gold, #f2ca50);
      color: var(--go-gold, #f2ca50);
    }

    .action-btn.cancel:hover {
      border-color: var(--go-error, #ffb4ab);
      color: var(--go-error, #ffb4ab);
    }

    .action-btn.track {
      color: var(--go-gold, #f2ca50);
      border-color: rgba(242, 202, 80, 0.3);
    }

    .action-btn.track:hover {
      background: var(--go-gold-soft, rgba(242, 202, 80, 0.1));
    }

    .view-details-btn {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.75rem 1.5rem;
      background: var(--go-gold, #f2ca50);
      color: var(--go-on-gold, #3c2f00);
      border: none;
      border-radius: 4px;
      font-size: 0.6875rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.2s;
      text-transform: uppercase;
      letter-spacing: 0.12em;
    }

    .view-details-btn:hover {
      transform: translateY(-2px);
      filter: brightness(1.1);
    }

    .view-details-btn i {
      font-size: 0.75rem;
      transition: transform 0.2s;
    }

    .view-details-btn:hover i {
      transform: translateX(3px);
    }

    /* Responsive */
    @media (max-width: 768px) {
      .hero-section {
        padding: 2.5rem 1rem 3.5rem;
      }

      .hero-icon {
        width: 64px;
        height: 64px;
        border-radius: 18px;
      }

      .hero-icon i {
        font-size: 2rem;
      }

      .hero-title {
        font-size: 1.75rem;
      }

      .hero-subtitle {
        font-size: 1rem;
      }

      .orders-container {
        padding: 0 1rem 2rem;
      }

      .toolbar-section {
        flex-direction: column;
        align-items: stretch;
      }

      .filter-pills {
        overflow-x: auto;
        padding-bottom: 0.5rem;
        -ms-overflow-style: none;
        scrollbar-width: none;
      }

      .filter-pills::-webkit-scrollbar {
        display: none;
      }

      .toolbar-actions {
        justify-content: flex-end;
      }

      .order-card {
        padding: 1.25rem;
      }

      .progress-milestones {
        gap: 0.25rem;
      }

      .milestone span {
        font-size: 0.5625rem;
      }

      .order-card-footer {
        flex-direction: column;
        align-items: stretch;
      }

      .order-actions {
        justify-content: flex-end;
      }
    }

    @media (max-width: 480px) {
      .filter-pill .pill-text {
        display: none;
      }

      .filter-pill.active .pill-text {
        display: inline;
      }

      .filter-pill {
        padding: 0.5rem 0.75rem;
      }

      .sort-btn span {
        display: none;
      }

      .stat-card {
        padding: 1rem;
      }

      .stat-number {
        font-size: 1.25rem;
      }

      .stat-label {
        font-size: 0.75rem;
      }
    }
  `]
})
export class OrdersComponent implements OnInit {
  private orderService = inject(OrderService);
  private authService = inject(AuthService);
  private router = inject(Router);

  orders = signal<OrderDto[]>([]);
  isLoading = signal(false);
  error = signal<string | null>(null);
  selectedStatus = signal<string>('all');
  sortBy = 'newest';

  filteredOrders = computed(() => {
    let result = this.orders() || [];

    // Filter by status
    if (this.selectedStatus() !== 'all') {
      result = result.filter(o => o.status === this.selectedStatus());
    }

    // Sort
    result = [...result].sort((a, b) => {
      switch (this.sortBy) {
        case 'oldest':
          return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
        case 'highest':
          return (b.totalAmount || 0) - (a.totalAmount || 0);
        case 'lowest':
          return (a.totalAmount || 0) - (b.totalAmount || 0);
        case 'newest':
        default:
          return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      }
    });

    return result;
  });

  ngOnInit() {
    this.loadOrders();
  }

  loadOrders() {
    const userId = this.authService.getUserId();
    if (!userId) {
      this.error.set('Please log in to view your orders');
      return;
    }

    this.isLoading.set(true);
    this.error.set(null);

    this.orderService.getByUser(userId).subscribe({
      next: (response: any) => {
        console.log('Orders API response:', response);
        if (response.success) {
          // Handle both response formats: response.data.orders or response.data (if array directly)
          const ordersData = response.data?.orders || (Array.isArray(response.data) ? response.data : []);
          console.log('Orders data:', ordersData);
          this.orders.set(ordersData);
        } else {
          this.error.set(response.message || 'Failed to load orders');
        }
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Error loading orders:', err);
        this.error.set('Failed to load orders. Please try again.');
        this.isLoading.set(false);
      }
    });
  }

  setStatusFilter(status: string) {
    this.selectedStatus.set(status);
  }

  onSortChange() {
    // Trigger recomputation by updating signal
    this.orders.set([...this.orders()]);
  }

  getSortLabel(): string {
    const labels: Record<string, string> = {
      'newest': 'Newest',
      'oldest': 'Oldest',
      'highest': 'Highest',
      'lowest': 'Lowest'
    };
    return labels[this.sortBy] || 'Sort';
  }

  getStatusCount(status: string): number {
    return this.orders().filter(o => o.status === status).length;
  }

  getActiveOrdersCount(): number {
    const activeStatuses = ['Pending', 'Confirmed', 'Processing', 'Shipped'];
    return this.orders().filter(o => activeStatuses.includes(o.status)).length;
  }

  getTotalSpent(): number {
    return this.orders()
      .filter(o => o.status !== 'Cancelled' && o.status !== 'Refunded')
      .reduce((sum, o) => sum + o.totalAmount, 0);
  }

  getTotalItems(order: OrderDto): number {
    return (order.items || []).reduce((sum, item) => sum + item.quantity, 0);
  }

  formatDate(dateStr: string): string {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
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

  getPaymentStatusClass(status: string): string {
    return status.toLowerCase();
  }

  canCancelOrder(order: OrderDto): boolean {
    return ['Pending', 'Confirmed'].includes(order.status);
  }

  isActiveOrder(order: OrderDto): boolean {
    return ['Confirmed', 'Processing', 'Shipped'].includes(order.status);
  }

  getProgressPercentage(status: string): number {
    const percentages: Record<string, number> = {
      'Pending': 0,
      'Confirmed': 25,
      'Processing': 50,
      'Shipped': 75,
      'Delivered': 100
    };
    return percentages[status] || 0;
  }

  isStepCompleted(currentStatus: string, stepStatus: string): boolean {
    const statusOrder = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'];
    const currentIndex = statusOrder.indexOf(currentStatus);
    const stepIndex = statusOrder.indexOf(stepStatus);
    return currentIndex > stepIndex;
  }

  viewOrderDetail(orderId: string) {
    this.router.navigate(['/shop/orders', orderId]);
  }

  cancelOrder(order: OrderDto) {
    if (confirm(`Are you sure you want to cancel order ${order.orderNumber}?`)) {
      this.orderService.cancelOrder(order.id).subscribe({
        next: (response) => {
          if (response.success) {
            this.loadOrders();
          }
        },
        error: (err) => {
          console.error('Error cancelling order:', err);
          alert('Failed to cancel order. Please try again.');
        }
      });
    }
  }

  trackOrder(order: OrderDto) {
    // Navigate to order detail with tracking info
    this.router.navigate(['/shop/orders', order.id], { queryParams: { tab: 'tracking' } });
  }
}
