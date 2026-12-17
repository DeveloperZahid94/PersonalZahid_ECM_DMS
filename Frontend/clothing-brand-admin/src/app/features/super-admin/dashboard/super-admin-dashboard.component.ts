import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { SuperAdminService } from '../../../core/services/super-admin.service';
import { DepthStageDirective } from '../../../shared/directives/depth-stage.directive';
import { ThemeService } from '../../../core/services/theme.service';

@Component({
  selector: 'app-super-admin-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, DepthStageDirective],
  template: `
    <div class="dashboard-container">
      <!-- Header -->
      <header class="dashboard-header">
        <div class="header-left">
          <div class="logo">
            <i class="bi bi-shield-lock-fill"></i>
            <span>SuperAdmin</span>
          </div>
        </div>
        <div class="header-right">
          <div class="admin-info">
            <i class="bi bi-person-circle"></i>
            <span class="admin-name">zahidAnjum</span>
          </div>
          <span class="brand-name">{{ themeService.getBrandName() }}</span>
          <button class="btn-logout" (click)="logout()">
            <i class="bi bi-box-arrow-right"></i>
            Logout
          </button>
        </div>
      </header>

      <!-- Main Content -->
      <main class="dashboard-main" admDepthStage>
        <div class="welcome-section">
          <h1>Welcome, zahidAnjum!</h1>
          <p>Configure your brand settings and customize the application appearance</p>
        </div>

        <div class="cards-grid">
          <!-- Brand Settings Card -->
          <div class="action-card" routerLink="/super-admin/brand-settings">
            <div class="card-icon" style="--c: var(--adm-accent); --e: var(--adm-accent-edge)">
              <i class="bi bi-palette-fill"></i>
            </div>
            <div class="card-content">
              <h3>Brand Settings</h3>
              <p>Customize brand name, logo, colors, and theme settings</p>
            </div>
            <i class="bi bi-chevron-right card-arrow"></i>
          </div>

          <!-- Change Password Card -->
          <div class="action-card" (click)="showChangePassword.set(true)">
            <div class="card-icon" style="--c: var(--nut-raisin); --e: #955f00">
              <i class="bi bi-key-fill"></i>
            </div>
            <div class="card-content">
              <h3>Change Password</h3>
              <p>Update your SuperAdmin access password</p>
            </div>
            <i class="bi bi-chevron-right card-arrow"></i>
          </div>

          <!-- Database Monitor Card -->
          <div class="action-card" routerLink="/super-admin/database">
            <div class="card-icon" style="--c: var(--nut-pistachio); --e: #52671f">
              <i class="bi bi-database"></i>
            </div>
            <div class="card-content">
              <h3>Database Monitor</h3>
              <p>Query and monitor database health and data</p>
            </div>
            <i class="bi bi-chevron-right card-arrow"></i>
          </div>

          <!-- Database Backup & Tools Card -->
          <div class="action-card" routerLink="/super-admin/database-tools">
            <div class="card-icon" style="--c: var(--nut-almond); --e: #6a3a18">
              <i class="bi bi-database-down"></i>
            </div>
            <div class="card-content">
              <h3>Database Backup &amp; Tools</h3>
              <p>Back up the database, copy and restore tables</p>
            </div>
            <i class="bi bi-chevron-right card-arrow"></i>
          </div>

          <!-- Error Logs Card -->
          <div class="action-card" routerLink="/super-admin/error-logs">
            <div class="card-icon" style="--c: var(--nut-sky); --e: #1b5573">
              <i class="bi bi-exclamation-triangle"></i>
            </div>
            <div class="card-content">
              <h3>Error Logs</h3>
              <p>Monitor API errors and exceptions</p>
            </div>
            <i class="bi bi-chevron-right card-arrow"></i>
          </div>

          <!-- Menu Access Card -->
          <div class="action-card" routerLink="/super-admin/menu-access">
            <div class="card-icon" style="--c: var(--nut-date); --e: #431a24">
              <i class="bi bi-shield-lock"></i>
            </div>
            <div class="card-content">
              <h3>Menu Access</h3>
              <p>Manage Admin users menu permissions</p>
            </div>
            <i class="bi bi-chevron-right card-arrow"></i>
          </div>

          <!-- Product Type Presets Card -->
          <div class="action-card" routerLink="/super-admin/product-type-presets">
            <div class="card-icon" style="--c: var(--adm-accent); --e: var(--adm-accent-edge)">
              <i class="bi bi-ui-checks-grid"></i>
            </div>
            <div class="card-content">
              <h3>Product Type Presets</h3>
              <p>Configure the "What are you selling?" category options</p>
            </div>
            <i class="bi bi-chevron-right card-arrow"></i>
          </div>

          <!-- Admin Alerts Card -->
          <div class="action-card" routerLink="/super-admin/admin-alerts">
            <div class="card-icon" style="--c: var(--nut-raisin); --e: #955f00">
              <i class="bi bi-megaphone"></i>
            </div>
            <div class="card-content">
              <h3>Admin Alerts</h3>
              <p>Send banner messages to admins (e.g. payment reminders)</p>
            </div>
            <i class="bi bi-chevron-right card-arrow"></i>
          </div>

          <!-- Admin Management Card -->
          <div class="action-card" routerLink="/super-admin/admin-management">
            <div class="card-icon" style="--c: var(--nut-pistachio); --e: #52671f">
              <i class="bi bi-people-fill"></i>
            </div>
            <div class="card-content">
              <h3>User Management</h3>
              <p>Manage admins &amp; customers, reset passwords, impersonate</p>
            </div>
            <i class="bi bi-chevron-right card-arrow"></i>
          </div>

          <!-- Audit Log Card -->
          <div class="action-card" routerLink="/super-admin/audit-log">
            <div class="card-icon" style="--c: var(--nut-almond); --e: #6a3a18">
              <i class="bi bi-journal-text"></i>
            </div>
            <div class="card-content">
              <h3>Audit Log</h3>
              <p>Track password resets and impersonation events</p>
            </div>
            <i class="bi bi-chevron-right card-arrow"></i>
          </div>

          <!-- Payment Gateways Card -->
          <div class="action-card" routerLink="/super-admin/payment-gateways">
            <div class="card-icon" style="--c: var(--nut-sky); --e: #1b5573">
              <i class="bi bi-credit-card-2-back-fill"></i>
            </div>
            <div class="card-content">
              <h3>Payment Gateways</h3>
              <p>Add and enable providers used at checkout</p>
            </div>
            <i class="bi bi-chevron-right card-arrow"></i>
          </div>

          <!-- Email Settings Card -->
          <div class="action-card" routerLink="/super-admin/email-settings">
            <div class="card-icon" style="--c: var(--nut-date); --e: #431a24">
              <i class="bi bi-envelope"></i>
            </div>
            <div class="card-content">
              <h3>Email Settings</h3>
              <p>Configure email providers and templates</p>
            </div>
            <i class="bi bi-chevron-right card-arrow"></i>
          </div>

          <!-- WhatsApp & SMS Card -->
          <div class="action-card" routerLink="/super-admin/messaging">
            <div class="card-icon" style="--c: #2f9e52; --e: #1c6433">
              <i class="bi bi-whatsapp"></i>
            </div>
            <div class="card-content">
              <h3>WhatsApp &amp; SMS</h3>
              <p>Order updates for customers and the owner</p>
            </div>
            <i class="bi bi-chevron-right card-arrow"></i>
          </div>

          <!-- Quick Links -->
          <div class="action-card" routerLink="/admin/dashboard">
            <div class="card-icon" style="--c: var(--adm-accent); --e: var(--adm-accent-edge)">
              <i class="bi bi-speedometer2"></i>
            </div>
            <div class="card-content">
              <h3>Admin Dashboard</h3>
              <p>Go to the main admin dashboard</p>
            </div>
            <i class="bi bi-chevron-right card-arrow"></i>
          </div>

          <div class="action-card" routerLink="/shop">
            <div class="card-icon" style="--c: var(--nut-raisin); --e: #955f00">
              <i class="bi bi-shop"></i>
            </div>
            <div class="card-content">
              <h3>View Shop</h3>
              <p>Preview the customer-facing shop</p>
            </div>
            <i class="bi bi-chevron-right card-arrow"></i>
          </div>
        </div>

        <!-- Current Theme Preview -->
        <div class="theme-preview-section">
          <h2>Current Theme</h2>
          <div class="color-preview">
            @if (themeService.theme(); as theme) {
              <div class="color-swatch" [style.background]="theme.primaryColor">
                <span>Primary</span>
              </div>
              <div class="color-swatch" [style.background]="theme.secondaryColor">
                <span>Secondary</span>
              </div>
              <div class="color-swatch" [style.background]="theme.accentColor">
                <span>Accent</span>
              </div>
              <div class="color-swatch" [style.background]="theme.sidebarBgColor">
                <span>Sidebar</span>
              </div>
            }
          </div>
        </div>
      </main>

      <!-- Change Password Modal -->
      @if (showChangePassword()) {
        <div class="modal-overlay" (click)="showChangePassword.set(false)">
          <div class="modal-content" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2>Change Password</h2>
              <button class="close-btn" (click)="showChangePassword.set(false)">
                <i class="bi bi-x-lg"></i>
              </button>
            </div>
            <div class="modal-body">
              <div class="form-group">
                <label>Current Password</label>
                <input type="password" [(ngModel)]="currentPassword" placeholder="Enter current password">
              </div>
              <div class="form-group">
                <label>New Password</label>
                <input type="password" [(ngModel)]="newPassword" placeholder="Enter new password (min 8 characters)">
              </div>
              <div class="form-group">
                <label>Confirm Password</label>
                <input type="password" [(ngModel)]="confirmPassword" placeholder="Confirm new password">
              </div>
              @if (passwordError()) {
                <div class="error-message">{{ passwordError() }}</div>
              }
              @if (passwordSuccess()) {
                <div class="success-message">{{ passwordSuccess() }}</div>
              }
            </div>
            <div class="modal-footer">
              <button class="btn-cancel" (click)="showChangePassword.set(false)">Cancel</button>
              <button class="btn-save" (click)="changePassword()" [disabled]="changingPassword()">
                @if (changingPassword()) {
                  <span class="spinner"></span> Changing...
                } @else {
                  Change Password
                }
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .dashboard-container {
      min-height: 100vh;
      background: radial-gradient(70% 420px at 50% 0, var(--adm-side), transparent), var(--adm-night);
    }

    .dashboard-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem 2rem;
      background: rgba(255, 255, 255, 0.02);
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }

    .logo {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      color: white;
      font-size: 1.25rem;
      font-weight: 700;
    }

    .logo i {
      color: var(--adm-accent-bright);
    }

    .header-right {
      display: flex;
      align-items: center;
      gap: 1.5rem;
    }

    .admin-info {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: var(--adm-accent-bright);
    }

    .admin-info i {
      font-size: 1.25rem;
    }

    .admin-name {
      font-weight: 600;
      color: white;
    }

    .brand-name {
      color: var(--adm-night-muted);
      font-size: 0.875rem;
    }

    .btn-logout {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.5rem 1rem;
      background: transparent;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 6px;
      color: var(--adm-night-muted);
      cursor: pointer;
      transition: all 0.2s;
    }

    .btn-logout:hover {
      background: rgba(255, 255, 255, 0.05);
      color: white;
    }

    .dashboard-main {
      padding: 3rem 2rem;
    }

    .welcome-section {
      margin-bottom: 2rem;
    }

    .welcome-section h1 {
      color: white;
      font-size: clamp(1.8rem, 1.3rem + 1.6vw, 2.6rem);
      font-weight: 800;
      letter-spacing: -0.035em;
      margin: 0 0 0.5rem;
    }

    .welcome-section p {
      color: var(--adm-night-muted);
      font-size: 1rem;
      margin: 0;
    }

    .cards-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 1.5rem;
      margin-bottom: 3rem;
    }

    .action-card {
      display: flex;
      align-items: center;
      gap: 1rem;
      position: relative;
      padding: 1.35rem;
      background: linear-gradient(170deg, color-mix(in oklab, var(--adm-night-2) 88%, #fff), var(--adm-night-2));
      border: 1px solid rgb(255 255 255 / 0.09);
      border-radius: 18px;
      box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.1), 0 5px 0 -1px #0f0409, 0 22px 30px -20px rgb(0 0 0 / 0.9);
      cursor: pointer;
    }

    .action-card:hover {
      border-color: rgb(255 255 255 / 0.24);
    }

    .card-icon {
      width: 56px;
      height: 56px;
      border-radius: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.5rem;
      color: white;
      flex-shrink: 0;
      background: linear-gradient(165deg, color-mix(in oklab, var(--c) 75%, #fff), var(--c) 60%);
      box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.45), 0 4px 0 var(--e), 0 14px 16px -8px rgb(0 0 0 / 0.7);
      transition: transform 0.4s var(--adm-ease);
    }

    .action-card:hover .card-icon {
      transform: translateY(-4px) rotate(-5deg);
    }

    .card-content {
      flex: 1;
    }

    .card-content h3 {
      color: white;
      font-size: 1rem;
      font-weight: 600;
      margin: 0 0 0.25rem;
    }

    .card-content p {
      color: var(--adm-night-muted);
      font-size: 0.875rem;
      margin: 0;
    }

    .card-arrow {
      color: var(--adm-night-muted);
      font-size: 1.25rem;
    }

    .theme-preview-section {
      background: rgba(255, 255, 255, 0.02);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px;
      padding: 1.5rem;
    }

    .theme-preview-section h2 {
      color: white;
      font-size: 1.125rem;
      font-weight: 600;
      margin: 0 0 1rem;
    }

    .color-preview {
      display: flex;
      gap: 1rem;
      flex-wrap: wrap;
    }

    .color-swatch {
      width: 80px;
      height: 80px;
      border-radius: 8px;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      padding-bottom: 0.5rem;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
    }

    .color-swatch span {
      color: white;
      font-size: 0.7rem;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
    }

    /* Modal Styles */
    .modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.7);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
    }

    .modal-content {
      width: 100%;
      max-width: 420px;
      background: var(--adm-night-2);
      border-radius: 12px;
      border: 1px solid rgba(255, 255, 255, 0.1);
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1.25rem 1.5rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }

    .modal-header h2 {
      color: white;
      font-size: 1.125rem;
      font-weight: 600;
      margin: 0;
    }

    .close-btn {
      background: none;
      border: none;
      color: var(--adm-night-muted);
      cursor: pointer;
      font-size: 1.25rem;
    }

    .modal-body {
      padding: 1.5rem;
    }

    .form-group {
      margin-bottom: 1rem;
    }

    .form-group label {
      display: block;
      color: var(--adm-night-muted);
      font-size: 0.875rem;
      margin-bottom: 0.5rem;
    }

    .form-group input {
      width: 100%;
      padding: 0.75rem 1rem;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 6px;
      color: white;
      font-size: 0.875rem;
    }

    .form-group input:focus {
      outline: none;
      border-color: var(--adm-accent);
    }

    .error-message {
      color: #ef4444;
      font-size: 0.875rem;
      margin-top: 0.5rem;
    }

    .success-message {
      color: #10b981;
      font-size: 0.875rem;
      margin-top: 0.5rem;
    }

    .modal-footer {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
      padding: 1.25rem 1.5rem;
      border-top: 1px solid rgba(255, 255, 255, 0.1);
    }

    .btn-cancel {
      padding: 0.625rem 1.25rem;
      background: transparent;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 6px;
      color: var(--adm-night-muted);
      cursor: pointer;
    }

    .btn-save {
      padding: 0.625rem 1.25rem;
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      border: none;
      border-radius: 6px;
      color: white;
      font-weight: 500;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .btn-save:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .spinner {
      width: 14px;
      height: 14px;
      border: 2px solid rgba(255, 255, 255, 0.3);
      border-radius: 50%;
      border-top-color: white;
      animation: spin 1s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }
  `]
})
export class SuperAdminDashboardComponent implements OnInit {
  private superAdminService = inject(SuperAdminService);
  private router = inject(Router);
  protected themeService = inject(ThemeService);

  showChangePassword = signal(false);
  changingPassword = signal(false);
  passwordError = signal<string | null>(null);
  passwordSuccess = signal<string | null>(null);

  currentPassword = '';
  newPassword = '';
  confirmPassword = '';

  ngOnInit(): void {
    // Verify authentication on init
    if (!this.superAdminService.isAuthenticated()) {
      this.router.navigate(['/super-admin/login']);
    }
  }

  logout(): void {
    this.superAdminService.logout();
    this.router.navigate(['/super-admin/login']);
  }

  changePassword(): void {
    this.passwordError.set(null);
    this.passwordSuccess.set(null);

    if (!this.currentPassword || !this.newPassword || !this.confirmPassword) {
      this.passwordError.set('All fields are required');
      return;
    }

    if (this.newPassword.length < 8) {
      this.passwordError.set('New password must be at least 8 characters');
      return;
    }

    if (this.newPassword !== this.confirmPassword) {
      this.passwordError.set('Passwords do not match');
      return;
    }

    this.changingPassword.set(true);

    this.superAdminService.changePassword(this.currentPassword, this.newPassword).subscribe({
      next: (response) => {
        this.changingPassword.set(false);
        if (response.success) {
          this.passwordSuccess.set('Password changed successfully!');
          this.currentPassword = '';
          this.newPassword = '';
          this.confirmPassword = '';
          setTimeout(() => {
            this.showChangePassword.set(false);
            this.passwordSuccess.set(null);
          }, 2000);
        } else {
          this.passwordError.set(response.message || 'Failed to change password');
        }
      },
      error: (error) => {
        this.changingPassword.set(false);
        this.passwordError.set(error.error?.message || 'Failed to change password');
      }
    });
  }
}
