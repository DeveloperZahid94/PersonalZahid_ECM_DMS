import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { SuperAdminService } from '../../../core/services/super-admin.service';
import { ImpersonationService } from '../../../core/services/impersonation.service';
import {
  AdminUser,
  CreateAdminDto,
  UpdateAdminDto,
  ManagedUser
} from '../../../core/models';

type TabId = 'admins' | 'customers';
type ResetMode = 'generate' | 'manual';

@Component({
  selector: 'app-admin-management',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  template: `
    <div class="admin-management-container">
      <!-- Header -->
      <header class="page-header">
        <div class="header-left">
          <button class="back-btn" routerLink="/super-admin/dashboard">
            <i class="bi bi-arrow-left"></i>
          </button>
          <div>
            <h1>User Management</h1>
            <p>Create admins, reset passwords, impersonate users for debugging.</p>
          </div>
        </div>
        @if (activeTab() === 'admins') {
          <button class="btn-create" (click)="openCreateModal()">
            <i class="bi bi-plus-lg"></i> Add Admin
          </button>
        }
      </header>

      <!-- Tabs -->
      <div class="tab-bar">
        <button
          class="tab-btn"
          [class.active]="activeTab() === 'admins'"
          (click)="setTab('admins')">
          <i class="bi bi-shield-lock"></i> Admins
        </button>
        <button
          class="tab-btn"
          [class.active]="activeTab() === 'customers'"
          (click)="setTab('customers')">
          <i class="bi bi-people"></i> Customers
        </button>
      </div>

      <!-- Main Content -->
      <main class="page-main">
        @if (activeTab() === 'admins') {
          <div class="customer-toolbar">
            <input
              type="search"
              class="customer-search"
              placeholder="Search by email, name, or phone..."
              [(ngModel)]="adminSearch"
              (keyup.enter)="loadAdmins(1)"
            />
            <button class="btn-secondary" (click)="loadAdmins(1)">
              <i class="bi bi-search"></i> Search
            </button>
          </div>

          @if (loading()) {
            <div class="loading-state">
              <div class="spinner"></div>
              <p>Loading admin users...</p>
            </div>
          } @else if (admins().length === 0) {
            <div class="empty-state">
              <i class="bi bi-people"></i>
              <h3>No Admin Users</h3>
              <p>Create your first admin user to get started.</p>
              <button class="btn-primary" (click)="openCreateModal()">
                <i class="bi bi-plus-lg"></i> Create Admin
              </button>
            </div>
          } @else {
            <div class="admin-table-container">
              <table class="admin-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @for (admin of admins(); track admin.id) {
                    <tr>
                      <td>
                        <div class="user-info">
                          <div class="avatar">{{ getInitials(admin) }}</div>
                          <span>{{ admin.firstName }} {{ admin.lastName }}</span>
                        </div>
                      </td>
                      <td>{{ admin.email }}</td>
                      <td>{{ admin.phoneNumber || '-' }}</td>
                      <td>
                        <span class="status-badge" [class.active]="admin.isActive" [class.inactive]="!admin.isActive">
                          {{ admin.isActive ? 'Active' : 'Inactive' }}
                        </span>
                      </td>
                      <td>{{ formatDate(admin.createdAt) }}</td>
                      <td>
                        <div class="action-buttons">
                          <button class="btn-icon" title="Edit" (click)="openEditModal(admin)">
                            <i class="bi bi-pencil"></i>
                          </button>
                          <button class="btn-icon" title="Reset Password"
                                  (click)="openResetPasswordModal(adminAsManagedUser(admin), 'Admin')">
                            <i class="bi bi-key"></i>
                          </button>
                          <button class="btn-icon" title="Log in as this admin"
                                  (click)="confirmImpersonate(adminAsManagedUser(admin), 'Admin')"
                                  [disabled]="!admin.isActive">
                            <i class="bi bi-box-arrow-in-right"></i>
                          </button>
                          <button class="btn-icon danger" title="Delete" (click)="confirmDelete(admin)">
                            <i class="bi bi-trash"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            @if (adminTotalPages() > 1) {
              <div class="pagination-bar">
                <button class="btn-secondary"
                        [disabled]="adminPage() <= 1"
                        (click)="loadAdmins(adminPage() - 1)">
                  <i class="bi bi-chevron-left"></i> Prev
                </button>
                <span>Page {{ adminPage() }} of {{ adminTotalPages() }}</span>
                <button class="btn-secondary"
                        [disabled]="adminPage() >= adminTotalPages()"
                        (click)="loadAdmins(adminPage() + 1)">
                  Next <i class="bi bi-chevron-right"></i>
                </button>
              </div>
            }
          }
        } @else {
          <!-- Customers tab -->
          <div class="customer-toolbar">
            <input
              type="search"
              class="customer-search"
              placeholder="Search by email, name, or phone..."
              [(ngModel)]="customerSearch"
              (keyup.enter)="loadCustomers(1)"
            />
            <button class="btn-secondary" (click)="loadCustomers(1)">
              <i class="bi bi-search"></i> Search
            </button>
          </div>

          @if (customersLoading()) {
            <div class="loading-state">
              <div class="spinner"></div>
              <p>Loading customers...</p>
            </div>
          } @else if (customers().length === 0) {
            <div class="empty-state">
              <i class="bi bi-people"></i>
              <h3>No customers found</h3>
              <p>No registered customers match your filters.</p>
            </div>
          } @else {
            <div class="admin-table-container">
              <table class="admin-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @for (c of customers(); track c.id) {
                    <tr>
                      <td>
                        <div class="user-info">
                          <div class="avatar">{{ getCustomerInitials(c) }}</div>
                          <span>{{ c.firstName }} {{ c.lastName }}</span>
                        </div>
                      </td>
                      <td>{{ c.email }}</td>
                      <td>{{ c.phoneNumber || '-' }}</td>
                      <td>
                        <span class="status-badge" [class.active]="c.isActive" [class.inactive]="!c.isActive">
                          {{ c.isActive ? 'Active' : 'Inactive' }}
                        </span>
                      </td>
                      <td>{{ formatDate(c.createdAt) }}</td>
                      <td>
                        <div class="action-buttons">
                          <button class="btn-icon" title="Reset Password"
                                  (click)="openResetPasswordModal(c, 'Customer')">
                            <i class="bi bi-key"></i>
                          </button>
                          <button class="btn-icon" title="Log in as this customer"
                                  (click)="confirmImpersonate(c, 'Customer')"
                                  [disabled]="!c.isActive">
                            <i class="bi bi-box-arrow-in-right"></i>
                          </button>
                          <button class="btn-icon danger" title="Delete" (click)="confirmDeleteCustomer(c)">
                            <i class="bi bi-trash"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            @if (customerTotalPages() > 1) {
              <div class="pagination-bar">
                <button class="btn-secondary"
                        [disabled]="customerPage() <= 1"
                        (click)="loadCustomers(customerPage() - 1)">
                  <i class="bi bi-chevron-left"></i> Prev
                </button>
                <span>Page {{ customerPage() }} of {{ customerTotalPages() }}</span>
                <button class="btn-secondary"
                        [disabled]="customerPage() >= customerTotalPages()"
                        (click)="loadCustomers(customerPage() + 1)">
                  Next <i class="bi bi-chevron-right"></i>
                </button>
              </div>
            }
          }
        }
      </main>

      <!-- Create/Edit Admin Modal -->
      @if (showModal()) {
        <div class="modal-overlay" (click)="closeModal()">
          <div class="modal-content adm-modal" style="--w: 760px" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2>{{ editingAdmin() ? 'Edit Admin' : 'Create Admin' }}</h2>
              <button class="btn-close" (click)="closeModal()">
                <i class="bi bi-x-lg"></i>
              </button>
            </div>
            <form class="modal-body" (ngSubmit)="saveAdmin()">
              <div class="adm-cols">
              <div class="form-group">
                <label for="email">Email *</label>
                <input
                  type="email"
                  id="email"
                  [(ngModel)]="formData.email"
                  name="email"
                  required
                  placeholder="admin@example.com"
                />
              </div>
              @if (!editingAdmin()) {
                <div class="form-group">
                  <label for="password">Password *</label>
                  <input
                    type="password"
                    id="password"
                    [(ngModel)]="formData.password"
                    name="password"
                    required
                    minlength="6"
                    placeholder="Minimum 6 characters"
                  />
                </div>
              }
              <div class="form-row wide">
                <div class="form-group">
                  <label for="firstName">First Name *</label>
                  <input
                    type="text"
                    id="firstName"
                    [(ngModel)]="formData.firstName"
                    name="firstName"
                    required
                    placeholder="John"
                  />
                </div>
                <div class="form-group">
                  <label for="lastName">Last Name *</label>
                  <input
                    type="text"
                    id="lastName"
                    [(ngModel)]="formData.lastName"
                    name="lastName"
                    required
                    placeholder="Doe"
                  />
                </div>
              </div>
              <div class="form-group">
                <label for="phoneNumber">Phone Number</label>
                <input
                  type="tel"
                  id="phoneNumber"
                  [(ngModel)]="formData.phoneNumber"
                  name="phoneNumber"
                  placeholder="+1 234 567 8900"
                />
              </div>
              @if (editingAdmin()) {
                <div class="form-group">
                  <label class="checkbox-label">
                    <input
                      type="checkbox"
                      [(ngModel)]="formData.isActive"
                      name="isActive"
                    />
                    <span>Active</span>
                  </label>
                </div>
              }
              </div>
              <div class="modal-actions">
                <button type="button" class="btn-cancel" (click)="closeModal()">Cancel</button>
                <button type="submit" class="btn-save" [disabled]="saving()">
                  @if (saving()) {
                    <span class="spinner-small"></span> Saving...
                  } @else {
                    <i class="bi bi-check2"></i> {{ editingAdmin() ? 'Update' : 'Create' }}
                  }
                </button>
              </div>
            </form>
          </div>
        </div>
      }

      <!-- Reset Password Modal (works for both admins & customers) -->
      @if (showResetPasswordModal()) {
        <div class="modal-overlay" (click)="closeResetPasswordModal()">
          <div class="modal-content adm-modal" style="--w: 800px" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2>Reset Password</h2>
              <button class="btn-close" (click)="closeResetPasswordModal()">
                <i class="bi bi-x-lg"></i>
              </button>
            </div>
            <form class="modal-body" (ngSubmit)="resetPassword()">
              <p class="reset-info">
                Reset password for
                <strong>{{ selectedUser()?.email }}</strong>
                ({{ selectedUserRole() }})
              </p>

              <div class="reset-mode-group">
                <label class="reset-mode-option" [class.selected]="resetMode() === 'generate'">
                  <input type="radio" name="resetMode" value="generate"
                         [checked]="resetMode() === 'generate'"
                         (change)="resetMode.set('generate')" />
                  <div>
                    <strong>Generate a strong temporary password</strong>
                    <small>The system creates a one-time password and shows it to you once. Recommended.</small>
                  </div>
                </label>
                <label class="reset-mode-option" [class.selected]="resetMode() === 'manual'">
                  <input type="radio" name="resetMode" value="manual"
                         [checked]="resetMode() === 'manual'"
                         (change)="resetMode.set('manual')" />
                  <div>
                    <strong>Set a password manually</strong>
                    <small>Choose a password yourself. Useful if the user dictated one over the phone.</small>
                  </div>
                </label>
              </div>

              @if (resetMode() === 'manual') {
                <div class="adm-cols mb-3">
                <div class="form-group">
                  <label for="newPassword">New Password *</label>
                  <input
                    type="password"
                    id="newPassword"
                    [(ngModel)]="newPassword"
                    name="newPassword"
                    required
                    minlength="6"
                    placeholder="Minimum 6 characters"
                  />
                </div>
                <div class="form-group">
                  <label for="confirmPassword">Confirm Password *</label>
                  <input
                    type="password"
                    id="confirmPassword"
                    [(ngModel)]="confirmPassword"
                    name="confirmPassword"
                    required
                    placeholder="Confirm password"
                  />
                </div>
                @if (newPassword && confirmPassword && newPassword !== confirmPassword) {
                  <p class="error-text wide">Passwords do not match</p>
                }
                </div>
              }

              <p class="note">
                <i class="bi bi-info-circle"></i>
                The user will be required to change this password on their next login.
              </p>

              <div class="modal-actions">
                <button type="button" class="btn-cancel" (click)="closeResetPasswordModal()">Cancel</button>
                <button
                  type="submit"
                  class="btn-save"
                  [disabled]="saving() || !isResetReady()"
                >
                  @if (saving()) {
                    <span class="spinner-small"></span> Resetting...
                  } @else {
                    <i class="bi bi-key"></i>
                    {{ resetMode() === 'generate' ? 'Generate & Reset' : 'Reset Password' }}
                  }
                </button>
              </div>
            </form>
          </div>
        </div>
      }

      <!-- Reveal-once temp password modal -->
      @if (revealedPassword()) {
        <div class="modal-overlay" (click)="closeRevealModal()">
          <div class="modal-content" (click)="$event.stopPropagation()">
            <div class="modal-header reveal">
              <h2><i class="bi bi-shield-check"></i> Temporary Password</h2>
            </div>
            <div class="modal-body">
              <p class="reveal-warning">
                <i class="bi bi-exclamation-triangle-fill"></i>
                <strong>Copy this password now.</strong> It will not be shown again — the system
                does not store it in plaintext and there's no way to recover it.
              </p>
              <div class="reveal-box">
                <code>{{ revealedPassword() }}</code>
                <button class="copy-btn" type="button" (click)="copyRevealed()">
                  <i class="bi" [class.bi-clipboard]="!copied()" [class.bi-clipboard-check]="copied()"></i>
                  {{ copied() ? 'Copied' : 'Copy' }}
                </button>
              </div>
              <p class="note">
                Hand it to <strong>{{ selectedUser()?.email }}</strong>. They will be required to
                change it on their next login.
              </p>
              <div class="modal-actions">
                <button type="button" class="btn-save" (click)="closeRevealModal()">
                  I've saved it — close
                </button>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- Impersonation Confirm Modal -->
      @if (showImpersonateModal()) {
        <div class="modal-overlay" (click)="closeImpersonateModal()">
          <div class="modal-content small" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2><i class="bi bi-box-arrow-in-right"></i> Log in as user</h2>
              <button class="btn-close" (click)="closeImpersonateModal()">
                <i class="bi bi-x-lg"></i>
              </button>
            </div>
            <div class="modal-body">
              <p class="reset-info">
                You're about to start a session as
                <strong>{{ selectedUser()?.email }}</strong>
                ({{ selectedUserRole() }}).
              </p>
              <p class="note">
                A red banner will be visible across the app while impersonating. Click
                <strong>Exit</strong> on the banner to return to your SuperAdmin session.
                This action is recorded in the audit log.
              </p>
              <div class="modal-actions">
                <button type="button" class="btn-cancel" (click)="closeImpersonateModal()">Cancel</button>
                <button class="btn-save" (click)="startImpersonate()" [disabled]="saving()">
                  @if (saving()) {
                    <span class="spinner-small"></span> Starting...
                  } @else {
                    <i class="bi bi-box-arrow-in-right"></i> Start session
                  }
                </button>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- Delete Confirmation Modal -->
      @if (showDeleteModal()) {
        <div class="modal-overlay" (click)="closeDeleteModal()">
          <div class="modal-content small" (click)="$event.stopPropagation()">
            <div class="modal-header danger">
              <h2>Delete {{ deleteRole() }}</h2>
              <button class="btn-close" (click)="closeDeleteModal()">
                <i class="bi bi-x-lg"></i>
              </button>
            </div>
            <div class="modal-body">
              <p class="delete-warning">
                Are you sure you want to delete <strong>{{ deleteUser()?.email }}</strong>?
              </p>
              <p class="delete-note">
                @if (deleteRole() === 'Admin') {
                  This action will deactivate the user and remove their menu access.
                } @else {
                  This will deactivate the customer. Blocked if they have pending/active orders.
                }
              </p>
              <div class="modal-actions">
                <button type="button" class="btn-cancel" (click)="closeDeleteModal()">Cancel</button>
                <button class="btn-delete" (click)="performDelete()" [disabled]="saving()">
                  @if (saving()) {
                    <span class="spinner-small"></span> Deleting...
                  } @else {
                    <i class="bi bi-trash"></i> Delete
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
    .admin-management-container { min-height: 100vh; background: var(--adm-night); }
    .page-header {
      display: flex; justify-content: space-between; align-items: center;
      padding: 1.5rem 2rem;
      background: rgba(255, 255, 255, 0.02);
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    .header-left { display: flex; align-items: center; gap: 1rem; }
    .back-btn {
      width: 40px; height: 40px; border-radius: 8px;
      background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1);
      color: var(--adm-night-muted); cursor: pointer; display: flex; align-items: center; justify-content: center;
      transition: all 0.2s;
    }
    .back-btn:hover { background: rgba(255, 255, 255, 0.1); color: white; }
    .page-header h1 { color: white; font-size: 1.5rem; font-weight: 700; margin: 0; }
    .page-header p { color: var(--adm-night-muted); font-size: 0.875rem; margin: 0.25rem 0 0; }
    .btn-create {
      display: flex; align-items: center; gap: 0.5rem;
      padding: 0.75rem 1.25rem;
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      border: none; border-radius: 8px; color: white; font-weight: 500; cursor: pointer;
      transition: opacity 0.2s;
    }
    .btn-create:hover { opacity: 0.9; }

    .tab-bar {
      display: flex; gap: 0.25rem;
      padding: 0 2rem;
      background: rgba(255, 255, 255, 0.02);
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    .tab-btn {
      display: inline-flex; align-items: center; gap: 0.5rem;
      padding: 0.85rem 1.25rem;
      background: transparent; border: none;
      color: var(--adm-night-muted); font-weight: 500; font-size: 0.9rem; cursor: pointer;
      border-bottom: 2px solid transparent;
    }
    .tab-btn:hover { color: white; }
    .tab-btn.active { color: white; border-bottom-color: var(--adm-accent); }

    .page-main { padding: 2rem; }
    .loading-state, .empty-state { text-align: center; padding: 4rem 2rem; color: var(--adm-night-muted); }
    .spinner {
      width: 48px; height: 48px;
      border: 3px solid rgba(255, 255, 255, 0.1);
      border-radius: 50%; border-top-color: var(--adm-accent);
      animation: spin 1s linear infinite; margin: 0 auto 1rem;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .empty-state i { font-size: 3rem; margin-bottom: 1rem; display: block; }
    .empty-state h3 { color: white; margin-bottom: 0.5rem; }
    .btn-primary {
      display: inline-flex; align-items: center; gap: 0.5rem;
      padding: 0.75rem 1.5rem;
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      border: none; border-radius: 8px; color: white; font-weight: 500;
      cursor: pointer; margin-top: 1rem;
    }
    .btn-secondary {
      display: inline-flex; align-items: center; gap: 0.5rem;
      padding: 0.5rem 1rem;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.15);
      border-radius: 6px; color: #e2e8f0; font-size: 0.875rem; cursor: pointer;
    }
    .btn-secondary:disabled { opacity: 0.4; cursor: not-allowed; }
    .btn-secondary:hover:not(:disabled) { background: rgba(255, 255, 255, 0.1); }

    .customer-toolbar {
      display: flex; gap: 0.5rem; margin-bottom: 1rem;
    }
    .customer-search {
      flex: 1; max-width: 420px;
      padding: 0.6rem 0.9rem;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 8px; color: white; font-size: 0.875rem; outline: none;
    }
    .customer-search:focus { border-color: var(--adm-accent); }
    .pagination-bar {
      display: flex; align-items: center; justify-content: center; gap: 1rem;
      margin-top: 1rem; color: var(--adm-night-muted); font-size: 0.875rem;
    }

    .admin-table-container {
      background: rgba(255, 255, 255, 0.02);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px; overflow: hidden;
    }
    .admin-table { width: 100%; border-collapse: collapse; }
    .admin-table th {
      text-align: left; padding: 1rem 1.25rem;
      background: rgba(255, 255, 255, 0.02);
      color: var(--adm-night-muted); font-weight: 500; font-size: 0.875rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    .admin-table td { padding: 1rem 1.25rem; color: #e2e8f0; border-bottom: 1px solid rgba(255, 255, 255, 0.05); }
    .admin-table tr:last-child td { border-bottom: none; }
    .admin-table tr:hover td { background: rgba(255, 255, 255, 0.02); }

    .user-info { display: flex; align-items: center; gap: 0.75rem; }
    .avatar {
      width: 36px; height: 36px; border-radius: 50%;
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      display: flex; align-items: center; justify-content: center;
      color: white; font-weight: 600; font-size: 0.875rem;
    }
    .status-badge {
      display: inline-block; padding: 0.25rem 0.75rem;
      border-radius: 20px; font-size: 0.75rem; font-weight: 500;
    }
    .status-badge.active { background: rgba(34, 197, 94, 0.2); color: #22c55e; }
    .status-badge.inactive { background: rgba(239, 68, 68, 0.2); color: #ef4444; }

    .action-buttons { display: flex; gap: 0.5rem; }
    .btn-icon {
      width: 32px; height: 32px; border-radius: 6px;
      background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1);
      color: var(--adm-night-muted); cursor: pointer;
      display: flex; align-items: center; justify-content: center; transition: all 0.2s;
    }
    .btn-icon:hover { background: rgba(255, 255, 255, 0.1); color: white; }
    .btn-icon:disabled { opacity: 0.35; cursor: not-allowed; }
    .btn-icon.danger:hover { background: rgba(239, 68, 68, 0.2); color: #ef4444; border-color: rgba(239, 68, 68, 0.3); }

    /* Modal */
    .modal-overlay {
      position: fixed; top: 0; left: 0; right: 0; bottom: 0;
      background: rgba(0, 0, 0, 0.7);
      display: flex; align-items: center; justify-content: center;
      z-index: 1000; padding: 1rem;
    }
    .modal-content {
      background: var(--adm-night-2); border-radius: 12px;
      width: 100%; max-width: 520px; max-height: 90vh; overflow-y: auto;
      border: 1px solid rgba(255, 255, 255, 0.1);
    }
    .modal-content.small { max-width: 400px; }
    .modal-header {
      display: flex; justify-content: space-between; align-items: center;
      padding: 1.25rem 1.5rem; border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    .modal-header.danger { background: rgba(239, 68, 68, 0.1); }
    .modal-header.reveal { background: rgba(34, 197, 94, 0.1); }
    .modal-header h2 { color: white; font-size: 1.125rem; font-weight: 600; margin: 0; display: inline-flex; gap: 0.5rem; align-items: center; }
    .btn-close {
      width: 32px; height: 32px; border-radius: 6px;
      background: transparent; border: none; color: var(--adm-night-muted); cursor: pointer;
      display: flex; align-items: center; justify-content: center;
    }
    .btn-close:hover { color: white; background: rgba(255, 255, 255, 0.1); }
    .modal-body { padding: 1.5rem; }
    .form-group { margin-bottom: 1.25rem; }
    .form-group label {
      display: block; color: var(--adm-night-muted); font-size: 0.875rem; margin-bottom: 0.5rem;
    }
    .form-group input[type="text"],
    .form-group input[type="email"],
    .form-group input[type="password"],
    .form-group input[type="tel"] {
      width: 100%; padding: 0.75rem 1rem;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 8px; color: white; font-size: 0.875rem;
      outline: none; transition: border-color 0.2s;
    }
    .form-group input:focus { border-color: var(--adm-accent); }
    .form-group input::placeholder { color: var(--adm-night-muted); }
    .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
    .checkbox-label { display: flex; align-items: center; gap: 0.5rem; cursor: pointer; color: #e2e8f0; }
    .checkbox-label input[type="checkbox"] { width: 18px; height: 18px; accent-color: var(--adm-accent); }

    .reset-mode-group { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 0.75rem; margin-bottom: 1rem; }
    .reset-mode-option {
      display: flex; align-items: flex-start; gap: 0.75rem; padding: 0.9rem 1rem;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 8px; cursor: pointer; color: #e2e8f0;
    }
    .reset-mode-option.selected { border-color: var(--adm-accent); background: rgba(var(--adm-accent-rgb), 0.08); }
    .reset-mode-option input[type="radio"] { margin-top: 0.25rem; accent-color: var(--adm-accent); }
    .reset-mode-option strong { display: block; font-size: 0.9rem; }
    .reset-mode-option small { display: block; color: var(--adm-night-muted); font-size: 0.8rem; margin-top: 0.15rem; }

    .modal-actions {
      display: flex; justify-content: flex-end; gap: 0.75rem;
      padding-top: 1rem; border-top: 1px solid rgba(255, 255, 255, 0.1); margin-top: 1rem;
    }
    .btn-cancel {
      padding: 0.625rem 1.25rem;
      background: transparent; border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 6px; color: var(--adm-night-muted); cursor: pointer; transition: all 0.2s;
    }
    .btn-cancel:hover { background: rgba(255, 255, 255, 0.05); color: white; }
    .btn-save {
      display: inline-flex; align-items: center; gap: 0.5rem;
      padding: 0.625rem 1.25rem;
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      border: none; border-radius: 6px; color: white; font-weight: 500; cursor: pointer;
    }
    .btn-save:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn-delete {
      display: inline-flex; align-items: center; gap: 0.5rem;
      padding: 0.625rem 1.25rem;
      background: #ef4444; border: none; border-radius: 6px;
      color: white; font-weight: 500; cursor: pointer;
    }
    .btn-delete:disabled { opacity: 0.5; cursor: not-allowed; }
    .spinner-small {
      width: 14px; height: 14px;
      border: 2px solid rgba(255, 255, 255, 0.3); border-radius: 50%;
      border-top-color: white; animation: spin 1s linear infinite;
    }
    .reset-info, .delete-warning { color: #e2e8f0; margin-bottom: 1rem; }
    .delete-note { color: var(--adm-night-muted); font-size: 0.875rem; margin-bottom: 1rem; }
    .error-text { color: #ef4444; font-size: 0.875rem; margin-top: 0.5rem; }
    .note {
      color: var(--adm-night-muted); font-size: 0.85rem;
      background: rgba(255, 255, 255, 0.03);
      border-left: 3px solid var(--adm-accent);
      padding: 0.6rem 0.9rem; margin: 0 0 1rem 0; border-radius: 4px;
    }
    .note i { margin-right: 0.4rem; color: var(--adm-accent-bright); }

    .reveal-warning {
      display: flex; gap: 0.6rem; align-items: flex-start;
      padding: 0.85rem 1rem;
      background: rgba(245, 158, 11, 0.12);
      border: 1px solid rgba(245, 158, 11, 0.35);
      border-radius: 8px; color: #fcd34d; font-size: 0.875rem; margin-bottom: 1rem;
    }
    .reveal-warning i { font-size: 1.1rem; color: #fcd34d; }
    .reveal-box {
      display: flex; align-items: center; gap: 0.6rem;
      padding: 1rem;
      background: var(--adm-night); border: 1px solid rgba(255, 255, 255, 0.15);
      border-radius: 8px; margin-bottom: 1rem;
    }
    .reveal-box code {
      flex: 1; font-family: 'Courier New', monospace; font-size: 1.05rem;
      color: #22c55e; letter-spacing: 0.05em; word-break: break-all;
    }
    .copy-btn {
      display: inline-flex; align-items: center; gap: 0.4rem;
      padding: 0.5rem 0.85rem;
      background: rgba(34, 197, 94, 0.15);
      border: 1px solid rgba(34, 197, 94, 0.4);
      border-radius: 6px; color: #22c55e; font-size: 0.85rem; cursor: pointer;
    }
    .copy-btn:hover { background: rgba(34, 197, 94, 0.25); }

    .toast {
      position: fixed; bottom: 2rem; right: 2rem;
      display: flex; align-items: center; gap: 0.75rem;
      padding: 1rem 1.5rem; border-radius: 8px; font-size: 0.875rem;
      animation: slideIn 0.3s ease; z-index: 1001;
    }
    .toast.success { background: #22c55e; color: white; }
    .toast.error { background: #ef4444; color: white; }
    @keyframes slideIn {
      from { transform: translateX(100%); opacity: 0; }
      to   { transform: translateX(0);    opacity: 1; }
    }

    @media (max-width: 768px) {
      .page-header { flex-direction: column; align-items: flex-start; gap: 1rem; }
      .btn-create { width: 100%; justify-content: center; }
      .admin-table-container { overflow-x: auto; }
      .admin-table { min-width: 600px; }
      .form-row { grid-template-columns: 1fr; }
    }
  `]
})
export class AdminManagementComponent implements OnInit {
  private superAdminService = inject(SuperAdminService);
  private impersonationService = inject(ImpersonationService);
  private router = inject(Router);

  // Tab state
  activeTab = signal<TabId>('admins');

  // Admins
  admins = signal<AdminUser[]>([]);
  loading = signal(true);
  saving = signal(false);
  adminSearch = '';
  adminPage = signal(1);
  adminPageSize = 20;
  adminTotalPages = signal(1);

  // Customers
  customers = signal<ManagedUser[]>([]);
  customersLoading = signal(false);
  customerSearch = '';
  customerPage = signal(1);
  customerPageSize = 20;
  customerTotalPages = signal(1);
  customersLoaded = signal(false);

  // Modals
  showModal = signal(false);
  showResetPasswordModal = signal(false);
  showDeleteModal = signal(false);
  showImpersonateModal = signal(false);

  editingAdmin = signal<AdminUser | null>(null);
  selectedAdmin = signal<AdminUser | null>(null);
  selectedUser = signal<ManagedUser | null>(null);
  // Delete-confirmation target (works for both admins and customers).
  deleteUser = signal<ManagedUser | null>(null);
  deleteRole = signal<'Admin' | 'Customer'>('Admin');
  selectedUserRole = signal<'Admin' | 'Customer'>('Admin');

  // Reset password
  resetMode = signal<ResetMode>('generate');
  newPassword = '';
  confirmPassword = '';
  revealedPassword = signal<string | null>(null);
  copied = signal(false);

  formData: CreateAdminDto & { isActive?: boolean } = {
    email: '', password: '', firstName: '', lastName: '', phoneNumber: '', isActive: true
  };

  toastMessage = signal<string | null>(null);
  toastType = signal<'success' | 'error'>('success');

  /** A plain method: the two passwords are not signals, so a computed() would never notice them change. */
  isResetReady(): boolean {
    if (this.resetMode() === 'generate') return true;
    return this.newPassword.length >= 6 && this.newPassword === this.confirmPassword;
  }

  ngOnInit(): void {
    if (!this.superAdminService.isAuthenticated()) {
      this.router.navigate(['/super-admin/login']);
      return;
    }
    this.loadAdmins(1);
  }

  setTab(tab: TabId): void {
    this.activeTab.set(tab);
    if (tab === 'customers' && !this.customersLoaded()) {
      this.loadCustomers(1);
    }
  }

  // ----- Admins -----
  loadAdmins(page: number = 1): void {
    this.loading.set(true);
    this.adminPage.set(page);
    this.superAdminService.getAllAdmins({
      search: this.adminSearch.trim() || undefined,
      page,
      pageSize: this.adminPageSize
    }).subscribe({
      next: (response) => {
        this.admins.set(response.data || []);
        this.adminTotalPages.set(response.pagination?.totalPages || 1);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.showToast('Failed to load admin users', 'error');
      }
    });
  }

  getInitials(admin: AdminUser): string {
    return `${admin.firstName.charAt(0)}${admin.lastName.charAt(0)}`.toUpperCase();
  }

  // Bridge: the reset/impersonate modals work on ManagedUser, but the admins list
  // returns AdminUser. Shape-compatible — this just satisfies the type checker.
  adminAsManagedUser(a: AdminUser): ManagedUser {
    return {
      id: a.id,
      email: a.email,
      firstName: a.firstName,
      lastName: a.lastName,
      phoneNumber: a.phoneNumber,
      isActive: a.isActive,
      createdAt: a.createdAt
    };
  }

  formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric', month: 'short', day: 'numeric'
    });
  }

  openCreateModal(): void {
    this.editingAdmin.set(null);
    this.formData = { email: '', password: '', firstName: '', lastName: '', phoneNumber: '', isActive: true };
    this.showModal.set(true);
  }

  openEditModal(admin: AdminUser): void {
    this.editingAdmin.set(admin);
    this.formData = {
      email: admin.email, password: '',
      firstName: admin.firstName, lastName: admin.lastName,
      phoneNumber: admin.phoneNumber || '', isActive: admin.isActive
    };
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
    this.editingAdmin.set(null);
  }

  saveAdmin(): void {
    if (this.editingAdmin()) this.updateAdmin();
    else this.createAdmin();
  }

  createAdmin(): void {
    if (!this.formData.email || !this.formData.password ||
        !this.formData.firstName || !this.formData.lastName) {
      this.showToast('Please fill in all required fields', 'error');
      return;
    }
    this.saving.set(true);
    this.superAdminService.createAdmin({
      email: this.formData.email,
      password: this.formData.password,
      firstName: this.formData.firstName,
      lastName: this.formData.lastName,
      phoneNumber: this.formData.phoneNumber || undefined
    }).subscribe({
      next: (response) => {
        this.saving.set(false);
        if (response.success) {
          this.showToast('Admin user created successfully', 'success');
          this.closeModal();
          this.loadAdmins();
        } else {
          this.showToast(response.message || 'Failed to create admin', 'error');
        }
      },
      error: (error) => {
        this.saving.set(false);
        this.showToast(error.error?.message || 'Failed to create admin', 'error');
      }
    });
  }

  updateAdmin(): void {
    const admin = this.editingAdmin();
    if (!admin) return;

    const updateDto: UpdateAdminDto = {};
    if (this.formData.email !== admin.email) updateDto.email = this.formData.email;
    if (this.formData.firstName !== admin.firstName) updateDto.firstName = this.formData.firstName;
    if (this.formData.lastName !== admin.lastName) updateDto.lastName = this.formData.lastName;
    if (this.formData.phoneNumber !== (admin.phoneNumber || '')) updateDto.phoneNumber = this.formData.phoneNumber;
    if (this.formData.isActive !== admin.isActive) updateDto.isActive = this.formData.isActive;

    if (Object.keys(updateDto).length === 0) {
      this.showToast('No changes to save', 'error');
      return;
    }

    this.saving.set(true);
    this.superAdminService.updateAdmin(admin.id, updateDto).subscribe({
      next: (response) => {
        this.saving.set(false);
        if (response.success) {
          this.showToast('Admin user updated successfully', 'success');
          this.closeModal();
          this.loadAdmins();
        } else {
          this.showToast(response.message || 'Failed to update admin', 'error');
        }
      },
      error: (error) => {
        this.saving.set(false);
        this.showToast(error.error?.message || 'Failed to update admin', 'error');
      }
    });
  }

  // ----- Customers -----
  loadCustomers(page: number): void {
    this.customersLoading.set(true);
    this.customerPage.set(page);
    this.superAdminService.getCustomers({
      search: this.customerSearch.trim() || undefined,
      page,
      pageSize: this.customerPageSize
    }).subscribe({
      next: (resp) => {
        this.customers.set(resp.data || []);
        this.customerTotalPages.set(resp.pagination?.totalPages || 1);
        this.customersLoaded.set(true);
        this.customersLoading.set(false);
      },
      error: () => {
        this.customersLoading.set(false);
        this.showToast('Failed to load customers', 'error');
      }
    });
  }

  getCustomerInitials(c: ManagedUser): string {
    const a = c.firstName?.charAt(0) ?? '';
    const b = c.lastName?.charAt(0) ?? '';
    return (a + b).toUpperCase() || c.email.charAt(0).toUpperCase();
  }

  // ----- Reset password (admin or customer) -----
  openResetPasswordModal(user: ManagedUser, role: 'Admin' | 'Customer'): void {
    this.selectedUser.set(user);
    this.selectedUserRole.set(role);
    this.resetMode.set('generate');
    this.newPassword = '';
    this.confirmPassword = '';
    this.revealedPassword.set(null);
    this.copied.set(false);
    this.showResetPasswordModal.set(true);
  }

  closeResetPasswordModal(): void {
    this.showResetPasswordModal.set(false);
  }

  resetPassword(): void {
    const user = this.selectedUser();
    if (!user || !this.isResetReady()) return;

    const newPwd = this.resetMode() === 'manual' ? this.newPassword : undefined;

    this.saving.set(true);
    this.superAdminService.resetUserPassword(user.id, newPwd).subscribe({
      next: (resp) => {
        this.saving.set(false);
        if (!resp.success) {
          this.showToast(resp.message || 'Failed to reset password', 'error');
          return;
        }
        this.showResetPasswordModal.set(false);
        if (resp.tempPassword) {
          // Reveal-once flow: surface the generated password.
          this.revealedPassword.set(resp.tempPassword);
        } else {
          this.showToast('Password reset successfully', 'success');
        }
      },
      error: (error) => {
        this.saving.set(false);
        this.showToast(error.error?.message || 'Failed to reset password', 'error');
      }
    });
  }

  async copyRevealed(): Promise<void> {
    const pwd = this.revealedPassword();
    if (!pwd) return;
    try {
      await navigator.clipboard.writeText(pwd);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    } catch {
      this.showToast('Copy failed — select the password manually', 'error');
    }
  }

  closeRevealModal(): void {
    this.revealedPassword.set(null);
    this.copied.set(false);
  }

  // ----- Impersonation -----
  confirmImpersonate(user: ManagedUser, role: 'Admin' | 'Customer'): void {
    this.selectedUser.set(user);
    this.selectedUserRole.set(role);
    this.showImpersonateModal.set(true);
  }

  closeImpersonateModal(): void {
    this.showImpersonateModal.set(false);
  }

  startImpersonate(): void {
    const user = this.selectedUser();
    if (!user) return;
    this.saving.set(true);
    this.impersonationService.start(user.id).subscribe({
      next: () => {
        this.saving.set(false);
        this.showImpersonateModal.set(false);
        // Navigation is handled inside ImpersonationService.start().
      },
      error: (err) => {
        this.saving.set(false);
        this.showToast(err.message || 'Failed to impersonate user', 'error');
      }
    });
  }

  // ----- Delete user (admin or customer) -----
  confirmDelete(admin: AdminUser): void {
    this.deleteUser.set(this.adminAsManagedUser(admin));
    this.deleteRole.set('Admin');
    this.showDeleteModal.set(true);
  }

  confirmDeleteCustomer(c: ManagedUser): void {
    this.deleteUser.set(c);
    this.deleteRole.set('Customer');
    this.showDeleteModal.set(true);
  }

  closeDeleteModal(): void {
    this.showDeleteModal.set(false);
    this.deleteUser.set(null);
  }

  performDelete(): void {
    const user = this.deleteUser();
    if (!user) return;
    const role = this.deleteRole();

    this.saving.set(true);
    const req = role === 'Admin'
      ? this.superAdminService.deleteAdmin(user.id)
      : this.superAdminService.deleteCustomer(user.id);

    req.subscribe({
      next: (response) => {
        this.saving.set(false);
        if (response.success) {
          this.showToast(`${role} deleted successfully`, 'success');
          this.closeDeleteModal();
          role === 'Admin' ? this.loadAdmins(this.adminPage()) : this.loadCustomers(this.customerPage());
        } else {
          this.showToast(response.message || `Failed to delete ${role.toLowerCase()}`, 'error');
        }
      },
      error: (error) => {
        this.saving.set(false);
        this.showToast(error.error?.message || `Failed to delete ${role.toLowerCase()}`, 'error');
      }
    });
  }

  private showToast(message: string, type: 'success' | 'error'): void {
    this.toastMessage.set(message);
    this.toastType.set(type);
    setTimeout(() => this.toastMessage.set(null), 3000);
  }
}
