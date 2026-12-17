import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { DeliveryService } from '../../../core/services/delivery.service';
import {
  DeliveryOverview,
  DeliveryAgent,
  OrderReadyForAssignment,
  CreateDeliveryAssignmentDto,
  DeliveryAssignment
} from '../../../core/models/delivery.model';
import { BreadcrumbComponent, BreadcrumbItem } from '../../../shared/components/breadcrumb/breadcrumb.component';

@Component({
  selector: 'app-admin-overview',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatPaginatorModule, BreadcrumbComponent],
  template: `
    <div class="container-fluid pb-4">
      <!-- Breadcrumb -->
      <app-breadcrumb [items]="breadcrumbItems"></app-breadcrumb>

      <!-- Header -->
      <div class="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 class="h3 fw-bold mb-1">Delivery Management</h1>
          <p class="text-muted mb-0">Overview and order assignments</p>
        </div>
        <div class="d-flex gap-2">
          <a routerLink="/delivery-management/assignments" class="btn btn-primary">
            <i class="bi bi-list-ul me-2"></i>All Assignments
          </a>
          <a routerLink="/delivery-management/agents" class="btn btn-outline-primary">
            <i class="bi bi-people me-2"></i>Manage Agents
          </a>
          <a routerLink="/delivery-management/earnings" class="btn btn-outline-success">
            <i class="bi bi-currency-rupee me-2"></i>Earnings
          </a>
          <a routerLink="/delivery-management/accounts" class="btn btn-outline-warning">
            <i class="bi bi-cash-coin me-2"></i>Accounts
          </a>
          <button class="btn btn-outline-secondary" (click)="loadData()">
            <i class="bi bi-arrow-clockwise me-2"></i>Refresh
          </button>
        </div>
      </div>

      @if (loading()) {
        <div class="d-flex justify-content-center py-5">
          <div class="spinner-border text-primary"></div>
        </div>
      } @else if (error()) {
        <div class="alert alert-danger d-flex align-items-center" role="alert">
          <i class="bi bi-exclamation-triangle-fill me-3 fs-4"></i>
          <div>
            <strong>Error Loading Data</strong>
            <p class="mb-0 mt-1">{{ error() }}</p>
            <button class="btn btn-outline-danger btn-sm mt-2" (click)="loadData()">
              <i class="bi bi-arrow-clockwise me-1"></i>Try Again
            </button>
          </div>
        </div>
      } @else {
        <!-- Stats Cards -->
        <div class="row g-3 mb-4">
          <div class="col-6 col-md-4 col-lg-2">
            <div class="stat-card stat-warning">
              <div class="stat-icon">
                <i class="bi bi-hourglass-split"></i>
              </div>
              <div class="stat-content">
                <h3>{{ overview()?.totalPendingAssignment || 0 }}</h3>
                <p>Pending Assignment</p>
              </div>
            </div>
          </div>
          <div class="col-6 col-md-4 col-lg-2">
            <div class="stat-card stat-primary">
              <div class="stat-icon">
                <i class="bi bi-person-check"></i>
              </div>
              <div class="stat-content">
                <h3>{{ overview()?.totalAssigned || 0 }}</h3>
                <p>Assigned</p>
              </div>
            </div>
          </div>
          <div class="col-6 col-md-4 col-lg-2">
            <div class="stat-card stat-info">
              <div class="stat-icon">
                <i class="bi bi-truck"></i>
              </div>
              <div class="stat-content">
                <h3>{{ overview()?.totalInTransit || 0 }}</h3>
                <p>In Transit</p>
              </div>
            </div>
          </div>
          <div class="col-6 col-md-4 col-lg-2">
            <div class="stat-card stat-orange">
              <div class="stat-icon">
                <i class="bi bi-geo-alt"></i>
              </div>
              <div class="stat-content">
                <h3>{{ overview()?.totalOutForDelivery || 0 }}</h3>
                <p>Out for Delivery</p>
              </div>
            </div>
          </div>
          <div class="col-6 col-md-4 col-lg-2">
            <div class="stat-card stat-success">
              <div class="stat-icon">
                <i class="bi bi-check-circle"></i>
              </div>
              <div class="stat-content">
                <h3>{{ overview()?.totalDeliveredToday || 0 }}</h3>
                <p>Delivered Today</p>
              </div>
            </div>
          </div>
          <div class="col-6 col-md-4 col-lg-2">
            <div class="stat-card stat-secondary">
              <div class="stat-icon">
                <i class="bi bi-people"></i>
              </div>
              <div class="stat-content">
                <h3>{{ overview()?.totalActiveAgents || 0 }}</h3>
                <p>Active Agents</p>
              </div>
            </div>
          </div>
        </div>

        <div class="row g-4">
          <!-- Orders Ready for Assignment -->
          <div class="col-lg-7">
            <div class="card custom-card">
              <div class="card-header">
                <div class="card-header-title">
                  <div class="header-icon bg-warning-subtle">
                    <i class="bi bi-box-seam text-warning"></i>
                  </div>
                  <div>
                    <h5>Orders Ready for Assignment</h5>
                    <span class="badge bg-warning text-dark">{{ filteredOrders().length }} orders</span>
                  </div>
                </div>
              </div>
              <!-- Search and Filter Bar -->
              <div class="card-filter">
                <div class="row g-2">
                  <div class="col-md-6">
                    <div class="search-input">
                      <i class="bi bi-search"></i>
                      <input type="text"
                             placeholder="Search order # or customer..."
                             [ngModel]="searchTerm()"
                             (ngModelChange)="onOrderSearchChange($event)">
                      @if (searchTerm()) {
                        <button class="clear-btn" (click)="searchTerm.set(''); orderCurrentPage = 0">
                          <i class="bi bi-x-lg"></i>
                        </button>
                      }
                    </div>
                  </div>
                  <div class="col-md-3">
                    <select class="form-select form-select-sm"
                            [ngModel]="paymentFilter()"
                            (ngModelChange)="onPaymentFilterChange($event)">
                      <option value="">All Payments</option>
                      <option value="Paid">Paid</option>
                      <option value="Pending">Pending</option>
                      <option value="Failed">Failed</option>
                    </select>
                  </div>
                  <div class="col-md-3">
                    <select class="form-select form-select-sm"
                            [ngModel]="sortOrder()"
                            (ngModelChange)="sortOrder.set($event)">
                      <option value="newest">Newest</option>
                      <option value="oldest">Oldest</option>
                      <option value="amount-high">Amount ↓</option>
                      <option value="amount-low">Amount ↑</option>
                    </select>
                  </div>
                </div>
              </div>
              <div class="card-body p-0">
                @if (filteredOrders().length === 0 && ordersReady().length > 0) {
                  <div class="empty-state">
                    <i class="bi bi-search"></i>
                    <p>No orders match your search criteria</p>
                    <button class="btn btn-outline-primary btn-sm" (click)="clearFilters()">
                      Clear Filters
                    </button>
                  </div>
                } @else if (ordersReady().length === 0) {
                  <div class="empty-state success">
                    <i class="bi bi-check-circle"></i>
                    <p>All orders have been assigned</p>
                  </div>
                } @else {
                  <div class="table-responsive">
                    <table class="table custom-table">
                      <thead>
                        <tr>
                          <th>Order #</th>
                          <th>Customer</th>
                          <th>Amount</th>
                          <th class="text-center">Items</th>
                          <th class="text-end">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (order of paginatedOrders(); track order.id) {
                          <tr>
                            <td>
                              <span class="order-number">{{ order.orderNumber }}</span>
                              <span class="order-date">{{ order.orderDate | date:'MMM d, h:mm a' }}</span>
                            </td>
                            <td>
                              <span class="customer-name">{{ order.customerName }}</span>
                              <span class="customer-address">{{ order.shippingAddress | slice:0:35 }}...</span>
                            </td>
                            <td>
                              <span class="amount">{{ order.totalAmount | currency:'INR' }}</span>
                              <span class="badge badge-sm" [ngClass]="order.paymentStatus === 'Paid' ? 'badge-success' : 'badge-warning'">
                                {{ order.paymentStatus }}
                              </span>
                            </td>
                            <td class="text-center">
                              <span class="badge badge-secondary">{{ order.itemCount }} items</span>
                            </td>
                            <td class="text-end">
                              <button class="btn btn-sm btn-primary btn-assign" (click)="openAssignModal(order)">
                                <i class="bi bi-person-plus"></i>
                                <span>Assign</span>
                              </button>
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                  <!-- Material Pagination -->
                  @if (filteredOrders().length > 0) {
                    <div class="paginator-container">
                      <mat-paginator
                        [length]="filteredOrders().length"
                        [pageSize]="orderPageSize"
                        [pageSizeOptions]="[5, 10, 25, 50]"
                        [pageIndex]="orderCurrentPage"
                        (page)="onOrderPageChange($event)"
                        showFirstLastButtons>
                      </mat-paginator>
                    </div>
                  }
                }
              </div>
            </div>
          </div>

          <!-- Available Agents -->
          <div class="col-lg-5">
            <div class="card custom-card">
              <div class="card-header">
                <div class="card-header-title">
                  <div class="header-icon bg-primary-subtle">
                    <i class="bi bi-people text-primary"></i>
                  </div>
                  <div>
                    <h5>Available Agents</h5>
                    <span class="badge bg-primary">{{ filteredAgents().length }} agents</span>
                  </div>
                </div>
              </div>
              @if (overview()?.availableAgents?.length) {
                <div class="card-filter">
                  <div class="search-input">
                    <i class="bi bi-search"></i>
                    <input type="text"
                           placeholder="Search agent..."
                           [ngModel]="agentSearchTerm()"
                           (ngModelChange)="onAgentSearchChange($event)">
                    @if (agentSearchTerm()) {
                      <button class="clear-btn" (click)="agentSearchTerm.set(''); agentCurrentPage = 0">
                        <i class="bi bi-x-lg"></i>
                      </button>
                    }
                  </div>
                </div>
              }
              <div class="card-body p-0">
                @if (!overview()?.availableAgents?.length) {
                  <div class="empty-state">
                    <i class="bi bi-person-x"></i>
                    <p>No agents available</p>
                    <a routerLink="/delivery-management/agents" class="btn btn-outline-primary btn-sm">
                      Add Agents
                    </a>
                  </div>
                } @else if (filteredAgents().length === 0) {
                  <div class="empty-state">
                    <i class="bi bi-search"></i>
                    <p>No agents match your search</p>
                    <button class="btn btn-outline-primary btn-sm" (click)="agentSearchTerm.set('')">
                      Clear Search
                    </button>
                  </div>
                } @else {
                  <ul class="agent-list">
                    @for (agent of paginatedAgents(); track agent.id) {
                      <li class="agent-item">
                        <div class="agent-avatar">
                          {{ getAgentInitials(agent) }}
                        </div>
                        <div class="agent-info">
                          <span class="agent-name">{{ agent.fullName || (agent.firstName + ' ' + agent.lastName) }}</span>
                          <span class="agent-contact">{{ agent.phoneNumber || agent.email }}</span>
                        </div>
                        <div class="agent-stats">
                          <span class="badge badge-primary">{{ agent.activeDeliveries }} active</span>
                          <span class="badge badge-success">{{ agent.completedToday }} today</span>
                        </div>
                      </li>
                    }
                  </ul>
                  <!-- Material Pagination -->
                  @if (filteredAgents().length > 0) {
                    <div class="paginator-container">
                      <mat-paginator
                        [length]="filteredAgents().length"
                        [pageSize]="agentPageSize"
                        [pageSizeOptions]="[5, 10, 25]"
                        [pageIndex]="agentCurrentPage"
                        (page)="onAgentPageChange($event)"
                        showFirstLastButtons>
                      </mat-paginator>
                    </div>
                  }
                }
              </div>
            </div>

            <!-- Recent Assignments -->
            @if (overview()?.recentAssignments?.length) {
              <div class="card custom-card mt-4">
                <div class="card-header d-flex justify-content-between align-items-center">
                  <div class="card-header-title">
                    <div class="header-icon bg-info-subtle">
                      <i class="bi bi-clock-history text-info"></i>
                    </div>
                    <div>
                      <h5>Recent Assignments</h5>
                      <span class="badge bg-info">{{ filteredAssignments().length }} assignments</span>
                    </div>
                  </div>
                  <a routerLink="/delivery-management/assignments" class="btn btn-sm btn-outline-primary">
                    View All <i class="bi bi-arrow-right ms-1"></i>
                  </a>
                </div>
                <!-- Search and Filter Bar -->
                <div class="card-filter">
                  <div class="row g-2">
                    <div class="col-md-6">
                      <div class="search-input">
                        <i class="bi bi-search"></i>
                        <input type="text"
                               placeholder="Search order # or agent..."
                               [ngModel]="assignmentSearchTerm()"
                               (ngModelChange)="onAssignmentSearchChange($event)">
                        @if (assignmentSearchTerm()) {
                          <button class="clear-btn" (click)="assignmentSearchTerm.set(''); assignmentCurrentPage = 0">
                            <i class="bi bi-x-lg"></i>
                          </button>
                        }
                      </div>
                    </div>
                    <div class="col-md-6">
                      <select class="form-select form-select-sm"
                              [ngModel]="assignmentStatusFilter()"
                              (ngModelChange)="onAssignmentStatusFilterChange($event)">
                        <option value="">All Statuses</option>
                        <option value="Assigned">Assigned</option>
                        <option value="Accepted">Accepted</option>
                        <option value="PickedUp">Picked Up</option>
                        <option value="InTransit">In Transit</option>
                        <option value="OutForDelivery">Out for Delivery</option>
                        <option value="Delivered">Delivered</option>
                        <option value="FailedAttempt">Failed Attempt</option>
                        <option value="Returned">Returned</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div class="card-body p-0">
                  @if (filteredAssignments().length === 0 && overview()?.recentAssignments?.length) {
                    <div class="empty-state">
                      <i class="bi bi-search"></i>
                      <p>No assignments match your search criteria</p>
                      <button class="btn btn-outline-primary btn-sm" (click)="clearAssignmentFilters()">
                        Clear Filters
                      </button>
                    </div>
                  } @else {
                    <ul class="assignment-list">
                      @for (assignment of paginatedAssignments(); track assignment.id) {
                        <li class="assignment-item">
                          <div class="assignment-info">
                            <a [routerLink]="['/delivery-management/assignments', assignment.id]"
                               class="assignment-order">
                              {{ assignment.orderNumber }}
                            </a>
                            <span class="assignment-agent">{{ assignment.deliveryAgentName }}</span>
                          </div>
                          <span class="badge" [ngClass]="getStatusBadgeClass(assignment.status)">
                            {{ assignment.status }}
                          </span>
                        </li>
                      }
                    </ul>
                    <!-- Material Pagination -->
                    @if (filteredAssignments().length > 0) {
                      <div class="paginator-container">
                        <mat-paginator
                          [length]="filteredAssignments().length"
                          [pageSize]="assignmentPageSize"
                          [pageSizeOptions]="[5, 10, 25]"
                          [pageIndex]="assignmentCurrentPage"
                          (page)="onAssignmentPageChange($event)"
                          showFirstLastButtons>
                        </mat-paginator>
                      </div>
                    }
                  }
                </div>
              </div>
            }
          </div>
        </div>
      }

      <!-- Assignment Modal -->
      @if (showAssignModal()) {
        <div class="modal-overlay" (click)="closeAssignModal()"></div>
        <div class="custom-modal adm-modal" style="--w: 860px">
          <div class="modal-header">
            <h5><i class="bi bi-person-plus me-2"></i>Assign Delivery</h5>
            <button class="modal-close" (click)="closeAssignModal()">
              <i class="bi bi-x-lg"></i>
            </button>
          </div>
          <div class="modal-body adm-cols adm-cols--side">
            <div class="order-summary">
              <div class="summary-row">
                <span class="label">Order</span>
                <span class="value">{{ selectedOrder()?.orderNumber }}</span>
              </div>
              <div class="summary-row">
                <span class="label">Customer</span>
                <span class="value">{{ selectedOrder()?.customerName }}</span>
              </div>
              <div class="summary-row">
                <span class="label">Amount</span>
                <span class="value amount">{{ selectedOrder()?.totalAmount | currency:'INR' }}</span>
              </div>
            </div>

            <div class="adm-stack">
            <div class="form-group">
              <label>Select Delivery Agent</label>
              <select class="form-select" [(ngModel)]="assignmentForm.deliveryAgentId">
                <option value="">Choose agent...</option>
                @for (agent of overview()?.availableAgents; track agent.id) {
                  <option [value]="agent.id">
                    {{ agent.fullName || (agent.firstName + ' ' + agent.lastName) }} ({{ agent.activeDeliveries }} active)
                  </option>
                }
              </select>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label>Priority</label>
                <select class="form-select" [(ngModel)]="assignmentForm.priority">
                  <option value="Low">Low</option>
                  <option value="Normal">Normal</option>
                  <option value="High">High</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>
              <div class="form-group">
                <label>Est. Delivery Date</label>
                <input type="date" class="form-control" [(ngModel)]="assignmentForm.estimatedDeliveryDate">
              </div>
            </div>

            <div class="form-group">
              <label>Notes (optional)</label>
              <textarea class="form-control" rows="2" [(ngModel)]="assignmentForm.notes"
                        placeholder="Special instructions for delivery..."></textarea>
            </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary" (click)="closeAssignModal()">Cancel</button>
            <button class="btn btn-primary" (click)="assignDelivery()"
                    [disabled]="!assignmentForm.deliveryAgentId || assigning()">
              @if (assigning()) {
                <span class="spinner-border spinner-border-sm me-2"></span>
              }
              Assign Delivery
            </button>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    /* Stat Cards */
    .stat-card {
      background: white;
      border-radius: 12px;
      padding: 1.25rem;
      display: flex;
      align-items: center;
      gap: 1rem;
      box-shadow: 0 2px 8px rgba(0,0,0,0.06);
      transition: transform 0.2s, box-shadow 0.2s;
    }
    .stat-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(0,0,0,0.1);
    }
    .stat-icon {
      width: 48px;
      height: 48px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.25rem;
    }
    .stat-content h3 {
      font-size: 1.5rem;
      font-weight: 700;
      margin: 0;
      line-height: 1.2;
    }
    .stat-content p {
      font-size: 0.75rem;
      color: var(--adm-muted);
      margin: 0;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .stat-warning .stat-icon { background: #fff3cd; color: #f59e0b; }
    .stat-warning h3 { color: #f59e0b; }
    .stat-primary .stat-icon { background: #dbeafe; color: #3b82f6; }
    .stat-primary h3 { color: #3b82f6; }
    .stat-info .stat-icon { background: #cffafe; color: #06b6d4; }
    .stat-info h3 { color: #06b6d4; }
    .stat-orange .stat-icon { background: #ffedd5; color: #f97316; }
    .stat-orange h3 { color: #f97316; }
    .stat-success .stat-icon { background: #dcfce7; color: #22c55e; }
    .stat-success h3 { color: #22c55e; }
    .stat-secondary .stat-icon { background: #f1f5f9; color: var(--adm-muted); }
    .stat-secondary h3 { color: var(--adm-muted); }

    /* Custom Card */
    .custom-card {
      background: white;
      border-radius: 16px;
      box-shadow: 0 2px 12px rgba(0,0,0,0.08);
      overflow: hidden;
      border: none;
    }
    .custom-card .card-header {
      background: white;
      border-bottom: 1px solid var(--adm-line);
      padding: 1.25rem 1.5rem;
    }
    .card-header-title {
      display: flex;
      align-items: center;
      gap: 1rem;
    }
    .header-icon {
      width: 44px;
      height: 44px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.25rem;
    }
    .card-header-title h5 {
      font-size: 1rem;
      font-weight: 600;
      margin: 0 0 0.25rem 0;
      color: var(--adm-ink);
    }
    .card-header-title .badge {
      font-size: 0.7rem;
      font-weight: 500;
      padding: 0.35em 0.75em;
    }

    /* Card Filter */
    .card-filter {
      padding: 1rem 1.5rem;
      background: var(--adm-surface-2);
      border-bottom: 1px solid var(--adm-line);
    }
    .search-input {
      position: relative;
      display: flex;
      align-items: center;
    }
    .search-input i {
      position: absolute;
      left: 12px;
      color: var(--adm-faint);
      font-size: 0.875rem;
    }
    .search-input input {
      width: 100%;
      padding: 0.5rem 2.5rem 0.5rem 2.25rem;
      border: 1px solid var(--adm-line);
      border-radius: 8px;
      font-size: 0.875rem;
      transition: border-color 0.2s, box-shadow 0.2s;
    }
    .search-input input:focus {
      outline: none;
      border-color: var(--adm-accent);
      box-shadow: 0 0 0 3px rgba(var(--adm-accent-rgb), 0.1);
    }
    .search-input .clear-btn {
      position: absolute;
      right: 8px;
      background: none;
      border: none;
      color: var(--adm-faint);
      cursor: pointer;
      padding: 4px;
      border-radius: 4px;
    }
    .search-input .clear-btn:hover {
      color: var(--adm-muted);
      background: var(--adm-line);
    }
    .form-select-sm {
      border-radius: 8px;
      border-color: var(--adm-line);
      font-size: 0.875rem;
    }

    /* Custom Table */
    .custom-table {
      margin: 0;
    }
    .custom-table thead th {
      background: var(--adm-surface-2);
      font-size: 0.7rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: var(--adm-muted);
      padding: 0.875rem 1rem;
      border: none;
    }
    .custom-table tbody td {
      padding: 1rem;
      border-bottom: 1px solid var(--adm-line);
      vertical-align: middle;
    }
    .custom-table tbody tr:hover {
      background: var(--adm-surface-2);
    }
    .order-number {
      display: block;
      font-weight: 600;
      color: var(--adm-ink);
      font-size: 0.875rem;
    }
    .order-date {
      display: block;
      font-size: 0.75rem;
      color: var(--adm-faint);
      margin-top: 2px;
    }
    .customer-name {
      display: block;
      font-weight: 500;
      color: var(--adm-ink);
      font-size: 0.875rem;
    }
    .customer-address {
      display: block;
      font-size: 0.75rem;
      color: var(--adm-faint);
      margin-top: 2px;
    }
    .amount {
      display: block;
      font-weight: 600;
      color: var(--adm-ink);
      font-size: 0.875rem;
    }

    /* Badges */
    .badge-sm { font-size: 0.65rem; padding: 0.3em 0.6em; }
    .badge-success { background: #dcfce7 !important; color: #16a34a !important; }
    .badge-warning { background: #fef3c7 !important; color: #d97706 !important; }
    .badge-primary { background: #dbeafe !important; color: #2563eb !important; }
    .badge-secondary { background: #f1f5f9 !important; color: var(--adm-muted) !important; }
    .badge-info { background: #cffafe !important; color: #0891b2 !important; }
    .badge-danger { background: #fee2e2 !important; color: #dc2626 !important; }

    /* Assign Button */
    .btn-assign {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.5rem 1rem;
      border-radius: 8px;
      font-size: 0.8rem;
      font-weight: 500;
    }

    /* Empty State */
    .empty-state {
      padding: 3rem 1.5rem;
      text-align: center;
    }
    .empty-state i {
      font-size: 2.5rem;
      color: #cbd5e1;
      margin-bottom: 1rem;
      display: block;
    }
    .empty-state p {
      color: var(--adm-muted);
      margin-bottom: 1rem;
    }
    .empty-state.success i { color: #22c55e; }

    /* Material Paginator */
    .paginator-container {
      border-top: 1px solid var(--adm-line);
    }
    ::ng-deep .mat-mdc-paginator {
      background: transparent !important;
    }
    ::ng-deep .mat-mdc-paginator-container {
      padding: 0.5rem 1rem !important;
      min-height: 48px !important;
    }
    ::ng-deep .mat-mdc-paginator-page-size-label,
    ::ng-deep .mat-mdc-paginator-range-label {
      font-size: 0.8rem !important;
      color: var(--adm-muted) !important;
    }

    /* Agent List */
    .agent-list {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .agent-item {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 1rem 1.5rem;
      border-bottom: 1px solid var(--adm-line);
      transition: background 0.2s;
    }
    .agent-item:hover {
      background: var(--adm-surface-2);
    }
    .agent-avatar {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      color: white;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 600;
      font-size: 0.875rem;
    }
    .agent-info {
      flex: 1;
    }
    .agent-name {
      display: block;
      font-weight: 500;
      color: var(--adm-ink);
      font-size: 0.875rem;
    }
    .agent-contact {
      display: block;
      font-size: 0.75rem;
      color: var(--adm-faint);
    }
    .agent-stats {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      align-items: flex-end;
    }
    .agent-stats .badge {
      font-size: 0.65rem;
    }

    /* Assignment List */
    .assignment-list {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .assignment-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 1rem 1.5rem;
      border-bottom: 1px solid var(--adm-line);
    }
    .assignment-order {
      display: block;
      font-weight: 600;
      color: var(--adm-accent);
      text-decoration: none;
      font-size: 0.875rem;
    }
    .assignment-order:hover {
      color: var(--adm-accent-strong);
      text-decoration: underline;
    }
    .assignment-agent {
      display: block;
      font-size: 0.75rem;
      color: var(--adm-faint);
    }

    /* Status Badges */
    .bg-primary { background: #3b82f6 !important; }
    .bg-info { background: #06b6d4 !important; }
    .bg-purple { background: #8b5cf6 !important; }
    .bg-warning { background: #f59e0b !important; }
    .bg-orange { background: #f97316 !important; }
    .bg-success { background: #22c55e !important; }
    .bg-danger { background: #ef4444 !important; }
    .bg-secondary { background: #64748b !important; }

    /* Modal */
    .modal-overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0,0,0,0.5);
      z-index: 1000;
      backdrop-filter: blur(4px);
    }
    .custom-modal {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: white;
      border-radius: 16px;
      width: 100%;
      max-width: 480px;
      z-index: 1001;
      box-shadow: 0 20px 40px rgba(0,0,0,0.2);
    }
    .custom-modal .modal-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 1.25rem 1.5rem;
      border-bottom: 1px solid var(--adm-line);
    }
    .custom-modal .modal-header h5 {
      margin: 0;
      font-size: 1.1rem;
      font-weight: 600;
      color: var(--adm-ink);
    }
    .modal-close {
      background: none;
      border: none;
      font-size: 1.25rem;
      color: var(--adm-faint);
      cursor: pointer;
      padding: 0.25rem;
      border-radius: 8px;
    }
    .modal-close:hover {
      background: var(--adm-surface-3);
      color: var(--adm-muted);
    }
    .custom-modal .modal-body {
      padding: 1.5rem;
    }
    .custom-modal .modal-footer {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
      padding: 1rem 1.5rem;
      background: var(--adm-surface-2);
      border-top: 1px solid var(--adm-line);
      border-radius: 0 0 16px 16px;
    }
    .order-summary {
      background: var(--adm-surface-2);
      border-radius: 12px;
      padding: 1rem;
      margin-bottom: 1.5rem;
    }
    .summary-row {
      display: flex;
      justify-content: space-between;
      padding: 0.375rem 0;
    }
    .summary-row .label {
      color: var(--adm-muted);
      font-size: 0.875rem;
    }
    .summary-row .value {
      font-weight: 500;
      color: var(--adm-ink);
      font-size: 0.875rem;
    }
    .summary-row .value.amount {
      color: #22c55e;
      font-weight: 600;
    }
    .form-group {
      margin-bottom: 1rem;
    }
    .form-group label {
      display: block;
      font-size: 0.8rem;
      font-weight: 500;
      color: var(--adm-ink-2);
      margin-bottom: 0.5rem;
    }
    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }
    .form-control, .form-select {
      border-radius: 8px;
      border: 1px solid var(--adm-line);
    }
    .form-control:focus, .form-select:focus {
      border-color: var(--adm-accent);
      box-shadow: 0 0 0 3px rgba(var(--adm-accent-rgb), 0.1);
    }
  `]
})
export class AdminOverviewComponent implements OnInit {
  private deliveryService = inject(DeliveryService);

  breadcrumbItems: BreadcrumbItem[] = [
    { label: 'Dashboard', route: '/dashboard', icon: 'house' },
    { label: 'Delivery', route: '/delivery-management', icon: 'truck' },
    { label: 'Overview', icon: 'speedometer2' }
  ];

  loading = signal(true);
  assigning = signal(false);
  error = signal<string | null>(null);
  overview = signal<DeliveryOverview | null>(null);
  ordersReady = signal<OrderReadyForAssignment[]>([]);
  showAssignModal = signal(false);
  selectedOrder = signal<OrderReadyForAssignment | null>(null);

  // Search and filter signals
  searchTerm = signal('');
  paymentFilter = signal('');
  sortOrder = signal<'newest' | 'oldest' | 'amount-high' | 'amount-low'>('newest');
  agentSearchTerm = signal('');
  assignmentSearchTerm = signal('');
  assignmentStatusFilter = signal('');

  // Pagination - Orders
  orderCurrentPage = 0;
  orderPageSize = 10;

  // Pagination - Agents
  agentCurrentPage = 0;
  agentPageSize = 10;

  // Pagination - Assignments
  assignmentCurrentPage = 0;
  assignmentPageSize = 5;

  // Computed filtered and sorted orders
  filteredOrders = computed(() => {
    let orders = [...this.ordersReady()];
    const search = this.searchTerm().toLowerCase().trim();
    const payment = this.paymentFilter();
    const sort = this.sortOrder();

    if (search) {
      orders = orders.filter(order =>
        order.orderNumber.toLowerCase().includes(search) ||
        order.customerName.toLowerCase().includes(search) ||
        (order.shippingAddress && order.shippingAddress.toLowerCase().includes(search))
      );
    }

    if (payment) {
      orders = orders.filter(order => order.paymentStatus === payment);
    }

    switch (sort) {
      case 'newest':
        orders.sort((a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime());
        break;
      case 'oldest':
        orders.sort((a, b) => new Date(a.orderDate).getTime() - new Date(b.orderDate).getTime());
        break;
      case 'amount-high':
        orders.sort((a, b) => b.totalAmount - a.totalAmount);
        break;
      case 'amount-low':
        orders.sort((a, b) => a.totalAmount - b.totalAmount);
        break;
    }

    return orders;
  });

  // Paginated orders
  paginatedOrders(): OrderReadyForAssignment[] {
    const startIndex = this.orderCurrentPage * this.orderPageSize;
    const endIndex = startIndex + this.orderPageSize;
    return this.filteredOrders().slice(startIndex, endIndex);
  }

  // Computed filtered agents
  filteredAgents = computed(() => {
    const agents = this.overview()?.availableAgents || [];
    const search = this.agentSearchTerm().toLowerCase().trim();

    if (!search) {
      return agents;
    }

    return agents.filter(agent => {
      const fullName = agent.fullName || `${agent.firstName} ${agent.lastName}`;
      return fullName.toLowerCase().includes(search) ||
             (agent.email && agent.email.toLowerCase().includes(search)) ||
             (agent.phoneNumber && agent.phoneNumber.toLowerCase().includes(search));
    });
  });

  // Paginated agents
  paginatedAgents(): DeliveryAgent[] {
    const startIndex = this.agentCurrentPage * this.agentPageSize;
    const endIndex = startIndex + this.agentPageSize;
    return this.filteredAgents().slice(startIndex, endIndex);
  }

  // Computed filtered assignments
  filteredAssignments = computed(() => {
    const assignments = this.overview()?.recentAssignments || [];
    const search = this.assignmentSearchTerm().toLowerCase().trim();
    const statusFilter = this.assignmentStatusFilter();

    let filtered = [...assignments];

    if (search) {
      filtered = filtered.filter(assignment =>
        assignment.orderNumber.toLowerCase().includes(search) ||
        (assignment.deliveryAgentName && assignment.deliveryAgentName.toLowerCase().includes(search))
      );
    }

    if (statusFilter) {
      filtered = filtered.filter(assignment => assignment.status === statusFilter);
    }

    return filtered;
  });

  // Paginated assignments
  paginatedAssignments(): DeliveryAssignment[] {
    const startIndex = this.assignmentCurrentPage * this.assignmentPageSize;
    const endIndex = startIndex + this.assignmentPageSize;
    return this.filteredAssignments().slice(startIndex, endIndex);
  }

  assignmentForm: CreateDeliveryAssignmentDto = {
    orderId: '',
    deliveryAgentId: '',
    priority: 'Normal',
    estimatedDeliveryDate: '',
    notes: ''
  };

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);
    this.error.set(null);
    this.deliveryService.getDeliveryOverview().subscribe({
      next: (response) => {
        console.log('[DeliveryOverview] API response:', response);
        if (response.success) {
          this.overview.set(response.data);
        } else {
          this.error.set('Failed to load delivery overview');
        }
        this.loadOrdersReady();
      },
      error: (err) => {
        console.error('[DeliveryOverview] Error:', err);
        this.error.set('Failed to load delivery data. Please ensure the database migration has been run (create_delivery_tables.sql).');
        this.loading.set(false);
      }
    });
  }

  loadOrdersReady(): void {
    this.deliveryService.getOrdersReadyForAssignment().subscribe({
      next: (response) => {
        console.log('[OrdersReady] API response:', response);
        if (response.success) {
          this.ordersReady.set(response.data || []);
        }
        this.loading.set(false);
      },
      error: (err) => {
        console.error('[OrdersReady] Error:', err);
        this.loading.set(false);
      }
    });
  }

  // Pagination handlers
  onOrderSearchChange(value: string): void {
    this.searchTerm.set(value);
    this.orderCurrentPage = 0;
  }

  onPaymentFilterChange(value: string): void {
    this.paymentFilter.set(value);
    this.orderCurrentPage = 0;
  }

  onOrderPageChange(event: PageEvent): void {
    this.orderPageSize = event.pageSize;
    this.orderCurrentPage = event.pageIndex;
  }

  onAgentSearchChange(value: string): void {
    this.agentSearchTerm.set(value);
    this.agentCurrentPage = 0;
  }

  onAgentPageChange(event: PageEvent): void {
    this.agentPageSize = event.pageSize;
    this.agentCurrentPage = event.pageIndex;
  }

  onAssignmentSearchChange(value: string): void {
    this.assignmentSearchTerm.set(value);
    this.assignmentCurrentPage = 0;
  }

  onAssignmentStatusFilterChange(value: string): void {
    this.assignmentStatusFilter.set(value);
    this.assignmentCurrentPage = 0;
  }

  onAssignmentPageChange(event: PageEvent): void {
    this.assignmentPageSize = event.pageSize;
    this.assignmentCurrentPage = event.pageIndex;
  }

  clearAssignmentFilters(): void {
    this.assignmentSearchTerm.set('');
    this.assignmentStatusFilter.set('');
    this.assignmentCurrentPage = 0;
  }

  openAssignModal(order: OrderReadyForAssignment): void {
    this.selectedOrder.set(order);
    this.assignmentForm = {
      orderId: order.id,
      deliveryAgentId: '',
      priority: 'Normal',
      estimatedDeliveryDate: '',
      notes: ''
    };
    this.showAssignModal.set(true);
  }

  closeAssignModal(): void {
    this.showAssignModal.set(false);
    this.selectedOrder.set(null);
  }

  assignDelivery(): void {
    if (!this.assignmentForm.deliveryAgentId) return;

    this.assigning.set(true);
    this.deliveryService.createAssignment(this.assignmentForm).subscribe({
      next: (response) => {
        if (response.success) {
          this.closeAssignModal();
          this.loadData();
        }
        this.assigning.set(false);
      },
      error: () => this.assigning.set(false)
    });
  }

  getStatusBadgeClass(status: string): string {
    const classes: Record<string, string> = {
      'Assigned': 'bg-primary',
      'Accepted': 'bg-info',
      'PickedUp': 'bg-purple text-white',
      'InTransit': 'bg-warning text-dark',
      'OutForDelivery': 'bg-orange text-white',
      'Delivered': 'bg-success',
      'FailedAttempt': 'bg-danger',
      'Returned': 'bg-secondary'
    };
    return classes[status] || 'bg-secondary';
  }

  getAgentInitials(agent: any): string {
    const name = agent.fullName || `${agent.firstName} ${agent.lastName}`;
    return name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);
  }

  clearFilters(): void {
    this.searchTerm.set('');
    this.paymentFilter.set('');
    this.sortOrder.set('newest');
    this.agentSearchTerm.set('');
    this.assignmentSearchTerm.set('');
    this.assignmentStatusFilter.set('');
    this.orderCurrentPage = 0;
    this.agentCurrentPage = 0;
    this.assignmentCurrentPage = 0;
  }
}
