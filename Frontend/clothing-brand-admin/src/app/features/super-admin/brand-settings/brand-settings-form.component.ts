import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { SuperAdminService } from '../../../core/services/super-admin.service';
import { ThemeService } from '../../../core/services/theme.service';
import { BrandSettings, BrandSettingsSave, DEFAULT_BRAND_THEME } from '../../../core/models/brand-settings.model';

@Component({
  selector: 'app-brand-settings-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="settings-container">
      <!-- Header -->
      <header class="settings-header">
        <div class="header-left">
          <button class="back-btn" routerLink="/super-admin/dashboard">
            <i class="bi bi-arrow-left"></i>
          </button>
          <h1>Brand Settings</h1>
        </div>
        <div class="header-right">
          <div class="admin-info">
            <i class="bi bi-person-circle"></i>
            <span class="admin-name">ZahidAnjum</span>
          </div>
          <button class="btn-reset" (click)="resetToDefaults()" [disabled]="saving()">
            <i class="bi bi-arrow-counterclockwise"></i>
            Reset to Defaults
          </button>
          <button class="btn-save" (click)="saveSettings()" [disabled]="saving()">
            @if (saving()) {
              <span class="spinner"></span>
              Saving...
            } @else {
              <i class="bi bi-check-lg"></i>
              Save Changes
            }
          </button>
        </div>
      </header>

      @if (successMessage()) {
        <div class="alert alert-success">
          <i class="bi bi-check-circle-fill me-2"></i>
          {{ successMessage() }}
        </div>
      }

      @if (errorMessage()) {
        <div class="alert alert-danger">
          <i class="bi bi-exclamation-circle-fill me-2"></i>
          {{ errorMessage() }}
        </div>
      }

      <div class="settings-content">
        <!-- Form Section -->
        <div class="form-section">
          <!-- Brand Identity -->
          <div class="form-card">
            <h2><i class="bi bi-building"></i> Brand Identity</h2>
            <div class="form-grid">
              <div class="form-group">
                <label>Brand Name *</label>
                <input type="text" [(ngModel)]="settings.brandName" placeholder="Your Brand Name">
              </div>
              <div class="form-group">
                <label>Brand Tagline</label>
                <input type="text" [(ngModel)]="settings.brandTagline" placeholder="Your tagline">
              </div>
              <div class="form-group full-width">
                <label>Logo</label>
                <div class="file-upload">
                  <input type="file" id="logo" accept=".jpg,.jpeg,.png,.svg,.webp" (change)="onLogoSelected($event)" hidden>
                  <label for="logo" class="upload-btn">
                    <i class="bi bi-cloud-upload"></i>
                    Choose Logo
                  </label>
                  @if (settings.logoUrl) {
                    <img [src]="settings.logoUrl" class="logo-preview" alt="Logo">
                  }
                </div>
              </div>
            </div>
          </div>

          <!-- Theme Colors -->
          <div class="form-card">
            <h2><i class="bi bi-palette"></i> Theme Colors</h2>
            <div class="form-grid">
              <div class="form-group color-group">
                <label>Primary Color</label>
                <div class="color-input">
                  <input type="color" [(ngModel)]="settings.primaryColor">
                  <input type="text" [(ngModel)]="settings.primaryColor" placeholder="#53d22d">
                </div>
              </div>
              <div class="form-group color-group">
                <label>Primary Dark</label>
                <div class="color-input">
                  <input type="color" [(ngModel)]="settings.primaryDark">
                  <input type="text" [(ngModel)]="settings.primaryDark" placeholder="#3fa822">
                </div>
              </div>
              <div class="form-group color-group">
                <label>Primary Light</label>
                <div class="color-input">
                  <input type="color" [(ngModel)]="settings.primaryLight">
                  <input type="text" [(ngModel)]="settings.primaryLight" placeholder="#7de55e">
                </div>
              </div>
              <div class="form-group color-group">
                <label>Secondary Color</label>
                <div class="color-input">
                  <input type="color" [(ngModel)]="settings.secondaryColor">
                  <input type="text" [(ngModel)]="settings.secondaryColor" placeholder="#152012">
                </div>
              </div>
              <div class="form-group color-group">
                <label>Accent Color</label>
                <div class="color-input">
                  <input type="color" [(ngModel)]="settings.accentColor">
                  <input type="text" [(ngModel)]="settings.accentColor" placeholder="#ff9800">
                </div>
              </div>
            </div>
          </div>

          <!-- Button Colors -->
          <div class="form-card">
            <h2><i class="bi bi-ui-checks"></i> Button Colors</h2>
            <div class="form-grid">
              <div class="form-group color-group">
                <label>Primary Button BG</label>
                <div class="color-input">
                  <input type="color" [(ngModel)]="settings.buttonPrimaryBg">
                  <input type="text" [(ngModel)]="settings.buttonPrimaryBg">
                </div>
              </div>
              <div class="form-group color-group">
                <label>Primary Button Text</label>
                <div class="color-input">
                  <input type="color" [(ngModel)]="settings.buttonPrimaryText">
                  <input type="text" [(ngModel)]="settings.buttonPrimaryText">
                </div>
              </div>
              <div class="form-group color-group">
                <label>Secondary Button BG</label>
                <div class="color-input">
                  <input type="color" [(ngModel)]="settings.buttonSecondaryBg">
                  <input type="text" [(ngModel)]="settings.buttonSecondaryBg">
                </div>
              </div>
              <div class="form-group color-group">
                <label>Secondary Button Text</label>
                <div class="color-input">
                  <input type="color" [(ngModel)]="settings.buttonSecondaryText">
                  <input type="text" [(ngModel)]="settings.buttonSecondaryText">
                </div>
              </div>
            </div>
          </div>

          <!-- Layout Colors -->
          <div class="form-card">
            <h2><i class="bi bi-layout-sidebar"></i> Layout Colors</h2>
            <div class="form-grid">
              <div class="form-group color-group">
                <label>Sidebar Background</label>
                <div class="color-input">
                  <input type="color" [(ngModel)]="settings.sidebarBgColor">
                  <input type="text" [(ngModel)]="settings.sidebarBgColor">
                </div>
              </div>
              <div class="form-group color-group">
                <label>Sidebar Text</label>
                <div class="color-input">
                  <input type="color" [(ngModel)]="settings.sidebarTextColor">
                  <input type="text" [(ngModel)]="settings.sidebarTextColor">
                </div>
              </div>
              <div class="form-group color-group">
                <label>Sidebar Hover</label>
                <div class="color-input">
                  <input type="color" [(ngModel)]="settings.sidebarHoverColor">
                  <input type="text" [(ngModel)]="settings.sidebarHoverColor">
                </div>
              </div>
              <div class="form-group color-group">
                <label>Header Background</label>
                <div class="color-input">
                  <input type="color" [(ngModel)]="settings.headerBgColor">
                  <input type="text" [(ngModel)]="settings.headerBgColor">
                </div>
              </div>
              <div class="form-group color-group">
                <label>Body Background</label>
                <div class="color-input">
                  <input type="color" [(ngModel)]="settings.bodyBgColor">
                  <input type="text" [(ngModel)]="settings.bodyBgColor">
                </div>
              </div>
            </div>
          </div>

          <!-- Status Colors -->
          <div class="form-card">
            <h2><i class="bi bi-circle-half"></i> Status Colors</h2>
            <div class="form-grid">
              <div class="form-group color-group">
                <label>Success</label>
                <div class="color-input">
                  <input type="color" [(ngModel)]="settings.successColor">
                  <input type="text" [(ngModel)]="settings.successColor">
                </div>
              </div>
              <div class="form-group color-group">
                <label>Danger</label>
                <div class="color-input">
                  <input type="color" [(ngModel)]="settings.dangerColor">
                  <input type="text" [(ngModel)]="settings.dangerColor">
                </div>
              </div>
              <div class="form-group color-group">
                <label>Warning</label>
                <div class="color-input">
                  <input type="color" [(ngModel)]="settings.warningColor">
                  <input type="text" [(ngModel)]="settings.warningColor">
                </div>
              </div>
              <div class="form-group color-group">
                <label>Info</label>
                <div class="color-input">
                  <input type="color" [(ngModel)]="settings.infoColor">
                  <input type="text" [(ngModel)]="settings.infoColor">
                </div>
              </div>
            </div>
          </div>

          <!-- Footer & Contact -->
          <div class="form-card">
            <h2><i class="bi bi-card-text"></i> Footer & Contact</h2>
            <div class="form-grid">
              <div class="form-group">
                <label>Copyright Text</label>
                <input type="text" [(ngModel)]="settings.copyrightText" placeholder="2024 Your Brand. All rights reserved.">
              </div>
              <div class="form-group">
                <label>Support Email</label>
                <input type="email" [(ngModel)]="settings.supportEmail" placeholder="support@yourbrand.com">
              </div>
              <div class="form-group full-width">
                <label>Footer Text</label>
                <textarea [(ngModel)]="settings.footerText" rows="2" placeholder="Additional footer text..."></textarea>
              </div>
            </div>
          </div>

          <div class="form-card">
            <h2><i class="bi bi-chat-dots"></i> Customer Features</h2>
            <div class="form-grid">
              <div class="form-group full-width">
                <label style="display:flex; align-items:center; gap:0.5rem; cursor:pointer; font-weight:600;">
                  <input type="checkbox" [(ngModel)]="settings.enableLiveChat" style="width:18px; height:18px;">
                  <span>Enable live support chat widget on the storefront</span>
                </label>
                <small style="display:block; margin-top:0.35rem; color:#64748b;">When on, customers see a floating chat icon and can message support in real time. When off, the chat icon is hidden.</small>
              </div>

              <div class="form-group full-width">
                <label style="display:flex; align-items:center; gap:0.5rem; cursor:pointer; font-weight:600;">
                  <input type="checkbox" [(ngModel)]="settings.enableReturns" style="width:18px; height:18px;">
                  <span>Allow customers to request product returns</span>
                </label>
                <small style="display:block; margin-top:0.35rem; color:#64748b;">When on, customers can request a return on delivered orders from their order page. When off, the return option is hidden everywhere.</small>
              </div>
              @if (settings.enableReturns) {
                <div class="form-group">
                  <label>Return window (days after delivery)</label>
                  <input type="number" min="1" max="365" [(ngModel)]="settings.returnWindowDays" placeholder="7">
                  <small style="display:block; margin-top:0.35rem; color:#64748b;">Customers can request a return up to this many days after the order is delivered.</small>
                </div>
              }
            </div>
          </div>

          <div class="form-card" [style.border-color]="settings.maintenanceMode ? '#f59e0b' : ''">
            <h2><i class="bi bi-cone-striped"></i> Maintenance Mode</h2>
            <div class="form-grid">
              <div class="form-group full-width">
                <label style="display:flex; align-items:center; gap:0.5rem; cursor:pointer; font-weight:600;">
                  <input type="checkbox" [(ngModel)]="settings.maintenanceMode" style="width:18px; height:18px;">
                  <span>Put the storefront into maintenance mode</span>
                </label>
                <small style="display:block; margin-top:0.35rem; color:#64748b;">When on, customers see a maintenance page. You and other admins can still sign in and manage the store.</small>
              </div>
              <div class="form-group full-width">
                <label>Maintenance Message (optional)</label>
                <textarea [(ngModel)]="settings.maintenanceMessage" rows="2" placeholder="We're making improvements and will be back shortly. Thanks for your patience!"></textarea>
              </div>
            </div>
          </div>
        </div>

        <!-- Preview Section -->
        <div class="preview-section">
          <div class="preview-header">
            <h2><i class="bi bi-eye"></i> Live Preview</h2>
          </div>

          <div class="preview-card admin-preview">
            <h3>Admin Panel Preview</h3>
            <div class="preview-admin" [style.background]="settings.bodyBgColor">
              <!-- Mini Sidebar -->
              <div class="mini-sidebar" [style.background]="settings.sidebarBgColor">
                <div class="sidebar-logo" [style.color]="settings.primaryColor">
                  {{ settings.brandName?.charAt(0) || 'A' }}
                </div>
                <div class="sidebar-item active" [style.background]="settings.sidebarHoverColor">
                  <i class="bi bi-speedometer2" [style.color]="settings.primaryColor"></i>
                </div>
                <div class="sidebar-item" [style.color]="settings.sidebarTextColor">
                  <i class="bi bi-box-seam"></i>
                </div>
                <div class="sidebar-item" [style.color]="settings.sidebarTextColor">
                  <i class="bi bi-cart3"></i>
                </div>
              </div>
              <!-- Mini Content -->
              <div class="mini-content">
                <div class="mini-header" [style.background]="settings.headerBgColor">
                  <span class="brand-text">{{ settings.brandName }}</span>
                </div>
                <div class="mini-body">
                  <div class="mini-card">
                    <div class="card-stat" [style.color]="settings.primaryColor">1,234</div>
                    <div class="card-label">Orders</div>
                  </div>
                  <div class="mini-buttons">
                    <button class="mini-btn primary" [style.background]="settings.buttonPrimaryBg" [style.color]="settings.buttonPrimaryText">
                      Primary
                    </button>
                    <button class="mini-btn secondary" [style.background]="settings.buttonSecondaryBg" [style.color]="settings.buttonSecondaryText">
                      Secondary
                    </button>
                  </div>
                  <div class="mini-badges">
                    <span class="badge" [style.background]="settings.successColor">Success</span>
                    <span class="badge" [style.background]="settings.dangerColor">Danger</span>
                    <span class="badge" [style.background]="settings.warningColor" style="color: #000;">Warning</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="preview-card colors-preview">
            <h3>Color Palette</h3>
            <div class="color-swatches">
              <div class="swatch" [style.background]="settings.primaryColor" title="Primary"></div>
              <div class="swatch" [style.background]="settings.primaryDark" title="Primary Dark"></div>
              <div class="swatch" [style.background]="settings.primaryLight" title="Primary Light"></div>
              <div class="swatch" [style.background]="settings.secondaryColor" title="Secondary"></div>
              <div class="swatch" [style.background]="settings.accentColor" title="Accent"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .settings-container {
      min-height: 100vh;
      background: var(--adm-night);
    }

    .settings-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem 2rem;
      background: rgba(255, 255, 255, 0.02);
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      position: sticky;
      top: 0;
      z-index: 100;
    }

    .header-left {
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .back-btn {
      width: 40px;
      height: 40px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 8px;
      color: var(--adm-night-muted);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .back-btn:hover {
      background: rgba(255, 255, 255, 0.1);
      color: white;
    }

    .settings-header h1 {
      color: white;
      font-size: 1.25rem;
      font-weight: 600;
      margin: 0;
    }

    .header-right {
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .admin-info {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: var(--adm-accent-bright);
      margin-right: 0.5rem;
    }

    .admin-info i {
      font-size: 1.25rem;
    }

    .admin-name {
      font-weight: 600;
      color: white;
    }

    .btn-reset, .btn-save {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.625rem 1.25rem;
      border-radius: 8px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s;
    }

    .btn-reset {
      background: transparent;
      border: 1px solid rgba(255, 255, 255, 0.1);
      color: var(--adm-night-muted);
    }

    .btn-reset:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.05);
      color: white;
    }

    .btn-save {
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      border: none;
      color: white;
    }

    .btn-save:hover:not(:disabled) {
      opacity: 0.9;
    }

    .btn-reset:disabled, .btn-save:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .alert {
      margin: 1rem 2rem 0;
      padding: 0.75rem 1rem;
      border-radius: 8px;
      display: flex;
      align-items: center;
    }

    .alert-success {
      background: rgba(16, 185, 129, 0.1);
      border: 1px solid rgba(16, 185, 129, 0.3);
      color: #10b981;
    }

    .alert-danger {
      background: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.3);
      color: #ef4444;
    }

    .settings-content {
      display: grid;
      grid-template-columns: 1fr 400px;
      gap: 2rem;
      padding: 2rem;
    }

    @media (max-width: 1200px) {
      .settings-content {
        grid-template-columns: 1fr;
      }

      .preview-section {
        order: -1;
      }
    }

    .form-section {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }

    .form-card {
      background: rgba(255, 255, 255, 0.02);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px;
      padding: 1.5rem;
    }

    .form-card h2 {
      color: white;
      font-size: 1rem;
      font-weight: 600;
      margin: 0 0 1.25rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .form-card h2 i {
      color: var(--adm-accent-bright);
    }

    .form-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 1rem;
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .form-group.full-width {
      grid-column: 1 / -1;
    }

    /* A full-width item keeps empty columns open, which would leave the fields narrow. */
    .form-grid:has(> .full-width) {
      grid-template-columns: repeat(auto-fit, minmax(max(200px, 34%), 1fr));
    }

    .form-group label {
      color: var(--adm-night-muted);
      font-size: 0.8rem;
      font-weight: 500;
    }

    .form-group input[type="text"],
    .form-group input[type="email"],
    .form-group textarea {
      padding: 0.625rem 0.875rem;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 6px;
      color: white;
      font-size: 0.875rem;
    }

    .form-group input:focus,
    .form-group textarea:focus {
      outline: none;
      border-color: var(--adm-accent);
    }

    .color-group .color-input {
      display: flex;
      gap: 0.5rem;
    }

    .color-input input[type="color"] {
      width: 40px;
      height: 36px;
      border: none;
      border-radius: 6px;
      cursor: pointer;
      padding: 0;
    }

    .color-input input[type="text"] {
      flex: 1;
    }

    .file-upload {
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .upload-btn {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.625rem 1rem;
      background: rgba(255, 255, 255, 0.05);
      border: 1px dashed rgba(255, 255, 255, 0.2);
      border-radius: 6px;
      color: var(--adm-night-muted);
      cursor: pointer;
    }

    .upload-btn:hover {
      background: rgba(255, 255, 255, 0.1);
      color: white;
    }

    .logo-preview {
      height: 40px;
      max-width: 120px;
      object-fit: contain;
    }

    /* Preview Section */
    .preview-section {
      position: sticky;
      top: 80px;
      align-self: start;
    }

    .preview-header {
      margin-bottom: 1rem;
    }

    .preview-header h2 {
      color: white;
      font-size: 1rem;
      font-weight: 600;
      margin: 0;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .preview-header h2 i {
      color: var(--adm-accent-bright);
    }

    .preview-card {
      background: rgba(255, 255, 255, 0.02);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px;
      padding: 1rem;
      margin-bottom: 1rem;
    }

    .preview-card h3 {
      color: var(--adm-night-muted);
      font-size: 0.75rem;
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin: 0 0 1rem;
    }

    /* Admin Preview */
    .preview-admin {
      border-radius: 8px;
      overflow: hidden;
      display: flex;
      height: 200px;
    }

    .mini-sidebar {
      width: 50px;
      padding: 0.5rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .sidebar-logo {
      width: 34px;
      height: 34px;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 0.875rem;
    }

    .sidebar-item {
      width: 34px;
      height: 34px;
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.875rem;
    }

    .mini-content {
      flex: 1;
      display: flex;
      flex-direction: column;
    }

    .mini-header {
      padding: 0.5rem 0.75rem;
      border-bottom: 1px solid rgba(0, 0, 0, 0.1);
    }

    .brand-text {
      font-size: 0.75rem;
      font-weight: 600;
      color: #333;
    }

    .mini-body {
      flex: 1;
      padding: 0.75rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .mini-card {
      background: white;
      padding: 0.5rem 0.75rem;
      border-radius: 6px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
    }

    .card-stat {
      font-size: 1rem;
      font-weight: 700;
    }

    .card-label {
      font-size: 0.625rem;
      color: #666;
    }

    .mini-buttons {
      display: flex;
      gap: 0.5rem;
    }

    .mini-btn {
      padding: 0.25rem 0.5rem;
      border: none;
      border-radius: 4px;
      font-size: 0.625rem;
      font-weight: 500;
      cursor: default;
    }

    .mini-badges {
      display: flex;
      gap: 0.375rem;
    }

    .badge {
      padding: 0.125rem 0.375rem;
      border-radius: 4px;
      font-size: 0.5rem;
      color: white;
    }

    /* Color Swatches */
    .color-swatches {
      display: flex;
      gap: 0.5rem;
    }

    .swatch {
      width: 48px;
      height: 48px;
      border-radius: 8px;
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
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
export class BrandSettingsFormComponent implements OnInit {
  private superAdminService = inject(SuperAdminService);
  private themeService = inject(ThemeService);
  private router = inject(Router);

  saving = signal(false);
  loading = signal(true);
  successMessage = signal<string | null>(null);
  errorMessage = signal<string | null>(null);

  settings: BrandSettingsSave = { ...DEFAULT_BRAND_THEME };

  ngOnInit(): void {
    this.loadSettings();
  }

  loadSettings(): void {
    this.loading.set(true);
    this.superAdminService.getBrandSettings().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          const d = response.data;
          this.settings = {
            brandName: d.brandName,
            brandTagline: d.brandTagline,
            logoUrl: d.logoUrl,
            faviconUrl: d.faviconUrl,
            primaryColor: d.primaryColor,
            primaryDark: d.primaryDark,
            primaryLight: d.primaryLight,
            secondaryColor: d.secondaryColor,
            accentColor: d.accentColor,
            buttonPrimaryBg: d.buttonPrimaryBg,
            buttonPrimaryText: d.buttonPrimaryText,
            buttonSecondaryBg: d.buttonSecondaryBg,
            buttonSecondaryText: d.buttonSecondaryText,
            successColor: d.successColor,
            dangerColor: d.dangerColor,
            warningColor: d.warningColor,
            infoColor: d.infoColor,
            sidebarBgColor: d.sidebarBgColor,
            sidebarTextColor: d.sidebarTextColor,
            sidebarHoverColor: d.sidebarHoverColor,
            headerBgColor: d.headerBgColor,
            bodyBgColor: d.bodyBgColor,
            fontFamily: d.fontFamily,
            footerText: d.footerText,
            copyrightText: d.copyrightText,
            supportEmail: d.supportEmail,
            supportPhone: d.supportPhone,
            showSocialLogin: d.showSocialLogin,
            showPoweredBy: d.showPoweredBy,
            enableDeliveryModule: d.enableDeliveryModule,
            enableLiveChat: d.enableLiveChat ?? false,
            enableReturns: d.enableReturns ?? false,
            returnWindowDays: d.returnWindowDays ?? 7,
            maintenanceMode: d.maintenanceMode ?? false,
            maintenanceMessage: d.maintenanceMessage ?? '',
            // Admin-managed fields: not edited from this form, but carry their
            // current values through every save so they don't get clobbered.
            storeAddress: d.storeAddress,
            aboutContent: d.aboutContent,
            contactContent: d.contactContent,
            returnPolicyContent: d.returnPolicyContent,
            merchantState: d.merchantState,
            gstin: d.gstin,
            businessRegistrationNumber: d.businessRegistrationNumber,
            whatsappNumber: d.whatsappNumber,
            facebookUrl: d.facebookUrl,
            instagramUrl: d.instagramUrl,
            youtubeUrl: d.youtubeUrl,
            twitterUrl: d.twitterUrl,
            linkedinUrl: d.linkedinUrl,
            pinterestUrl: d.pinterestUrl,
            chatRetentionHours: d.chatRetentionHours,
            idleTimeoutMinutes: d.idleTimeoutMinutes
          };
        }
        this.loading.set(false);
      },
      error: (error) => {
        this.loading.set(false);
        if (error.status === 401) {
          this.router.navigate(['/super-admin/login']);
        } else {
          this.errorMessage.set('Failed to load settings');
        }
      }
    });
  }

  saveSettings(): void {
    if (!this.settings.brandName) {
      this.errorMessage.set('Brand name is required');
      return;
    }

    this.saving.set(true);
    this.successMessage.set(null);
    this.errorMessage.set(null);

    this.superAdminService.updateBrandSettings(this.settings).subscribe({
      next: (response) => {
        this.saving.set(false);
        if (response.success) {
          this.successMessage.set('Settings saved successfully!');
          // Refresh the theme
          this.themeService.refreshTheme();
          setTimeout(() => this.successMessage.set(null), 3000);
        } else {
          this.errorMessage.set(response.message || 'Failed to save settings');
        }
      },
      error: (error) => {
        this.saving.set(false);
        if (error.status === 401) {
          this.router.navigate(['/super-admin/login']);
        } else {
          this.errorMessage.set(error.error?.message || 'Failed to save settings');
        }
      }
    });
  }

  resetToDefaults(): void {
    // Reset ONLY the theme/colour fields to their defaults; preserve all
    // admin-managed content (return policy, idle timeout, social URLs, etc.)
    // so a theme reset doesn't accidentally wipe business configuration.
    this.settings = {
      ...this.settings,
      ...DEFAULT_BRAND_THEME
    };
  }

  onLogoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      this.superAdminService.uploadLogo(file).subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.settings.logoUrl = response.data.url;
          }
        },
        error: (error) => {
          this.errorMessage.set(error.error?.message || 'Failed to upload logo');
        }
      });
    }
  }
}
