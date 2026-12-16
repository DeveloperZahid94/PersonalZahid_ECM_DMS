import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

interface Customer {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
  totalOrders?: number;
  totalSpent?: number;
}

interface CustomerOrder {
  id: string;
  orderNumber: string;
  totalAmount: number;
  status: string;
  shippingAddress: string;
  createdAt: string;
}

interface CustomerStats {
  totalCustomers: number;
  activeCustomers: number;
  inactiveCustomers: number;
  newCustomersLast30Days: number;
}

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="users-container">
      <!-- Header -->
      <div class="page-header">
        <div class="header-content">
          <h1>Customers</h1>
          <p>View and manage registered customers</p>
        </div>
      </div>

      <!-- Stats Cards -->
      @if (stats()) {
        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-icon total">
              <i class="bi bi-people"></i>
            </div>
            <div class="stat-info">
              <span class="stat-value">{{ stats()!.totalCustomers }}</span>
              <span class="stat-label">Total Customers</span>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon active">
              <i class="bi bi-person-check"></i>
            </div>
            <div class="stat-info">
              <span class="stat-value">{{ stats()!.activeCustomers }}</span>
              <span class="stat-label">Active</span>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon inactive">
              <i class="bi bi-person-x"></i>
            </div>
            <div class="stat-info">
              <span class="stat-value">{{ stats()!.inactiveCustomers }}</span>
              <span class="stat-label">Inactive</span>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon new">
              <i class="bi bi-person-plus"></i>
            </div>
            <div class="stat-info">
              <span class="stat-value">{{ stats()!.newCustomersLast30Days }}</span>
              <span class="stat-label">New (30 days)</span>
            </div>
          </div>
        </div>
      }

      <!-- Filters -->
      <div class="filters-section">
        <div class="search-box">
          <i class="bi bi-search"></i>
          <input
            type="text"
            placeholder="Search by name, email or phone..."
            [(ngModel)]="searchQuery"
            (input)="onSearchChange()"
          />
          @if (searchQuery) {
            <button class="clear-search" (click)="clearSearch()">
              <i class="bi bi-x"></i>
            </button>
          }
        </div>
        <div class="filter-buttons">
          <button
            class="filter-btn"
            [class.active]="statusFilter() === null"
            (click)="setStatusFilter(null)"
          >
            All
          </button>
          <button
            class="filter-btn"
            [class.active]="statusFilter() === true"
            (click)="setStatusFilter(true)"
          >
            Active
          </button>
          <button
            class="filter-btn"
            [class.active]="statusFilter() === false"
            (click)="setStatusFilter(false)"
          >
            Inactive
          </button>
        </div>
      </div>

      <!-- Customers Table -->
      <div class="table-container">
        @if (loading()) {
          <div class="loading-state">
            <div class="spinner"></div>
            <p>Loading customers...</p>
          </div>
        } @else if (customers().length === 0) {
          <div class="empty-state">
            <i class="bi bi-people"></i>
            <h3>No Customers Found</h3>
            <p>{{ searchQuery ? 'Try adjusting your search criteria' : 'No registered customers yet' }}</p>
          </div>
        } @else {
          <table class="data-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Status</th>
                <th>Joined</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (customer of customers(); track customer.id) {
                <tr [class.inactive-row]="!customer.isActive">
                  <td>
                    <div class="customer-info">
                      <div class="avatar">{{ getInitials(customer) }}</div>
                      <span class="customer-name">{{ customer.firstName }} {{ customer.lastName }}</span>
                    </div>
                  </td>
                  <td>{{ customer.email }}</td>
                  <td>{{ customer.phoneNumber || '-' }}</td>
                  <td>
                    <span class="status-badge" [class.active]="customer.isActive" [class.inactive]="!customer.isActive">
                      {{ customer.isActive ? 'Active' : 'Inactive' }}
                    </span>
                  </td>
                  <td>{{ formatDate(customer.createdAt) }}</td>
                  <td>
                    <div class="action-buttons">
                      <button class="btn-icon" title="View Details" (click)="viewCustomer(customer)">
                        <i class="bi bi-eye"></i>
                      </button>
                      @if (customer.isActive) {
                        <button class="btn-icon danger" title="Deactivate" (click)="confirmDeactivate(customer)">
                          <i class="bi bi-person-x"></i>
                        </button>
                      } @else {
                        <button class="btn-icon success" title="Restore" (click)="restoreCustomer(customer)">
                          <i class="bi bi-person-check"></i>
                        </button>
                      }
                      <button class="btn-icon danger" title="Delete permanently" (click)="confirmDelete(customer)">
                        <i class="bi bi-trash"></i>
                      </button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>

          <!-- Pagination -->
          @if (pagination()) {
            <div class="pagination">
              <span class="pagination-info">
                Showing {{ (pagination()!.page - 1) * pagination()!.pageSize + 1 }} -
                {{ Math.min(pagination()!.page * pagination()!.pageSize, pagination()!.totalCount) }}
                of {{ pagination()!.totalCount }}
              </span>
              <div class="pagination-buttons">
                <button
                  class="page-btn"
                  [disabled]="pagination()!.page === 1"
                  (click)="goToPage(pagination()!.page - 1)"
                >
                  <i class="bi bi-chevron-left"></i>
                </button>
                @for (page of getPageNumbers(); track page) {
                  <button
                    class="page-btn"
                    [class.active]="page === pagination()!.page"
                    (click)="goToPage(page)"
                  >
                    {{ page }}
                  </button>
                }
                <button
                  class="page-btn"
                  [disabled]="pagination()!.page === pagination()!.totalPages"
                  (click)="goToPage(pagination()!.page + 1)"
                >
                  <i class="bi bi-chevron-right"></i>
                </button>
              </div>
            </div>
          }
        }
      </div>

      <!-- View Customer Modal -->
      @if (showViewModal()) {
        <div class="modal-overlay" (click)="closeViewModal()">
          <div class="modal-content large" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2>Customer Details</h2>
              <button class="btn-close" (click)="closeViewModal()">
                <i class="bi bi-x-lg"></i>
              </button>
            </div>
            @if (loadingCustomerDetails()) {
              <div class="modal-body loading-state">
                <div class="spinner"></div>
                <p>Loading customer details...</p>
              </div>
            } @else if (selectedCustomer()) {
              <div class="modal-body">
                <div class="customer-profile">
                  <div class="profile-avatar">{{ getInitials(selectedCustomer()!) }}</div>
                  <div class="profile-info">
                    <h3>{{ selectedCustomer()!.firstName }} {{ selectedCustomer()!.lastName }}</h3>
                    <p>{{ selectedCustomer()!.email }}</p>
                    <span class="status-badge" [class.active]="selectedCustomer()!.isActive" [class.inactive]="!selectedCustomer()!.isActive">
                      {{ selectedCustomer()!.isActive ? 'Active' : 'Inactive' }}
                    </span>
                  </div>
                </div>

                <div class="customer-details-grid">
                  <div class="detail-item">
                    <label>Phone Number</label>
                    <span>{{ selectedCustomer()!.phoneNumber || 'Not provided' }}</span>
                  </div>
                  <div class="detail-item">
                    <label>Joined Date</label>
                    <span>{{ formatDate(selectedCustomer()!.createdAt) }}</span>
                  </div>
                  <div class="detail-item">
                    <label>Total Orders</label>
                    <span>{{ selectedCustomer()!.totalOrders || 0 }}</span>
                  </div>
                  <div class="detail-item">
                    <label>Total Spent</label>
                    <span>{{ formatCurrency(selectedCustomer()!.totalSpent || 0) }}</span>
                  </div>
                </div>

                <!-- Order History -->
                <div class="orders-section">
                  <h4>Recent Orders</h4>
                  @if (loadingOrders()) {
                    <div class="loading-orders">
                      <div class="spinner-small"></div>
                      <span>Loading orders...</span>
                    </div>
                  } @else if (customerOrders().length === 0) {
                    <p class="no-orders">No orders yet</p>
                  } @else {
                    <div class="orders-list">
                      @for (order of customerOrders(); track order.id) {
                        <div class="order-item">
                          <div class="order-info">
                            <span class="order-number">{{ order.orderNumber }}</span>
                            <span class="order-date">{{ formatDate(order.createdAt) }}</span>
                          </div>
                          <div class="order-status">
                            <span class="order-status-badge" [attr.data-status]="order.status.toLowerCase()">
                              {{ order.status }}
                            </span>
                            <span class="order-amount">{{ formatCurrency(order.totalAmount) }}</span>
                          </div>
                        </div>
                      }
                    </div>
                  }
                </div>
              </div>
            }
          </div>
        </div>
      }

      <!-- Deactivate Confirmation Modal -->
      @if (showDeactivateModal()) {
        <div class="modal-overlay" (click)="closeDeactivateModal()">
          <div class="modal-content small" (click)="$event.stopPropagation()">
            <div class="modal-header danger">
              <h2>Deactivate Customer</h2>
              <button class="btn-close" (click)="closeDeactivateModal()">
                <i class="bi bi-x-lg"></i>
              </button>
            </div>
            <div class="modal-body">
              <p class="confirm-message">
                Are you sure you want to deactivate <strong>{{ customerToDeactivate()?.firstName }} {{ customerToDeactivate()?.lastName }}</strong>?
              </p>
              <p class="confirm-note">The customer will not be able to log in until restored.</p>
              <div class="modal-actions">
                <button class="btn-cancel" (click)="closeDeactivateModal()">Cancel</button>
                <button class="btn-danger" (click)="deactivateCustomer()" [disabled]="processing()">
                  @if (processing()) {
                    <span class="spinner-small"></span> Deactivating...
                  } @else {
                    <i class="bi bi-person-x"></i> Deactivate
                  }
                </button>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- Delete (permanent) Confirmation Modal -->
      @if (showDeleteModal()) {
        <div class="modal-overlay" (click)="closeDeleteModal()">
          <div class="modal-content small" (click)="$event.stopPropagation()">
            <div class="modal-header danger">
              <h2>Delete Customer</h2>
              <button class="btn-close" (click)="closeDeleteModal()">
                <i class="bi bi-x-lg"></i>
              </button>
            </div>
            <div class="modal-body">
              <p class="confirm-message">
                Permanently delete <strong>{{ customerToDelete()?.firstName }} {{ customerToDelete()?.lastName }}</strong>?
              </p>
              <p class="confirm-note">
                This cannot be undone. It's blocked if the customer has any orders — deactivate them instead to keep order history.
              </p>
              <div class="modal-actions">
                <button class="btn-cancel" (click)="closeDeleteModal()">Cancel</button>
                <button class="btn-danger" (click)="deleteCustomerPermanent()" [disabled]="processing()">
                  @if (processing()) {
                    <span class="spinner-small"></span> Deleting...
                  } @else {
                    <i class="bi bi-trash"></i> Delete permanently
                  }
                </button>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- Toast -->
      @if (toastMessage()) {
        <div class="toast" [class.success]="toastType() === 'success'" [class.error]="toastType() === 'error'">
          <i class="bi" [class.bi-check-circle]="toastType() === 'success'" [class.bi-exclamation-circle]="toastType() === 'error'"></i>
          {{ toastMessage() }}
        </div>
      }
    </div>
  `,
  styles: [`
    .users-container {
      padding: 1.5rem;
    }

    .page-header {
      margin-bottom: 1.5rem;
    }

    .page-header h1 {
      font-size: 1.5rem;
      font-weight: 700;
      color: var(--text-primary, var(--adm-ink));
      margin: 0;
    }

    .page-header p {
      color: var(--text-secondary, var(--adm-muted));
      font-size: 0.875rem;
      margin: 0.25rem 0 0;
    }

    /* Stats Grid */
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 1rem;
      margin-bottom: 1.5rem;
    }

    .stat-card {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 1.25rem;
      background: var(--card-bg, white);
      border-radius: 12px;
      border: 1px solid var(--border-color, var(--adm-line));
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

    .stat-icon.total {
      background: rgba(99, 102, 241, 0.1);
      color: #6366f1;
    }

    .stat-icon.active {
      background: rgba(34, 197, 94, 0.1);
      color: #22c55e;
    }

    .stat-icon.inactive {
      background: rgba(239, 68, 68, 0.1);
      color: #ef4444;
    }

    .stat-icon.new {
      background: rgba(59, 130, 246, 0.1);
      color: #3b82f6;
    }

    .stat-info {
      display: flex;
      flex-direction: column;
    }

    .stat-value {
      font-size: 1.5rem;
      font-weight: 700;
      color: var(--text-primary, var(--adm-ink));
    }

    .stat-label {
      font-size: 0.75rem;
      color: var(--text-secondary, var(--adm-muted));
    }

    /* Filters */
    .filters-section {
      display: flex;
      gap: 1rem;
      margin-bottom: 1.5rem;
      flex-wrap: wrap;
    }

    .search-box {
      flex: 1;
      min-width: 250px;
      position: relative;
    }

    .search-box i {
      position: absolute;
      left: 1rem;
      top: 50%;
      transform: translateY(-50%);
      color: var(--text-secondary, var(--adm-muted));
    }

    .search-box input {
      width: 100%;
      padding: 0.75rem 2.5rem 0.75rem 2.75rem;
      border: 1px solid var(--border-color, var(--adm-line));
      border-radius: 8px;
      font-size: 0.875rem;
      background: var(--card-bg, white);
      color: var(--text-primary, var(--adm-ink));
    }

    .search-box input:focus {
      outline: none;
      border-color: var(--primary-color, var(--adm-accent));
    }

    .clear-search {
      position: absolute;
      right: 0.75rem;
      top: 50%;
      transform: translateY(-50%);
      background: none;
      border: none;
      color: var(--text-secondary, var(--adm-muted));
      cursor: pointer;
      padding: 0.25rem;
    }

    .filter-buttons {
      display: flex;
      gap: 0.5rem;
    }

    .filter-btn {
      padding: 0.5rem 1rem;
      border: 1px solid var(--border-color, var(--adm-line));
      border-radius: 6px;
      background: var(--card-bg, white);
      color: var(--text-secondary, var(--adm-muted));
      font-size: 0.875rem;
      cursor: pointer;
      transition: all 0.2s;
    }

    .filter-btn:hover {
      border-color: var(--primary-color, var(--adm-accent));
      color: var(--primary-color, var(--adm-accent));
    }

    .filter-btn.active {
      background: var(--primary-color, var(--adm-accent));
      border-color: var(--primary-color, var(--adm-accent));
      color: white;
    }

    /* Table */
    .table-container {
      background: var(--card-bg, white);
      border-radius: 12px;
      border: 1px solid var(--border-color, var(--adm-line));
      overflow: hidden;
    }

    .data-table {
      width: 100%;
      border-collapse: collapse;
    }

    .data-table th {
      text-align: left;
      padding: 1rem 1.25rem;
      background: var(--table-header-bg, var(--adm-surface-2));
      color: var(--text-secondary, var(--adm-muted));
      font-weight: 500;
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      border-bottom: 1px solid var(--border-color, var(--adm-line));
    }

    .data-table td {
      padding: 1rem 1.25rem;
      color: var(--text-primary, var(--adm-ink));
      border-bottom: 1px solid var(--border-color, var(--adm-line));
    }

    .data-table tr:last-child td {
      border-bottom: none;
    }

    .data-table tr:hover td {
      background: var(--hover-bg, var(--adm-surface-2));
    }

    .data-table tr.inactive-row td {
      opacity: 0.6;
    }

    .customer-info {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    .avatar {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-weight: 600;
      font-size: 0.875rem;
    }

    .customer-name {
      font-weight: 500;
    }

    .status-badge {
      display: inline-block;
      padding: 0.25rem 0.75rem;
      border-radius: 20px;
      font-size: 0.75rem;
      font-weight: 500;
    }

    .status-badge.active {
      background: rgba(34, 197, 94, 0.1);
      color: #22c55e;
    }

    .status-badge.inactive {
      background: rgba(239, 68, 68, 0.1);
      color: #ef4444;
    }

    .action-buttons {
      display: flex;
      gap: 0.5rem;
    }

    .btn-icon {
      width: 32px;
      height: 32px;
      border-radius: 6px;
      background: var(--hover-bg, var(--adm-surface-3));
      border: none;
      color: var(--text-secondary, var(--adm-muted));
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
    }

    .btn-icon:hover {
      background: var(--primary-color, var(--adm-accent));
      color: white;
    }

    .btn-icon.danger:hover {
      background: #ef4444;
    }

    .btn-icon.success:hover {
      background: #22c55e;
    }

    /* Loading/Empty States */
    .loading-state,
    .empty-state {
      text-align: center;
      padding: 4rem 2rem;
      color: var(--text-secondary, var(--adm-muted));
    }

    .spinner {
      width: 48px;
      height: 48px;
      border: 3px solid var(--border-color, var(--adm-line));
      border-radius: 50%;
      border-top-color: var(--primary-color, var(--adm-accent));
      animation: spin 1s linear infinite;
      margin: 0 auto 1rem;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .empty-state i {
      font-size: 3rem;
      margin-bottom: 1rem;
      display: block;
    }

    .empty-state h3 {
      color: var(--text-primary, var(--adm-ink));
      margin-bottom: 0.5rem;
    }

    /* Pagination */
    .pagination {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem 1.25rem;
      border-top: 1px solid var(--border-color, var(--adm-line));
    }

    .pagination-info {
      font-size: 0.875rem;
      color: var(--text-secondary, var(--adm-muted));
    }

    .pagination-buttons {
      display: flex;
      gap: 0.25rem;
    }

    .page-btn {
      min-width: 32px;
      height: 32px;
      border: 1px solid var(--border-color, var(--adm-line));
      border-radius: 6px;
      background: var(--card-bg, white);
      color: var(--text-secondary, var(--adm-muted));
      cursor: pointer;
      font-size: 0.875rem;
    }

    .page-btn:hover:not(:disabled) {
      border-color: var(--primary-color, var(--adm-accent));
      color: var(--primary-color, var(--adm-accent));
    }

    .page-btn.active {
      background: var(--primary-color, var(--adm-accent));
      border-color: var(--primary-color, var(--adm-accent));
      color: white;
    }

    .page-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    /* Modal Styles */
    .modal-overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
      padding: 1rem;
    }

    .modal-content {
      background: var(--card-bg, white);
      border-radius: 12px;
      width: 100%;
      max-width: 500px;
      max-height: 90vh;
      overflow-y: auto;
    }

    .modal-content.large {
      max-width: 600px;
    }

    .modal-content.small {
      max-width: 400px;
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1.25rem 1.5rem;
      border-bottom: 1px solid var(--border-color, var(--adm-line));
    }

    .modal-header.danger {
      background: rgba(239, 68, 68, 0.1);
    }

    .modal-header h2 {
      font-size: 1.125rem;
      font-weight: 600;
      color: var(--text-primary, var(--adm-ink));
      margin: 0;
    }

    .btn-close {
      width: 32px;
      height: 32px;
      border-radius: 6px;
      background: transparent;
      border: none;
      color: var(--text-secondary, var(--adm-muted));
      cursor: pointer;
    }

    .btn-close:hover {
      background: var(--hover-bg, var(--adm-surface-3));
    }

    .modal-body {
      padding: 1.5rem;
    }

    .modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
      margin-top: 1.5rem;
      padding-top: 1rem;
      border-top: 1px solid var(--border-color, var(--adm-line));
    }

    .btn-cancel {
      padding: 0.625rem 1.25rem;
      background: transparent;
      border: 1px solid var(--border-color, var(--adm-line));
      border-radius: 6px;
      color: var(--text-secondary, var(--adm-muted));
      cursor: pointer;
    }

    .btn-danger {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.625rem 1.25rem;
      background: #ef4444;
      border: none;
      border-radius: 6px;
      color: white;
      cursor: pointer;
    }

    .btn-danger:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    /* Customer Profile in Modal */
    .customer-profile {
      display: flex;
      align-items: center;
      gap: 1rem;
      margin-bottom: 1.5rem;
      padding-bottom: 1.5rem;
      border-bottom: 1px solid var(--border-color, var(--adm-line));
    }

    .profile-avatar {
      width: 64px;
      height: 64px;
      border-radius: 50%;
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-weight: 700;
      font-size: 1.5rem;
    }

    .profile-info h3 {
      font-size: 1.125rem;
      font-weight: 600;
      color: var(--text-primary, var(--adm-ink));
      margin: 0 0 0.25rem;
    }

    .profile-info p {
      color: var(--text-secondary, var(--adm-muted));
      margin: 0 0 0.5rem;
    }

    .customer-details-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 1rem;
      margin-bottom: 1.5rem;
    }

    .detail-item label {
      display: block;
      font-size: 0.75rem;
      color: var(--text-secondary, var(--adm-muted));
      margin-bottom: 0.25rem;
    }

    .detail-item span {
      font-weight: 500;
      color: var(--text-primary, var(--adm-ink));
    }

    /* Orders Section */
    .orders-section h4 {
      font-size: 0.875rem;
      font-weight: 600;
      color: var(--text-primary, var(--adm-ink));
      margin: 0 0 1rem;
    }

    .loading-orders,
    .no-orders {
      text-align: center;
      padding: 1rem;
      color: var(--text-secondary, var(--adm-muted));
    }

    .loading-orders {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
    }

    .spinner-small {
      width: 16px;
      height: 16px;
      border: 2px solid var(--border-color, var(--adm-line));
      border-radius: 50%;
      border-top-color: var(--primary-color, var(--adm-accent));
      animation: spin 1s linear infinite;
    }

    .orders-list {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .order-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.75rem;
      background: var(--hover-bg, var(--adm-surface-2));
      border-radius: 8px;
    }

    .order-number {
      font-weight: 500;
      color: var(--text-primary, var(--adm-ink));
    }

    .order-date {
      font-size: 0.75rem;
      color: var(--text-secondary, var(--adm-muted));
      display: block;
    }

    .order-status {
      text-align: right;
    }

    .order-status-badge {
      display: inline-block;
      padding: 0.125rem 0.5rem;
      border-radius: 4px;
      font-size: 0.75rem;
      font-weight: 500;
    }

    .order-status-badge[data-status="pending"] {
      background: rgba(245, 158, 11, 0.1);
      color: #f59e0b;
    }

    .order-status-badge[data-status="processing"] {
      background: rgba(59, 130, 246, 0.1);
      color: #3b82f6;
    }

    .order-status-badge[data-status="shipped"] {
      background: rgba(139, 92, 246, 0.1);
      color: #8b5cf6;
    }

    .order-status-badge[data-status="delivered"] {
      background: rgba(34, 197, 94, 0.1);
      color: #22c55e;
    }

    .order-status-badge[data-status="cancelled"] {
      background: rgba(239, 68, 68, 0.1);
      color: #ef4444;
    }

    .order-amount {
      font-weight: 600;
      color: var(--text-primary, var(--adm-ink));
      display: block;
    }

    .confirm-message {
      color: var(--text-primary, var(--adm-ink));
      margin-bottom: 0.5rem;
    }

    .confirm-note {
      color: var(--text-secondary, var(--adm-muted));
      font-size: 0.875rem;
    }

    /* Toast */
    .toast {
      position: fixed;
      bottom: 2rem;
      right: 2rem;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 1rem 1.5rem;
      border-radius: 8px;
      font-size: 0.875rem;
      animation: slideIn 0.3s ease;
      z-index: 1001;
    }

    .toast.success {
      background: #22c55e;
      color: white;
    }

    .toast.error {
      background: #ef4444;
      color: white;
    }

    @keyframes slideIn {
      from {
        transform: translateX(100%);
        opacity: 0;
      }
      to {
        transform: translateX(0);
        opacity: 1;
      }
    }

    @media (max-width: 768px) {
      .stats-grid {
        grid-template-columns: repeat(2, 1fr);
      }

      .filters-section {
        flex-direction: column;
      }

      .table-container {
        overflow-x: auto;
      }

      .data-table {
        min-width: 600px;
      }

      .pagination {
        flex-direction: column;
        gap: 1rem;
      }

      .customer-details-grid {
        grid-template-columns: 1fr;
      }
    }
  `]
})
export class UsersComponent implements OnInit {
  private http = inject(HttpClient);
  private baseUrl = environment.apiUrl;

  Math = Math;

  customers = signal<Customer[]>([]);
  stats = signal<CustomerStats | null>(null);
  loading = signal(true);
  processing = signal(false);

  searchQuery = '';
  statusFilter = signal<boolean | null>(null);
  pagination = signal<{ page: number; pageSize: number; totalCount: number; totalPages: number } | null>(null);

  showViewModal = signal(false);
  selectedCustomer = signal<Customer | null>(null);
  customerOrders = signal<CustomerOrder[]>([]);
  loadingOrders = signal(false);
  loadingCustomerDetails = signal(false);

  showDeactivateModal = signal(false);
  customerToDeactivate = signal<Customer | null>(null);
  showDeleteModal = signal(false);
  customerToDelete = signal<Customer | null>(null);

  toastMessage = signal<string | null>(null);
  toastType = signal<'success' | 'error'>('success');

  private searchTimeout: any;

  ngOnInit(): void {
    this.loadStats();
    this.loadCustomers();
  }

  loadStats(): void {
    this.http.get<{ success: boolean; data: CustomerStats }>(
      `${this.baseUrl}/customers/stats`
    ).subscribe({
      next: (response) => {
        if (response.success) {
          this.stats.set(response.data);
        }
      },
      error: (error) => console.error('Error loading stats:', error)
    });
  }

  loadCustomers(page = 1): void {
    this.loading.set(true);

    const params: any = { page, pageSize: 20 };
    if (this.searchQuery) params.search = this.searchQuery;
    if (this.statusFilter() !== null) params.isActive = this.statusFilter();

    const queryString = new URLSearchParams(params).toString();

    this.http.get<{ success: boolean; data: Customer[]; pagination: any }>(
      `${this.baseUrl}/customers?${queryString}`
    ).subscribe({
      next: (response) => {
        if (response.success) {
          this.customers.set(response.data);
          this.pagination.set(response.pagination);
        }
        this.loading.set(false);
      },
      error: (error) => {
        console.error('Error loading customers:', error);
        this.loading.set(false);
        this.showToast('Failed to load customers', 'error');
      }
    });
  }

  onSearchChange(): void {
    clearTimeout(this.searchTimeout);
    this.searchTimeout = setTimeout(() => {
      this.loadCustomers();
    }, 300);
  }

  clearSearch(): void {
    this.searchQuery = '';
    this.loadCustomers();
  }

  setStatusFilter(status: boolean | null): void {
    this.statusFilter.set(status);
    this.loadCustomers();
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= (this.pagination()?.totalPages || 1)) {
      this.loadCustomers(page);
    }
  }

  getPageNumbers(): number[] {
    const pagination = this.pagination();
    if (!pagination) return [];

    const totalPages = pagination.totalPages;
    const currentPage = pagination.page;
    const pages: number[] = [];

    const start = Math.max(1, currentPage - 2);
    const end = Math.min(totalPages, currentPage + 2);

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }

    return pages;
  }

  getInitials(customer: Customer): string {
    return `${customer.firstName.charAt(0)}${customer.lastName.charAt(0)}`.toUpperCase();
  }

  formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR'
    }).format(amount);
  }

  viewCustomer(customer: Customer): void {
    this.selectedCustomer.set(null);
    this.customerOrders.set([]);
    this.loadingCustomerDetails.set(true);
    this.showViewModal.set(true);

    // Load customer details
    this.http.get<{ success: boolean; data: Customer }>(
      `${this.baseUrl}/customers/${customer.id}`
    ).subscribe({
      next: (response) => {
        this.loadingCustomerDetails.set(false);
        if (response.success) {
          this.selectedCustomer.set(response.data);
          this.loadCustomerOrders(customer.id);
        } else {
          this.showToast('Failed to load customer details', 'error');
          this.showViewModal.set(false);
        }
      },
      error: (error) => {
        this.loadingCustomerDetails.set(false);
        console.error('Error loading customer:', error);
        this.showToast('Failed to load customer details', 'error');
        this.showViewModal.set(false);
      }
    });
  }

  loadCustomerOrders(customerId: string): void {
    this.loadingOrders.set(true);

    this.http.get<{ success: boolean; data: CustomerOrder[] }>(
      `${this.baseUrl}/customers/${customerId}/orders?pageSize=5`
    ).subscribe({
      next: (response) => {
        if (response.success) {
          this.customerOrders.set(response.data);
        }
        this.loadingOrders.set(false);
      },
      error: (error) => {
        console.error('Error loading orders:', error);
        this.loadingOrders.set(false);
      }
    });
  }

  closeViewModal(): void {
    this.showViewModal.set(false);
    this.selectedCustomer.set(null);
    this.customerOrders.set([]);
    this.loadingCustomerDetails.set(false);
  }

  confirmDeactivate(customer: Customer): void {
    this.customerToDeactivate.set(customer);
    this.showDeactivateModal.set(true);
  }

  closeDeactivateModal(): void {
    this.showDeactivateModal.set(false);
    this.customerToDeactivate.set(null);
  }

  deactivateCustomer(): void {
    const customer = this.customerToDeactivate();
    if (!customer) return;

    this.processing.set(true);

    this.http.delete<{ success: boolean; message: string }>(
      `${this.baseUrl}/customers/${customer.id}`
    ).subscribe({
      next: (response) => {
        this.processing.set(false);
        if (response.success) {
          this.showToast('Customer deactivated successfully', 'success');
          this.closeDeactivateModal();
          this.loadCustomers();
          this.loadStats();
        } else {
          this.showToast(response.message || 'Failed to deactivate customer', 'error');
        }
      },
      error: (error) => {
        this.processing.set(false);
        const errorMessage = error.error?.message || 'Failed to deactivate customer';
        this.showToast(errorMessage, 'error');
        this.closeDeactivateModal();
      }
    });
  }

  // ----- Permanent delete -----
  confirmDelete(customer: Customer): void {
    this.customerToDelete.set(customer);
    this.showDeleteModal.set(true);
  }

  closeDeleteModal(): void {
    this.showDeleteModal.set(false);
    this.customerToDelete.set(null);
  }

  deleteCustomerPermanent(): void {
    const customer = this.customerToDelete();
    if (!customer) return;

    this.processing.set(true);
    this.http.delete<{ success: boolean; message: string }>(
      `${this.baseUrl}/customers/${customer.id}/permanent`
    ).subscribe({
      next: (response) => {
        this.processing.set(false);
        if (response.success) {
          this.showToast('Customer permanently deleted', 'success');
          this.closeDeleteModal();
          this.loadCustomers();
          this.loadStats();
        } else {
          this.showToast(response.message || 'Failed to delete customer', 'error');
        }
      },
      error: (error) => {
        this.processing.set(false);
        this.showToast(error.error?.message || 'Failed to delete customer', 'error');
        this.closeDeleteModal();
      }
    });
  }

  restoreCustomer(customer: Customer): void {
    this.processing.set(true);

    this.http.post<{ success: boolean; message: string }>(
      `${this.baseUrl}/customers/${customer.id}/restore`,
      {}
    ).subscribe({
      next: (response) => {
        this.processing.set(false);
        if (response.success) {
          this.showToast('Customer restored successfully', 'success');
          this.loadCustomers();
          this.loadStats();
        } else {
          this.showToast(response.message || 'Failed to restore customer', 'error');
        }
      },
      error: (error) => {
        this.processing.set(false);
        this.showToast('Failed to restore customer', 'error');
      }
    });
  }

  private showToast(message: string, type: 'success' | 'error'): void {
    this.toastMessage.set(message);
    this.toastType.set(type);
    setTimeout(() => this.toastMessage.set(null), 3000);
  }
}
