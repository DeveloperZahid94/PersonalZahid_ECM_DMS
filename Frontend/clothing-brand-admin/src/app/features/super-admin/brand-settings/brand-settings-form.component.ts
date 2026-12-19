import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { SuperAdminService } from '../../../core/services/super-admin.service';
import { ThemeService } from '../../../core/services/theme.service';
import { BrandSettings, BrandSettingsSave, DEFAULT_BRAND_THEME } from '../../../core/models/brand-settings.model';
import { ADMIN_THEMES, AdminTheme, DEFAULT_ADMIN_THEME, accentColors, hasOwnAccent, themeOf } from '../../../core/models/admin-themes';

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

          <!-- Theme: a ready-made look, like DineCore's -->
          <div class="form-card">
            <h2><i class="bi bi-palette2"></i> Theme</h2>
            <p class="card-hint">Pick a look for the admin panel and the shop. It sets the sidebar, buttons and background together. Save to apply it.</p>
            <div class="theme-grid" role="radiogroup" aria-label="Theme">
              @for (t of themes; track t.id) {
                <button type="button" role="radio" class="theme-card" [class.on]="currentTheme()?.id === t.id" [attr.aria-checked]="currentTheme()?.id === t.id" (click)="pickTheme(t)">
                  <span class="mock" aria-hidden="true" [style.background]="t.colors.bodyBgColor">
                    <span class="m-side" [style.background]="t.colors.sidebarBgColor">
                      <i [style.background]="t.colors.primaryColor"></i><i [style.background]="t.colors.sidebarTextColor"></i><i [style.background]="t.colors.sidebarTextColor"></i>
                    </span>
                    <span class="m-main">
                      <span class="m-card"><b [style.background]="t.colors.primaryColor"></b><b [style.background]="t.colors.accentColor"></b></span>
                      <span class="m-btn" [style.background]="t.colors.primaryColor"></span>
                    </span>
                  </span>
                  <span class="t-name">{{ t.name }} @if (t.id === defaultTheme) { <small>default</small> }</span>
                  <span class="t-mood">{{ t.mood }}</span>
                  @if (currentTheme()?.id === t.id) { <span class="tick" aria-hidden="true"><i class="bi bi-check-lg"></i></span> }
                </button>
              }
            </div>
            @if (!currentTheme()) {
              <p class="custom-note"><i class="bi bi-sliders"></i> You are using your own colours (under Fine-tune every colour). Pick a theme to replace them.</p>
            }
            <div class="own">
              <label class="own-check"><input type="checkbox" [checked]="ownAccent" (change)="setOwnAccent($any($event.target).checked)" [disabled]="!currentTheme()">
                <span>Use your own main colour</span></label>
              @if (ownAccent) {
                <div class="color-input own-color">
                  <input type="color" [value]="settings.primaryColor" (input)="setAccent($any($event.target).value)" aria-label="Main colour">
                  <input type="text" [value]="settings.primaryColor" maxlength="7" (change)="setAccent($any($event.target).value)" aria-label="Main colour code">
                </div>
                <small>Replaces the theme's main colour (buttons, links, highlights). The rest of the theme stays. Text on it is adjusted to stay readable.</small>
              } @else {
                <small>Off: the theme's own main colour is used.</small>
              }
            </div>
          </div>

          <details class="fine">
            <summary><i class="bi bi-sliders"></i> Fine-tune every colour <small>for designers: each colour on its own</small></summary>
            <div class="fine-body">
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

            </div>
          </details>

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

    /* The header stays on top while scrolling: it needs a solid background so the page does not show through. */
    .settings-header { background: var(--adm-night); box-shadow: 0 8px 24px -16px rgba(0, 0, 0, 0.6); }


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

    /* Theme picker */
    .card-hint { margin: -0.5rem 0 1rem; color: var(--adm-night-muted); font-size: 0.88rem; }
    .theme-grid { display: grid; gap: 0.75rem; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); }
    .theme-card { position: relative; display: flex; flex-direction: column; gap: 0.3rem; padding: 0.6rem 0.6rem 0.8rem; text-align: left;
      border-radius: 12px; border: 1px solid rgba(255, 255, 255, 0.12); background: rgba(255, 255, 255, 0.03); color: white; cursor: pointer;
      transition: border-color 0.15s, transform 0.15s, box-shadow 0.15s; }
    .theme-card:hover { transform: translateY(-2px); border-color: rgba(255, 255, 255, 0.3); }
    .theme-card:focus-visible { outline: 2px solid var(--adm-accent-bright); outline-offset: 3px; }
    .theme-card.on { border-color: var(--adm-accent-bright); box-shadow: 0 0 0 1px var(--adm-accent-bright), 0 10px 24px -12px var(--adm-accent-bright); }
    .mock { display: grid; grid-template-columns: 26% 1fr; height: 74px; border-radius: 8px; overflow: hidden; margin-bottom: 0.3rem;
      box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.08); }
    .m-side { display: flex; flex-direction: column; gap: 5px; padding: 8px 6px; }
    .m-side i { display: block; height: 5px; border-radius: 3px; opacity: 0.75; }
    .m-side i:first-child { height: 8px; width: 8px; border-radius: 50%; opacity: 1; margin-bottom: 3px; }
    .m-main { display: flex; flex-direction: column; justify-content: space-between; padding: 8px; }
    .m-card { display: flex; gap: 4px; padding: 6px; border-radius: 5px; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12); }
    .m-card b { display: block; height: 6px; border-radius: 3px; flex: 1; }
    .m-card b:last-child { flex: 0.5; }
    .m-btn { align-self: flex-end; width: 46%; height: 12px; border-radius: 4px; }
    .t-name { font-weight: 700; font-size: 0.95rem; display: flex; align-items: center; gap: 0.4rem; }
    .t-name small { font-size: 0.62rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--adm-night-muted); }
    .t-mood { font-size: 0.76rem; line-height: 1.35; color: var(--adm-night-muted); }
    .tick { position: absolute; top: 0.9rem; right: 0.9rem; display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%;
      background: var(--adm-accent-bright); color: #1a0911; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3); }
    .custom-note { margin: 0.9rem 0 0; color: #fcd34d; font-size: 0.86rem; display: flex; gap: 0.4rem; align-items: center; }
    .own { display: flex; flex-direction: column; gap: 0.5rem; margin-top: 1.1rem; padding-top: 1rem; border-top: 1px solid rgba(255, 255, 255, 0.08); }
    .own small { color: var(--adm-night-muted); font-size: 0.8rem; }
    .own-check { display: flex; align-items: center; gap: 0.5rem; color: white; font-weight: 600; cursor: pointer; }
    .own-check input { width: 18px; height: 18px; accent-color: var(--adm-accent-bright); }
    .own-check:has(input:disabled) { opacity: 0.5; cursor: default; }
    .own-color { max-width: 260px; }

    /* Every colour on its own, folded away */
    .fine { border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 12px; background: rgba(255, 255, 255, 0.015); }
    .fine > summary { list-style: none; cursor: pointer; padding: 1rem 1.5rem; color: white; font-weight: 600; display: flex; align-items: center; gap: 0.5rem; }
    .fine > summary::-webkit-details-marker { display: none; }
    .fine > summary::after { content: '\\F282'; font-family: bootstrap-icons; margin-left: auto; transition: transform 0.2s; color: var(--adm-night-muted); }
    .fine[open] > summary::after { transform: rotate(180deg); }
    .fine > summary i { color: var(--adm-accent-bright); }
    .fine > summary small { color: var(--adm-night-muted); font-weight: 500; font-size: 0.8rem; }
    .fine-body { display: flex; flex-direction: column; gap: 1.5rem; padding: 0 1rem 1rem; }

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

    /* Stacked (tablets, phones): the preview sits above the form instead of following it down. Kept last so it wins. */
    @media (max-width: 1200px) {
      .preview-section { position: static; }
    }
    @media (max-width: 700px) {
      .settings-header { flex-wrap: wrap; gap: 0.75rem; padding: 0.75rem 1rem; }
      .header-right { width: 100%; gap: 0.5rem; }
      .admin-info { display: none; }
      .btn-reset, .btn-save { flex: 1; justify-content: center; padding-inline: 0.5rem; }
      .settings-content { padding: 1rem; gap: 1rem; }
      .form-card { padding: 1rem; }
      .colors-preview { display: none; }
      .theme-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.6rem; }
      .mock { height: 58px; }
      .t-mood { font-size: 0.72rem; }
      .tick { top: 0.75rem; right: 0.75rem; }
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

  readonly themes = ADMIN_THEMES;
  readonly defaultTheme = DEFAULT_ADMIN_THEME;
  /** The main colour is the owner's own, over the theme's. */
  ownAccent = false;

  /** The theme the colours match, or null when they were set one by one. */
  currentTheme(): AdminTheme | null {
    return themeOf(this.settings);
  }

  /** A new theme brings its own colours: a main colour picked for the old one would clash. */
  pickTheme(t: AdminTheme): void {
    this.settings = { ...this.settings, ...t.colors };
    this.ownAccent = false;
  }

  setOwnAccent(on: boolean): void {
    this.ownAccent = on;
    const t = this.currentTheme();
    if (!on && t) {
      const { primaryColor, primaryDark, primaryLight, buttonPrimaryBg } = t.colors;
      this.settings = { ...this.settings, primaryColor, primaryDark, primaryLight, buttonPrimaryBg };
    }
  }

  setAccent(hex: string): void {
    const c = accentColors(hex.trim());
    if (c) this.settings = { ...this.settings, ...c };
  }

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
          this.ownAccent = hasOwnAccent(this.settings, this.currentTheme());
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
    this.ownAccent = false;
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
