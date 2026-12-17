import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { DeliveryService } from '../../../core/services/delivery.service';
import {
  DeliveryAssignment,
  DeliveryAgentDashboard,
  UpdateDeliveryStatusDto,
  DeliveryStatus,
  getStatusColor,
  getPriorityColor,
  isActiveStatus
} from '../../../core/models/delivery.model';
import { BreadcrumbComponent, BreadcrumbItem } from '../../../shared/components/breadcrumb/breadcrumb.component';

@Component({
  selector: 'app-agent-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatPaginatorModule, BreadcrumbComponent],
  template: `
    <div class="container-fluid pb-4">
      <!-- Breadcrumb -->
      <app-breadcrumb [items]="breadcrumbItems"></app-breadcrumb>

      <!-- Header -->
      <div class="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 class="h3 fw-bold mb-1">Delivery Dashboard</h1>
          <p class="text-muted mb-0">Manage your deliveries</p>
        </div>
        <button class="btn btn-outline-primary" (click)="loadDashboard()">
          <i class="bi bi-arrow-clockwise me-2"></i>Refresh
        </button>
      </div>

      @if (loading()) {
        <div class="d-flex justify-content-center py-5">
          <div class="spinner-border text-primary" role="status">
            <span class="visually-hidden">Loading...</span>
          </div>
        </div>
      } @else if (error()) {
        <div class="alert alert-danger d-flex align-items-center" role="alert">
          <i class="bi bi-exclamation-triangle-fill me-2"></i>
          <div>{{ error() }}</div>
          <button class="btn btn-sm btn-outline-danger ms-auto" (click)="loadDashboard()">
            <i class="bi bi-arrow-clockwise me-1"></i>Retry
          </button>
        </div>
      } @else {
        <!-- Stats Cards -->
        <div class="row g-3 mb-4">
          <div class="col-6 col-md-4 col-lg-2">
            <div class="card bg-primary bg-opacity-10 border-0 h-100">
              <div class="card-body text-center">
                <h3 class="fw-bold text-primary mb-1">{{ dashboard()?.totalAssigned || 0 }}</h3>
                <p class="text-muted mb-0 small">Total Active</p>
              </div>
            </div>
          </div>
          <div class="col-6 col-md-4 col-lg-2">
            <div class="card bg-info bg-opacity-10 border-0 h-100">
              <div class="card-body text-center">
                <h3 class="fw-bold text-info mb-1">{{ dashboard()?.pendingPickup || 0 }}</h3>
                <p class="text-muted mb-0 small">Pending Pickup</p>
              </div>
            </div>
          </div>
          <div class="col-6 col-md-4 col-lg-2">
            <div class="card bg-warning bg-opacity-10 border-0 h-100">
              <div class="card-body text-center">
                <h3 class="fw-bold text-warning mb-1">{{ dashboard()?.inTransit || 0 }}</h3>
                <p class="text-muted mb-0 small">In Transit</p>
              </div>
            </div>
          </div>
          <div class="col-6 col-md-4 col-lg-2">
            <div class="card bg-orange bg-opacity-10 border-0 h-100">
              <div class="card-body text-center">
                <h3 class="fw-bold" style="color: #fd7e14;">{{ dashboard()?.outForDelivery || 0 }}</h3>
                <p class="text-muted mb-0 small">Out for Delivery</p>
              </div>
            </div>
          </div>
          <div class="col-6 col-md-4 col-lg-2">
            <div class="card bg-success bg-opacity-10 border-0 h-100">
              <div class="card-body text-center">
                <h3 class="fw-bold text-success mb-1">{{ dashboard()?.deliveredToday || 0 }}</h3>
                <p class="text-muted mb-0 small">Delivered Today</p>
              </div>
            </div>
          </div>
          <div class="col-6 col-md-4 col-lg-2">
            <div class="card bg-danger bg-opacity-10 border-0 h-100">
              <div class="card-body text-center">
                <h3 class="fw-bold text-danger mb-1">{{ dashboard()?.failedToday || 0 }}</h3>
                <p class="text-muted mb-0 small">Failed Today</p>
              </div>
            </div>
          </div>
        </div>

        <!-- Earnings Summary Card -->
        <div class="card border-0 shadow-sm mb-4 earnings-card">
          <div class="card-header bg-gradient-success text-white py-3">
            <div class="d-flex justify-content-between align-items-center">
              <h5 class="mb-0 fw-bold">
                <i class="bi bi-wallet2 me-2"></i>My Earnings
              </h5>
              <span class="badge bg-white text-success">Rs. {{ (dashboard()?.totalEarnings || 0) | number:'1.2-2' }}</span>
            </div>
          </div>
          <div class="card-body">
            <div class="row g-3">
              <div class="col-6 col-md-3">
                <div class="earning-stat">
                  <div class="earning-icon bg-success-subtle">
                    <i class="bi bi-currency-rupee text-success"></i>
                  </div>
                  <div class="earning-info">
                    <h4 class="mb-0 fw-bold">Rs. {{ (dashboard()?.todayEarnings || 0) | number:'1.2-2' }}</h4>
                    <p class="text-muted mb-0 small">Today</p>
                  </div>
                </div>
              </div>
              <div class="col-6 col-md-3">
                <div class="earning-stat">
                  <div class="earning-icon bg-primary-subtle">
                    <i class="bi bi-calendar-week text-primary"></i>
                  </div>
                  <div class="earning-info">
                    <h4 class="mb-0 fw-bold">Rs. {{ (dashboard()?.weekEarnings || 0) | number:'1.2-2' }}</h4>
                    <p class="text-muted mb-0 small">This Week</p>
                  </div>
                </div>
              </div>
              <div class="col-6 col-md-3">
                <div class="earning-stat">
                  <div class="earning-icon bg-info-subtle">
                    <i class="bi bi-calendar-month text-info"></i>
                  </div>
                  <div class="earning-info">
                    <h4 class="mb-0 fw-bold">Rs. {{ (dashboard()?.monthEarnings || 0) | number:'1.2-2' }}</h4>
                    <p class="text-muted mb-0 small">This Month</p>
                  </div>
                </div>
              </div>
              <div class="col-6 col-md-3">
                <div class="earning-stat">
                  <div class="earning-icon bg-warning-subtle">
                    <i class="bi bi-hourglass-split text-warning"></i>
                  </div>
                  <div class="earning-info">
                    <h4 class="mb-0 fw-bold">Rs. {{ (dashboard()?.pendingEarnings || 0) | number:'1.2-2' }}</h4>
                    <p class="text-muted mb-0 small">Pending Payout</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Active Deliveries -->
        <div class="card border-0 shadow-sm mb-4">
          <div class="card-header bg-white py-3 d-flex justify-content-between align-items-center">
            <h5 class="mb-0 fw-bold">
              <i class="bi bi-truck me-2 text-primary"></i>Active Deliveries
            </h5>
            <span class="badge bg-primary">{{ dashboard()?.activeDeliveries?.length || 0 }} deliveries</span>
          </div>
          <div class="card-body p-0">
            @if (dashboard()?.activeDeliveries?.length === 0) {
              <div class="text-center py-5">
                <i class="bi bi-inbox fs-1 text-muted d-block mb-2"></i>
                <p class="text-muted mb-0">No active deliveries</p>
              </div>
            } @else {
              <div class="table-responsive table-scroll-container">
                <table class="table table-hover align-middle mb-0">
                  <thead class="bg-light sticky-header">
                    <tr>
                      <th class="border-0">Order #</th>
                      <th class="border-0">Customer</th>
                      <th class="border-0">Address</th>
                      <th class="border-0 text-center">Priority</th>
                      <th class="border-0 text-center">Status</th>
                      <th class="border-0 text-center">Payment</th>
                      <th class="border-0 text-end">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (delivery of paginatedActiveDeliveries(); track delivery.id) {
                      <tr>
                        <td>
                          <a [routerLink]="['/delivery/assignments', delivery.id]" class="text-primary fw-medium text-decoration-none">
                            {{ delivery.orderNumber }}
                          </a>
                        </td>
                        <td>
                          <p class="fw-medium mb-0">{{ delivery.customerName }}</p>
                          <small class="text-muted">{{ delivery.customerPhone }}</small>
                        </td>
                        <td>
                          <small>{{ delivery.shippingAddress | slice:0:50 }}{{ delivery.shippingAddress.length > 50 ? '...' : '' }}</small>
                        </td>
                        <td class="text-center">
                          <span class="badge rounded-pill" [ngClass]="getPriorityBadgeClass(delivery.priority)">
                            {{ delivery.priority }}
                          </span>
                        </td>
                        <td class="text-center">
                          <span class="badge rounded-pill" [ngClass]="getStatusBadgeClass(delivery.status)">
                            {{ delivery.status }}
                          </span>
                        </td>
                        <td class="text-center">
                          <div class="d-flex flex-column align-items-center gap-1">
                            <span class="badge" [ngClass]="delivery.paymentStatus === 'Paid' ? 'bg-success' : 'bg-warning'">
                              {{ delivery.paymentStatus }}
                            </span>
                            @if (isCOD(delivery.paymentMethod)) {
                              <span class="badge bg-info">COD</span>
                            }
                          </div>
                        </td>
                        <td class="text-end">
                          <div class="btn-group btn-group-sm">
                            <button class="btn btn-outline-primary" title="View Details"
                                    [routerLink]="['/delivery/assignments', delivery.id]">
                              <i class="bi bi-eye"></i>
                            </button>
                            @if (isDeliveryCompleted(delivery.status)) {
                              <button class="btn btn-secondary" disabled title="Delivery Completed">
                                <i class="bi bi-check-circle-fill"></i>
                              </button>
                            } @else if (delivery.status === 'Assigned') {
                              <button class="btn btn-success" title="Accept Order"
                                      (click)="quickAccept(delivery)"
                                      [disabled]="updating()">
                                <i class="bi bi-check-lg"></i> Accept
                              </button>
                            } @else {
                              <button class="btn btn-primary" title="Update Status"
                                      (click)="openStatusModal(delivery)">
                                <i class="bi bi-arrow-right-circle"></i>
                              </button>
                            }
                          </div>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              @if ((dashboard()?.activeDeliveries?.length || 0) > 0) {
                <mat-paginator
                  [length]="dashboard()?.activeDeliveries?.length || 0"
                  [pageSize]="activePageSize()"
                  [pageSizeOptions]="[3, 5, 10]"
                  [pageIndex]="activePageIndex()"
                  (page)="onActivePageChange($event)"
                  showFirstLastButtons>
                </mat-paginator>
              }
            }
          </div>
        </div>

        <!-- Completed Today -->
        @if (dashboard()?.completedToday?.length) {
          <div class="card border-0 shadow-sm mb-4">
            <div class="card-header bg-white py-3 d-flex justify-content-between align-items-center">
              <h5 class="mb-0 fw-bold">
                <i class="bi bi-check-circle me-2 text-success"></i>Completed Today
              </h5>
              <span class="badge bg-success">{{ dashboard()?.completedToday?.length || 0 }} completed</span>
            </div>
            <div class="card-body p-0">
              <div class="table-responsive table-scroll-container">
                <table class="table table-hover align-middle mb-0">
                  <thead class="bg-light sticky-header">
                    <tr>
                      <th class="border-0">Order #</th>
                      <th class="border-0">Customer</th>
                      <th class="border-0 text-center">Status</th>
                      <th class="border-0">Completed At</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (delivery of paginatedCompletedToday(); track delivery.id) {
                      <tr>
                        <td class="fw-medium">{{ delivery.orderNumber }}</td>
                        <td>{{ delivery.customerName }}</td>
                        <td class="text-center">
                          <span class="badge rounded-pill" [ngClass]="getStatusBadgeClass(delivery.status)">
                            {{ delivery.status }}
                          </span>
                        </td>
                        <td>{{ delivery.actualDeliveryDate | date:'h:mm a' }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              @if ((dashboard()?.completedToday?.length || 0) > 0) {
                <mat-paginator
                  [length]="dashboard()?.completedToday?.length || 0"
                  [pageSize]="completedPageSize()"
                  [pageSizeOptions]="[3, 5, 10]"
                  [pageIndex]="completedPageIndex()"
                  (page)="onCompletedPageChange($event)"
                  showFirstLastButtons>
                </mat-paginator>
              }
            </div>
          </div>
        }

        <!-- Delivery History by Date -->
        <div class="card border-0 shadow-sm">
          <div class="card-header bg-white py-3">
            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
              <h5 class="mb-0 fw-bold">
                <i class="bi bi-calendar-check me-2 text-primary"></i>Delivery History
              </h5>
              <div class="d-flex align-items-center gap-2">
                <label class="form-label mb-0 small fw-medium">Select Date:</label>
                <input type="date"
                       class="form-control form-control-sm"
                       style="width: auto;"
                       [value]="selectedHistoryDate()"
                       (change)="onHistoryDateChange($event)"
                       [max]="getTodayDate()">
              </div>
            </div>
          </div>
          <div class="card-body">
            @if (historyLoading()) {
              <div class="text-center py-4">
                <div class="spinner-border spinner-border-sm text-primary" role="status">
                  <span class="visually-hidden">Loading...</span>
                </div>
                <p class="text-muted mb-0 mt-2 small">Loading history...</p>
              </div>
            } @else {
              <!-- Summary Stats -->
              <div class="row g-3 mb-4">
                <div class="col-6 col-md-3">
                  <div class="p-3 bg-success bg-opacity-10 rounded text-center">
                    <h4 class="fw-bold text-success mb-1">{{ getDeliveredCount() }}</h4>
                    <p class="text-muted mb-0 small">Delivered</p>
                  </div>
                </div>
                <div class="col-6 col-md-3">
                  <div class="p-3 bg-secondary bg-opacity-10 rounded text-center">
                    <h4 class="fw-bold text-secondary mb-1">{{ getReturnedCount() }}</h4>
                    <p class="text-muted mb-0 small">Returned</p>
                  </div>
                </div>
                <div class="col-6 col-md-3">
                  <div class="p-3 bg-primary bg-opacity-10 rounded text-center">
                    <h4 class="fw-bold text-primary mb-1">{{ historyDeliveries().length }}</h4>
                    <p class="text-muted mb-0 small">Total Completed</p>
                  </div>
                </div>
                <div class="col-6 col-md-3">
                  <div class="p-3 bg-info bg-opacity-10 rounded text-center">
                    <h4 class="fw-bold text-info mb-1">{{ formatSelectedDate() }}</h4>
                    <p class="text-muted mb-0 small">Selected Date</p>
                  </div>
                </div>
              </div>

              @if (historyDeliveries().length === 0) {
                <div class="text-center py-4">
                  <i class="bi bi-inbox fs-1 text-muted d-block mb-2"></i>
                  <p class="text-muted mb-0">No completed deliveries on this date</p>
                </div>
              } @else {
                <div class="table-responsive table-scroll-container">
                  <table class="table table-hover align-middle mb-0">
                    <thead class="bg-light sticky-header">
                      <tr>
                        <th class="border-0">Order #</th>
                        <th class="border-0">Customer</th>
                        <th class="border-0">Address</th>
                        <th class="border-0 text-center">Status</th>
                        <th class="border-0 text-center">Payment</th>
                        <th class="border-0">Completed At</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (delivery of paginatedHistoryDeliveries(); track delivery.id) {
                        <tr>
                          <td>
                            <a [routerLink]="['/delivery/assignments', delivery.id]" class="text-primary fw-medium text-decoration-none">
                              {{ delivery.orderNumber }}
                            </a>
                          </td>
                          <td>
                            <p class="fw-medium mb-0">{{ delivery.customerName }}</p>
                            <small class="text-muted">{{ delivery.customerPhone }}</small>
                          </td>
                          <td>
                            <small>{{ delivery.shippingAddress | slice:0:40 }}{{ delivery.shippingAddress.length > 40 ? '...' : '' }}</small>
                          </td>
                          <td class="text-center">
                            <span class="badge rounded-pill" [ngClass]="getStatusBadgeClass(delivery.status)">
                              {{ delivery.status }}
                            </span>
                          </td>
                          <td class="text-center">
                            <span class="badge" [ngClass]="delivery.paymentStatus === 'Paid' ? 'bg-success' : 'bg-warning'">
                              {{ delivery.paymentStatus }}
                            </span>
                            @if (isCOD(delivery.paymentMethod)) {
                              <span class="badge bg-info ms-1">COD</span>
                            }
                          </td>
                          <td>{{ delivery.actualDeliveryDate | date:'h:mm a' }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
                @if (historyDeliveries().length > 0) {
                  <mat-paginator
                    [length]="historyDeliveries().length"
                    [pageSize]="historyPageSize()"
                    [pageSizeOptions]="[3, 5, 10]"
                    [pageIndex]="historyPageIndex()"
                    (page)="onHistoryPageChange($event)"
                    showFirstLastButtons>
                  </mat-paginator>
                }
              }
            }
          </div>
        </div>
      }

      <!-- Status Update Modal -->
      @if (showStatusModal()) {
        <div class="modal-backdrop fade show"></div>
        <div class="modal fade show d-block" tabindex="-1">
          <div class="modal-dialog modal-dialog-centered adm-dialog" style="--w: 860px">
            <div class="modal-content">
              <div class="modal-header">
                <h5 class="modal-title">Update Delivery Status</h5>
                <button type="button" class="btn-close" (click)="closeStatusModal()"></button>
              </div>
              <div class="modal-body adm-cols">
                <div class="adm-stack">
                <div class="mb-3 p-3 bg-light rounded">
                  <div class="row">
                    <div class="col-6">
                      <small class="text-muted d-block">Order</small>
                      <strong>{{ selectedDelivery()?.orderNumber }}</strong>
                    </div>
                    <div class="col-6">
                      <small class="text-muted d-block">Current Status</small>
                      <span class="badge" [ngClass]="getStatusBadgeClass(selectedDelivery()?.status || '')">
                        {{ selectedDelivery()?.status }}
                      </span>
                    </div>
                  </div>
                  <div class="row mt-2">
                    <div class="col-6">
                      <small class="text-muted d-block">Customer</small>
                      <strong>{{ selectedDelivery()?.customerName }}</strong>
                    </div>
                    <div class="col-6">
                      <small class="text-muted d-block">Payment</small>
                      <span class="badge" [ngClass]="selectedDelivery()?.paymentStatus === 'Paid' ? 'bg-success' : 'bg-warning'">
                        {{ selectedDelivery()?.paymentStatus }}
                      </span>
                      @if (isCOD(selectedDelivery()?.paymentMethod || '')) {
                        <span class="badge bg-info ms-1">COD</span>
                      }
                    </div>
                  </div>
                </div>

                <div class="mb-3">
                  <label class="form-label fw-bold">Select Next Status</label>
                  <div class="d-grid gap-2">
                    @for (status of getNextStatuses(selectedDelivery()?.status); track status) {
                      <button type="button"
                              class="btn btn-lg text-start"
                              [ngClass]="statusUpdate.status === status ? 'btn-primary' : 'btn-outline-secondary'"
                              (click)="statusUpdate.status = status">
                        <i class="bi me-2" [ngClass]="{
                          'bi-check-circle': status === 'Accepted',
                          'bi-box-seam': status === 'PickedUp',
                          'bi-truck': status === 'InTransit',
                          'bi-geo-alt': status === 'OutForDelivery',
                          'bi-check2-circle': status === 'Delivered',
                          'bi-x-circle': status === 'FailedAttempt',
                          'bi-arrow-return-left': status === 'Returned'
                        }"></i>
                        {{ getStatusLabel(status) }}
                      </button>
                    }
                  </div>
                </div>

                </div>
                <div class="adm-stack">
                @if (statusUpdate.status === 'Delivered' && isCOD(selectedDelivery()?.paymentMethod || '')) {
                  <div class="alert alert-info mb-3">
                    <i class="bi bi-cash-coin me-2"></i>
                    <strong>COD Order:</strong> Please collect <strong>Rs. {{ selectedDelivery()?.orderAmount | number:'1.2-2' }}</strong> from customer.
                    Payment status will be automatically updated to "Paid" when you mark this as delivered.
                  </div>
                }

                <div class="mb-3">
                  <label class="form-label">Notes (optional)</label>
                  <textarea class="form-control" rows="2" [(ngModel)]="statusUpdate.notes"
                            placeholder="Add notes about this status update..."></textarea>
                </div>

                @if (statusUpdate.status === 'Delivered') {
                  <div class="mb-3">
                    <label class="form-label">Recipient Name</label>
                    <input type="text" class="form-control" [(ngModel)]="statusUpdate.recipientName"
                           placeholder="Name of person who received the package">
                  </div>
                }

                @if (statusUpdate.status === 'FailedAttempt') {
                  <div class="mb-3">
                    <label class="form-label fw-bold text-danger">Failure Reason *</label>
                    <select class="form-select" [(ngModel)]="statusUpdate.failureReason">
                      <option value="">Select reason...</option>
                      <option value="Customer not available">Customer not available</option>
                      <option value="Wrong address">Wrong address</option>
                      <option value="Customer refused delivery">Customer refused delivery</option>
                      <option value="Payment issue (COD)">Payment issue (COD)</option>
                      <option value="Access restricted">Access restricted</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                }
                </div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" (click)="closeStatusModal()">Cancel</button>
                <button type="button" class="btn btn-primary" (click)="updateStatus()"
                        [disabled]="!statusUpdate.status || updating() || (statusUpdate.status === 'FailedAttempt' && !statusUpdate.failureReason)">
                  @if (updating()) {
                    <span class="spinner-border spinner-border-sm me-2"></span>
                  }
                  {{ statusUpdate.status ? getStatusLabel(statusUpdate.status) : 'Update Status' }}
                </button>
              </div>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .table > :not(caption) > * > * {
      padding: 1rem 0.75rem;
    }
    .table th {
      font-weight: 600;
      font-size: 0.8rem;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: var(--adm-muted);
    }
    .modal-backdrop {
      background-color: rgba(0, 0, 0, 0.5);
    }
    .table-scroll-container {
      max-height: 280px;
      overflow-y: auto;
    }
    .sticky-header {
      position: sticky;
      top: 0;
      z-index: 1;
      background: var(--adm-surface-2) !important;
    }
    ::ng-deep .mat-mdc-paginator {
      background: transparent;
      border-top: 1px solid var(--adm-line);
    }
    ::ng-deep .mat-mdc-paginator-container {
      padding: 0.5rem 1rem;
      min-height: 48px;
    }
    /* Earnings Card Styles */
    .earnings-card .bg-gradient-success {
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
    }
    .earning-stat {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.75rem;
      background: var(--adm-surface-2);
      border-radius: 0.75rem;
      transition: all 0.2s ease;
    }
    .earning-stat:hover {
      background: var(--adm-surface-3);
      transform: translateY(-2px);
    }
    .earning-icon {
      width: 48px;
      height: 48px;
      border-radius: 0.75rem;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .earning-icon i {
      font-size: 1.25rem;
    }
    .earning-info h4 {
      font-size: 1rem;
      color: var(--adm-ink);
    }
    .bg-success-subtle {
      background-color: rgba(16, 185, 129, 0.15);
    }
    .bg-primary-subtle {
      background-color: rgba(59, 130, 246, 0.15);
    }
    .bg-info-subtle {
      background-color: rgba(6, 182, 212, 0.15);
    }
    .bg-warning-subtle {
      background-color: rgba(245, 158, 11, 0.15);
    }
  `]
})
export class AgentDashboardComponent implements OnInit {
  private deliveryService = inject(DeliveryService);

  breadcrumbItems: BreadcrumbItem[] = [
    { label: 'Home', route: '/delivery/dashboard', icon: 'house' },
    { label: 'Dashboard', icon: 'speedometer2' }
  ];

  loading = signal(true);
  updating = signal(false);
  dashboard = signal<DeliveryAgentDashboard | null>(null);
  showStatusModal = signal(false);
  selectedDelivery = signal<DeliveryAssignment | null>(null);
  error = signal<string | null>(null);

  // Delivery History by Date
  selectedHistoryDate = signal<string>(this.getTodayDate());
  historyDeliveries = signal<DeliveryAssignment[]>([]);
  historyLoading = signal(false);

  // Pagination - Active Deliveries
  activePageIndex = signal(0);
  activePageSize = signal(3);

  // Pagination - Completed Today
  completedPageIndex = signal(0);
  completedPageSize = signal(3);

  // Pagination - History
  historyPageIndex = signal(0);
  historyPageSize = signal(3);

  // Computed paginated data
  paginatedActiveDeliveries = computed(() => {
    const deliveries = this.dashboard()?.activeDeliveries || [];
    const start = this.activePageIndex() * this.activePageSize();
    return deliveries.slice(start, start + this.activePageSize());
  });

  paginatedCompletedToday = computed(() => {
    const deliveries = this.dashboard()?.completedToday || [];
    const start = this.completedPageIndex() * this.completedPageSize();
    return deliveries.slice(start, start + this.completedPageSize());
  });

  paginatedHistoryDeliveries = computed(() => {
    const deliveries = this.historyDeliveries();
    const start = this.historyPageIndex() * this.historyPageSize();
    return deliveries.slice(start, start + this.historyPageSize());
  });

  statusUpdate: UpdateDeliveryStatusDto = {
    status: '',
    notes: '',
    recipientName: '',
    failureReason: ''
  };

  ngOnInit(): void {
    this.loadDashboard();
    this.loadHistoryByDate();
  }

  getTodayDate(): string {
    const today = new Date();
    return today.toISOString().split('T')[0];
  }

  onHistoryDateChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedHistoryDate.set(input.value);
    this.loadHistoryByDate();
  }

  loadHistoryByDate(): void {
    const selectedDate = this.selectedHistoryDate();
    if (!selectedDate) return;

    this.historyLoading.set(true);
    this.historyPageIndex.set(0); // Reset pagination when date changes

    // Fetch completed deliveries and filter by date
    this.deliveryService.getMyAssignments().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          // Filter for completed deliveries (Delivered or Returned) on the selected date
          const filteredDeliveries = response.data.filter(delivery => {
            if (!['Delivered', 'Returned'].includes(delivery.status)) {
              return false;
            }
            // Check if the delivery was completed on the selected date
            const deliveryDate = delivery.actualDeliveryDate
              ? new Date(delivery.actualDeliveryDate).toISOString().split('T')[0]
              : null;
            return deliveryDate === selectedDate;
          });
          this.historyDeliveries.set(filteredDeliveries);
        }
        this.historyLoading.set(false);
      },
      error: (err) => {
        console.error('[AgentDashboard] Error loading history:', err);
        this.historyLoading.set(false);
      }
    });
  }

  loadDashboard(): void {
    this.loading.set(true);
    this.error.set(null);
    console.log('[AgentDashboard] Loading dashboard...');

    this.deliveryService.getAgentDashboard().subscribe({
      next: (response) => {
        console.log('[AgentDashboard] Response:', response);
        if (response.success) {
          this.dashboard.set(response.data);
        } else {
          this.error.set('Failed to load dashboard');
        }
        this.loading.set(false);
      },
      error: (err) => {
        console.error('[AgentDashboard] Error:', err);
        this.error.set(err.error?.message || 'Failed to load dashboard. Please check your authentication.');
        this.loading.set(false);
      }
    });
  }

  openStatusModal(delivery: DeliveryAssignment): void {
    this.selectedDelivery.set(delivery);
    this.statusUpdate = { status: '', notes: '', recipientName: '', failureReason: '' };
    this.showStatusModal.set(true);
  }

  closeStatusModal(): void {
    this.showStatusModal.set(false);
    this.selectedDelivery.set(null);
  }

  updateStatus(): void {
    const delivery = this.selectedDelivery();
    if (!delivery || !this.statusUpdate.status) return;

    this.updating.set(true);
    this.error.set(null);

    this.deliveryService.updateDeliveryStatus(delivery.id, this.statusUpdate).subscribe({
      next: (response) => {
        if (response.success) {
          this.closeStatusModal();
          this.loadDashboard();
        } else {
          this.error.set(response.message || 'Failed to update status');
        }
        this.updating.set(false);
      },
      error: (err) => {
        console.error('[AgentDashboard] Error updating status:', err);
        this.error.set(err.error?.message || 'Failed to update status. Please try again.');
        this.updating.set(false);
      }
    });
  }

  getNextStatuses(currentStatus?: string): string[] {
    if (!currentStatus) return [];

    const statusFlow: Record<string, string[]> = {
      'Assigned': ['Accepted'],
      'Accepted': ['PickedUp'],
      'PickedUp': ['InTransit'],
      'InTransit': ['OutForDelivery'],
      'OutForDelivery': ['Delivered', 'FailedAttempt'],
      'FailedAttempt': ['OutForDelivery', 'Returned']
    };

    return statusFlow[currentStatus] || [];
  }

  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      'Accepted': 'Accept Order',
      'PickedUp': 'Mark as Picked Up',
      'InTransit': 'Start Transit',
      'OutForDelivery': 'Out for Delivery',
      'Delivered': 'Mark as Delivered',
      'FailedAttempt': 'Delivery Failed',
      'Returned': 'Mark as Returned'
    };
    return labels[status] || status;
  }

  isCOD(paymentMethod: string): boolean {
    const method = paymentMethod?.toLowerCase();
    return method === 'cashondelivery' || method === 'cod' || method === 'cash on delivery';
  }

  quickAccept(delivery: DeliveryAssignment): void {
    this.updating.set(true);
    this.deliveryService.updateDeliveryStatus(delivery.id, {
      status: 'Accepted',
      notes: 'Order accepted by delivery agent'
    }).subscribe({
      next: (response) => {
        if (response.success) {
          this.loadDashboard();
        }
        this.updating.set(false);
      },
      error: (err) => {
        console.error('[AgentDashboard] Error accepting order:', err);
        this.error.set(err.error?.message || 'Failed to accept order');
        this.updating.set(false);
      }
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

  getPriorityBadgeClass(priority: string): string {
    const classes: Record<string, string> = {
      'Low': 'bg-secondary bg-opacity-25 text-secondary',
      'Normal': 'bg-primary bg-opacity-25 text-primary',
      'High': 'bg-warning bg-opacity-25 text-warning',
      'Urgent': 'bg-danger bg-opacity-25 text-danger'
    };
    return classes[priority] || 'bg-secondary';
  }

  isDeliveryCompleted(status: string): boolean {
    const completedStatuses = ['Delivered', 'Returned'];
    return completedStatuses.includes(status);
  }

  getDeliveredCount(): number {
    return this.historyDeliveries().filter(d => d.status === 'Delivered').length;
  }

  getReturnedCount(): number {
    return this.historyDeliveries().filter(d => d.status === 'Returned').length;
  }

  formatSelectedDate(): string {
    const date = this.selectedHistoryDate();
    if (!date) return '-';
    const dateObj = new Date(date + 'T00:00:00');
    return dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  // Pagination handlers
  onActivePageChange(event: PageEvent): void {
    this.activePageIndex.set(event.pageIndex);
    this.activePageSize.set(event.pageSize);
  }

  onCompletedPageChange(event: PageEvent): void {
    this.completedPageIndex.set(event.pageIndex);
    this.completedPageSize.set(event.pageSize);
  }

  onHistoryPageChange(event: PageEvent): void {
    this.historyPageIndex.set(event.pageIndex);
    this.historyPageSize.set(event.pageSize);
  }
}
