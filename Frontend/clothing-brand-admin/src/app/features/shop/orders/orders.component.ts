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
      background: #f8fafc;
    }

    /* Hero Section */
    .hero-section {
      position: relative;
      padding: 3rem 1.5rem 4rem;
      overflow: hidden;
    }

    .hero-background {
      position: absolute;
      inset: 0;
      z-index: 0;
    }

    .hero-gradient {
      position: absolute;
      inset: 0;
      background: linear-gradient(135deg, #1e40af 0%, #3b82f6 50%, #0ea5e9 100%);
    }

    .hero-pattern {
      position: absolute;
      inset: 0;
      background-image: url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.05'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E");
      opacity: 0.5;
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
      background: rgba(255, 255, 255, 0.15);
      backdrop-filter: blur(10px);
      border-radius: 24px;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 1px solid rgba(255, 255, 255, 0.2);
    }

    .hero-icon i {
      font-size: 2.5rem;
      color: white;
    }

    .hero-title {
      font-size: 2.5rem;
      font-weight: 800;
      color: white;
      margin: 0 0 0.75rem;
      letter-spacing: -0.025em;
    }

    .hero-subtitle {
      font-size: 1.125rem;
      color: rgba(255, 255, 255, 0.85);
      margin: 0;
      font-weight: 500;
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
      background: rgba(255, 255, 255, 0.1);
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
      background: rgba(255, 255, 255, 0.95);
      backdrop-filter: blur(20px);
      border: 1px solid rgba(255, 255, 255, 0.8);
      box-shadow: 0 4px 24px rgba(0, 0, 0, 0.06), 0 1px 2px rgba(0, 0, 0, 0.04);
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
      border-radius: 16px;
      display: flex;
      align-items: center;
      gap: 1rem;
      transition: all 0.3s ease;
    }

    .stat-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
    }

    .stat-icon-wrapper {
      width: 52px;
      height: 52px;
      border-radius: 14px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .stat-icon-wrapper i {
      font-size: 1.5rem;
    }

    .stat-icon-wrapper.blue {
      background: linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%);
      color: #2563eb;
    }

    .stat-icon-wrapper.amber {
      background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%);
      color: #d97706;
    }

    .stat-icon-wrapper.green {
      background: linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%);
      color: #16a34a;
    }

    .stat-icon-wrapper.purple {
      background: linear-gradient(135deg, #ede9fe 0%, #ddd6fe 100%);
      color: #7c3aed;
    }

    .stat-info {
      display: flex;
      flex-direction: column;
    }

    .stat-number {
      font-size: 1.5rem;
      font-weight: 800;
      color: #0f172a;
      line-height: 1.2;
    }

    .stat-label {
      font-size: 0.8125rem;
      color: #64748b;
      font-weight: 500;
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
      background: white;
      border-radius: 16px;
      box-shadow: 0 2px 12px rgba(0, 0, 0, 0.04);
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
      background: #f1f5f9;
      border: none;
      border-radius: 100px;
      font-size: 0.875rem;
      font-weight: 600;
      color: #64748b;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .filter-pill:hover {
      background: #e2e8f0;
      color: #475569;
    }

    .filter-pill.active {
      background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
      color: white;
      box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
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
      background: rgba(0, 0, 0, 0.1);
      border-radius: 100px;
      font-size: 0.6875rem;
      font-weight: 700;
    }

    .filter-pill.active .pill-badge {
      background: rgba(255, 255, 255, 0.25);
    }

    .pill-badge.warning { background: #fef3c7; color: #b45309; }
    .pill-badge.info { background: #dbeafe; color: #1d4ed8; }
    .pill-badge.purple { background: #ede9fe; color: #7c3aed; }
    .pill-badge.success { background: #dcfce7; color: #15803d; }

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
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      font-size: 0.875rem;
      font-weight: 500;
      color: #475569;
      cursor: pointer;
      transition: all 0.2s;
    }

    .sort-btn:hover {
      background: #f1f5f9;
      border-color: #cbd5e1;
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
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      color: #64748b;
      cursor: pointer;
      transition: all 0.2s;
    }

    .refresh-btn:hover:not(:disabled) {
      background: #f1f5f9;
      color: #3b82f6;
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
      border: 3px solid #e2e8f0;
      border-top-color: #3b82f6;
      border-radius: 50%;
      animation: spin 1s linear infinite;
    }

    .loading-spinner i {
      font-size: 2rem;
      color: #3b82f6;
    }

    .loading-text {
      font-size: 1rem;
      color: #64748b;
      font-weight: 500;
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
      background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .error-icon-wrapper i {
      font-size: 2.5rem;
      color: #dc2626;
    }

    .error-state h3 {
      font-size: 1.375rem;
      font-weight: 700;
      color: #0f172a;
      margin: 0 0 0.5rem;
    }

    .error-state p {
      color: #64748b;
      margin: 0 0 1.5rem;
    }

    .retry-btn {
      display: inline-flex;
      align-items: center;
      padding: 0.75rem 1.5rem;
      background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
      color: white;
      border: none;
      border-radius: 12px;
      font-size: 0.9375rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
    }

    .retry-btn:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 20px rgba(59, 130, 246, 0.35);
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
      background: linear-gradient(135deg, #e0e7ff 0%, #c7d2fe 100%);
      border-radius: 30px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .empty-box i {
      font-size: 3.5rem;
      color: #6366f1;
    }

    .empty-sparkle {
      position: absolute;
      width: 12px;
      height: 12px;
      background: #fbbf24;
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
      font-size: 1.5rem;
      font-weight: 700;
      color: #0f172a;
      margin: 0 0 0.5rem;
    }

    .empty-state p {
      color: #64748b;
      margin: 0 0 2rem;
      line-height: 1.6;
    }

    .shop-now-btn {
      display: inline-flex;
      align-items: center;
      padding: 0.875rem 2rem;
      background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
      color: white;
      border: none;
      border-radius: 12px;
      font-size: 1rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.3s;
      text-decoration: none;
    }

    .shop-now-btn:hover {
      transform: translateY(-2px);
      box-shadow: 0 12px 28px rgba(59, 130, 246, 0.4);
      color: white;
    }

    /* Orders List */
    .orders-list {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .order-card {
      border-radius: 20px;
      padding: 1.5rem;
      cursor: pointer;
      transition: all 0.3s ease;
      animation: slideUp 0.4s ease-out backwards;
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
      box-shadow: 0 12px 40px rgba(0, 0, 0, 0.1);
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
      font-family: 'JetBrains Mono', 'Roboto Mono', monospace;
      font-size: 1.125rem;
      font-weight: 700;
      color: #0f172a;
      letter-spacing: -0.01em;
    }

    .order-date {
      display: flex;
      align-items: center;
      gap: 0.375rem;
      font-size: 0.8125rem;
      color: #64748b;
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
      font-size: 0.8125rem;
      font-weight: 600;
    }

    .status-chip i {
      font-size: 0.875rem;
    }

    .status-chip.pending {
      background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%);
      color: #b45309;
    }

    .status-chip.confirmed {
      background: linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%);
      color: #1d4ed8;
    }

    .status-chip.processing {
      background: linear-gradient(135deg, #e0e7ff 0%, #c7d2fe 100%);
      color: #4338ca;
    }

    .status-chip.shipped {
      background: linear-gradient(135deg, #ede9fe 0%, #ddd6fe 100%);
      color: #6d28d9;
    }

    .status-chip.delivered {
      background: linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%);
      color: #15803d;
    }

    .status-chip.cancelled {
      background: linear-gradient(135deg, #fee2e2 0%, #fecaca 100%);
      color: #dc2626;
    }

    .status-chip.refunded {
      background: linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%);
      color: #475569;
    }

    /* Progress Tracker */
    .progress-tracker {
      padding: 1rem;
      background: #f8fafc;
      border-radius: 12px;
      margin-bottom: 1rem;
    }

    .progress-bar-bg {
      height: 6px;
      background: #e2e8f0;
      border-radius: 3px;
      margin-bottom: 1rem;
      overflow: hidden;
    }

    .progress-bar-fill {
      height: 100%;
      background: linear-gradient(90deg, #3b82f6 0%, #10b981 100%);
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
      background: #e2e8f0;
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
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
    }

    .milestone.completed .milestone-dot i {
      color: white;
    }

    .milestone.current .milestone-dot {
      background: white;
      border: 3px solid #3b82f6;
      box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.2);
    }

    .milestone span {
      font-size: 0.6875rem;
      font-weight: 600;
      color: #94a3b8;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      text-align: center;
    }

    .milestone.completed span,
    .milestone.current span {
      color: #475569;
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
      background: #f8fafc;
      border-radius: 12px;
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
      border-radius: 10px;
      object-fit: cover;
    }

    .item-image-container .no-image {
      width: 56px;
      height: 56px;
      border-radius: 10px;
      background: #e2e8f0;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #94a3b8;
    }

    .item-quantity {
      position: absolute;
      top: -6px;
      right: -6px;
      min-width: 20px;
      height: 20px;
      padding: 0 5px;
      background: #3b82f6;
      color: white;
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
      color: #0f172a;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 110px;
    }

    .item-price {
      font-size: 0.8125rem;
      color: #64748b;
    }

    .more-items-indicator {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0 1rem;
      color: #3b82f6;
      font-size: 0.875rem;
      font-weight: 600;
      white-space: nowrap;
    }

    /* Order Card Footer */
    .order-card-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-top: 1rem;
      border-top: 1px solid #f1f5f9;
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
      font-size: 0.8125rem;
      color: #64748b;
    }

    .payment-badge {
      display: inline-flex;
      padding: 0.25rem 0.625rem;
      border-radius: 6px;
      font-size: 0.6875rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }

    .payment-badge.paid {
      background: #dcfce7;
      color: #15803d;
    }

    .payment-badge.pending {
      background: #fef3c7;
      color: #b45309;
    }

    .payment-badge.failed {
      background: #fee2e2;
      color: #dc2626;
    }

    .payment-badge.refunded {
      background: #f1f5f9;
      color: #475569;
    }

    .total-amount {
      display: flex;
      align-items: baseline;
    }

    .total-amount .currency {
      font-size: 1rem;
      font-weight: 600;
      color: #64748b;
    }

    .total-amount .amount {
      font-size: 1.5rem;
      font-weight: 800;
      color: #0f172a;
      margin-left: 2px;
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
      background: #f1f5f9;
      border: none;
      border-radius: 10px;
      color: #64748b;
      cursor: pointer;
      transition: all 0.2s;
    }

    .action-btn:hover {
      background: #e2e8f0;
      color: #0f172a;
    }

    .action-btn.cancel:hover {
      background: #fee2e2;
      color: #dc2626;
    }

    .action-btn.track {
      color: #3b82f6;
    }

    .action-btn.track:hover {
      background: #dbeafe;
    }

    .view-details-btn {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.625rem 1.25rem;
      background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
      color: white;
      border: none;
      border-radius: 10px;
      font-size: 0.875rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
    }

    .view-details-btn:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(59, 130, 246, 0.35);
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
