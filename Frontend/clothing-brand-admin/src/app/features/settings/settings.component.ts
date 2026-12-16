import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SettingsService } from '../../core/services/settings.service';
import { UploadService } from '../../core/services/upload.service';
import { ThemeService } from '../../core/services/theme.service';
import { AdminSettingsSave } from '../../core/models/brand-settings.model';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="settings-page">
      <!-- Header -->
      <header class="page-header">
        <div class="header-title">
          <h1><i class="bi bi-gear"></i> Store Settings</h1>
          <p class="subtitle">Manage your store information, contact details, and content</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-primary" (click)="saveSettings()" [disabled]="saving()">
            @if (saving()) {
              <span class="spinner-sm me-2"></span>
              Saving...
            } @else {
              <i class="bi bi-check-lg me-2"></i>
              Save Changes
            }
          </button>
        </div>
      </header>

      <!-- Alerts -->
      @if (successMessage()) {
        <div class="alert alert-success">
          <i class="bi bi-check-circle-fill"></i>
          {{ successMessage() }}
        </div>
      }
      @if (errorMessage()) {
        <div class="alert alert-danger">
          <i class="bi bi-exclamation-circle-fill"></i>
          {{ errorMessage() }}
        </div>
      }

      @if (loading()) {
        <div class="loading-state">
          <div class="spinner"></div>
          <p>Loading settings...</p>
        </div>
      } @else {
        <!-- Tab strip -->
        <nav class="tab-strip" role="tablist" aria-label="Settings sections">
          @for (tab of tabs; track tab.key) {
            <button
              type="button"
              role="tab"
              class="tab-btn"
              [class.active]="activeTab() === tab.key"
              [attr.aria-selected]="activeTab() === tab.key"
              (click)="activeTab.set(tab.key)">
              <i class="bi bi-{{ tab.icon }}"></i>
              <span>{{ tab.label }}</span>
            </button>
          }
        </nav>

        <!-- Tab content -->
        <div class="tab-panel" role="tabpanel">
        @switch (activeTab()) {

        @case ('general') {
          <div class="settings-card">
            <div class="card-header">
              <h2><i class="bi bi-building"></i> Brand Identity</h2>
            </div>
            <div class="card-body">
              <div class="form-group">
                <label>Brand Name *</label>
                <input type="text" [(ngModel)]="settings.brandName" placeholder="Your Brand Name">
              </div>
              <div class="form-group">
                <label>Brand Tagline</label>
                <input type="text" [(ngModel)]="settings.brandTagline" placeholder="Your tagline or slogan">
              </div>
              <div class="form-group">
                <label>Brand Logo</label>
                <div class="image-upload">
                  @if (settings.logoUrl) {
                    <div class="preview-container">
                      <img [src]="settings.logoUrl" class="image-preview" alt="Logo">
                      <button class="remove-image" (click)="removeLogo()" title="Remove logo">
                        <i class="bi bi-x"></i>
                      </button>
                    </div>
                  }
                  <input type="file" id="logoFile" accept=".jpg,.jpeg,.png,.svg,.webp" (change)="onLogoSelected($event)" hidden>
                  <label for="logoFile" class="upload-btn">
                    <i class="bi bi-cloud-upload"></i>
                    {{ settings.logoUrl ? 'Change Logo' : 'Upload Logo' }}
                  </label>
                  @if (uploading()) {
                    <span class="upload-status">Uploading...</span>
                  }
                  <span class="help-text">Supported: JPG, PNG, SVG, WebP. Max 5MB</span>
                </div>
              </div>
            </div>
          </div>

          <div class="settings-card">
            <div class="card-header">
              <h2><i class="bi bi-card-text"></i> Footer Settings</h2>
            </div>
            <div class="card-body">
              <div class="form-group">
                <label>Footer Text</label>
                <textarea [(ngModel)]="settings.footerText" rows="2" placeholder="Additional footer text or message"></textarea>
              </div>
              <div class="form-group">
                <label>Copyright Text</label>
                <input type="text" [(ngModel)]="settings.copyrightText" placeholder="2024 Your Brand. All rights reserved.">
                <span class="help-text">Example: © 2024 {{ settings.brandName || 'Your Brand' }}. All rights reserved.</span>
              </div>
            </div>
          </div>
        }

        @case ('contact') {
          <div class="settings-card">
            <div class="card-header">
              <h2><i class="bi bi-telephone"></i> Contact Information</h2>
            </div>
            <div class="card-body">
              <div class="form-row">
                <div class="form-group">
                  <label>Official Email Address</label>
                  <input type="email" [(ngModel)]="settings.supportEmail" placeholder="support@yourstore.com">
                  <span class="help-text">Shown on invoices, About / Contact pages and used as the support email.</span>
                </div>
                <div class="form-group">
                  <label>Emergency Support Contact Number</label>
                  <input type="tel" [(ngModel)]="settings.supportPhone" placeholder="e.g., 6375967550">
                  <span class="help-text">Primary phone customers see for urgent support.</span>
                </div>
              </div>
              <div class="form-group">
                <label>Office Address and Details</label>
                <textarea [(ngModel)]="settings.storeAddress" rows="3" placeholder="e.g., Brahamno ki Dhani, Chirawa, Jhunjhunu- 333026 (RJ)"></textarea>
              </div>
            </div>
          </div>

          <div class="settings-card">
            <div class="card-header">
              <h2><i class="bi bi-share"></i> Social Media Links</h2>
            </div>
            <div class="card-body">
              <p class="help-text" style="margin-bottom: 1rem;">
                Paste full URLs (https://...). Empty fields are hidden on the storefront footer.
              </p>
              <div class="form-row">
                <div class="form-group">
                  <label><i class="bi bi-facebook" style="color:#1877f2;"></i> Facebook</label>
                  <input type="url" [(ngModel)]="settings.facebookUrl" placeholder="https://facebook.com/your-page">
                </div>
                <div class="form-group">
                  <label><i class="bi bi-instagram" style="color:#e4405f;"></i> Instagram</label>
                  <input type="url" [(ngModel)]="settings.instagramUrl" placeholder="https://instagram.com/your-handle">
                </div>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label><i class="bi bi-youtube" style="color:#ff0000;"></i> YouTube</label>
                  <input type="url" [(ngModel)]="settings.youtubeUrl" placeholder="https://youtube.com/@your-channel">
                </div>
                <div class="form-group">
                  <label><i class="bi bi-twitter-x"></i> X (Twitter)</label>
                  <input type="url" [(ngModel)]="settings.twitterUrl" placeholder="https://x.com/your-handle">
                </div>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label><i class="bi bi-linkedin" style="color:#0a66c2;"></i> LinkedIn</label>
                  <input type="url" [(ngModel)]="settings.linkedinUrl" placeholder="https://linkedin.com/company/your-company">
                </div>
                <div class="form-group">
                  <label><i class="bi bi-pinterest" style="color:#e60023;"></i> Pinterest</label>
                  <input type="url" [(ngModel)]="settings.pinterestUrl" placeholder="https://pinterest.com/your-profile">
                </div>
              </div>
            </div>
          </div>
        }

        @case ('business') {
          <div class="settings-card">
            <div class="card-header">
              <h2><i class="bi bi-buildings"></i> Business Information</h2>
            </div>
            <div class="card-body">
              <div class="form-group">
                <label>Business Registration Number (CIN)</label>
                <input type="text"
                       [(ngModel)]="settings.businessRegistrationNumber"
                       maxlength="50"
                       placeholder="e.g., U47912RJ2025OPC106843">
                <span class="help-text">Corporate Identification Number issued by the MCA. Shown on invoices and the public About page.</span>
              </div>
              <div class="form-group">
                <label>WhatsApp Number for Communication</label>
                <input type="tel"
                       [(ngModel)]="settings.whatsappNumber"
                       maxlength="20"
                       placeholder="e.g., 7357309970">
                <span class="help-text">Powers the floating WhatsApp chat button on the storefront. Country code optional; +91 is assumed if missing. Leave blank to hide the button.</span>
              </div>
            </div>
          </div>

          <div class="settings-card">
            <div class="card-header">
              <h2><i class="bi bi-percent"></i> Tax &amp; GST</h2>
            </div>
            <div class="card-body">
              <div class="form-group">
                <label>Merchant Home State</label>
                <input type="text"
                       [(ngModel)]="settings.merchantState"
                       placeholder="e.g., Maharashtra"
                       list="indian-states">
                <datalist id="indian-states">
                  <option value="Andhra Pradesh"></option>
                  <option value="Arunachal Pradesh"></option>
                  <option value="Assam"></option>
                  <option value="Bihar"></option>
                  <option value="Chhattisgarh"></option>
                  <option value="Delhi"></option>
                  <option value="Goa"></option>
                  <option value="Gujarat"></option>
                  <option value="Haryana"></option>
                  <option value="Himachal Pradesh"></option>
                  <option value="Jammu and Kashmir"></option>
                  <option value="Jharkhand"></option>
                  <option value="Karnataka"></option>
                  <option value="Kerala"></option>
                  <option value="Madhya Pradesh"></option>
                  <option value="Maharashtra"></option>
                  <option value="Manipur"></option>
                  <option value="Meghalaya"></option>
                  <option value="Mizoram"></option>
                  <option value="Nagaland"></option>
                  <option value="Odisha"></option>
                  <option value="Punjab"></option>
                  <option value="Rajasthan"></option>
                  <option value="Sikkim"></option>
                  <option value="Tamil Nadu"></option>
                  <option value="Telangana"></option>
                  <option value="Tripura"></option>
                  <option value="Uttar Pradesh"></option>
                  <option value="Uttarakhand"></option>
                  <option value="West Bengal"></option>
                </datalist>
                <span class="help-text">Used to decide CGST + SGST (intra-state) vs IGST (inter-state) at checkout. Leave blank to default everything to IGST.</span>
              </div>
              <div class="form-group">
                <label>GSTIN</label>
                <input type="text"
                       [(ngModel)]="settings.gstin"
                       maxlength="15"
                       placeholder="22AAAAA0000A1Z5">
                <span class="help-text">15-character GSTIN. Shown on tax invoices when configured.</span>
              </div>
            </div>
          </div>

          <div class="settings-card">
            <div class="card-header">
              <h2><i class="bi bi-truck"></i> Shipping</h2>
            </div>
            <div class="card-body">
              <div class="form-group">
                <label>Shipping Charge (₹)</label>
                <input type="number"
                       [(ngModel)]="settings.shippingCharge"
                       min="0"
                       step="0.01"
                       placeholder="50">
                <span class="help-text">Flat shipping fee added to every order at checkout. Set to <strong>0</strong> for always-free shipping.</span>
              </div>
              <div class="form-group">
                <label>Free Shipping Threshold (₹)</label>
                <input type="number"
                       [(ngModel)]="settings.freeShippingThreshold"
                       min="0"
                       step="0.01"
                       placeholder="500">
                <span class="help-text">Orders with a subtotal at or above this amount ship free. Set to <strong>0</strong> to disable free shipping (the flat charge always applies).</span>
              </div>
            </div>
          </div>
        }

        @case ('system') {
          <div class="settings-card">
            <div class="card-header">
              <h2><i class="bi bi-chat-dots"></i> Chat</h2>
            </div>
            <div class="card-body">
              <div class="form-group">
                <label>Auto-delete conversations after (hours)</label>
                <input type="number"
                       [(ngModel)]="settings.chatRetentionHours"
                       min="0"
                       max="8760"
                       step="1"
                       placeholder="24">
                <span class="help-text">
                  Chat conversations with no activity for this many hours are automatically purged.
                  Set to <strong>0</strong> to disable auto-purge and keep conversations forever.
                  Default: <strong>24</strong> hours.
                </span>
              </div>
            </div>
          </div>

          <div class="settings-card">
            <div class="card-header">
              <h2><i class="bi bi-shield-lock"></i> Session</h2>
            </div>
            <div class="card-body">
              <div class="form-group">
                <label>Idle timeout</label>
                <select [(ngModel)]="settings.idleTimeoutMinutes" class="select-input">
                  <option [ngValue]="1">1 minute</option>
                  <option [ngValue]="5">5 minutes</option>
                  <option [ngValue]="15">15 minutes</option>
                  <option [ngValue]="30">30 minutes</option>
                  <option [ngValue]="0">Disabled</option>
                </select>
                <span class="help-text">
                  Applies to every signed-in user. After this much inactivity (no mouse/keyboard/touch),
                  a confirmation prompt appears. Users have <strong>60 seconds</strong> to click
                  "Continue", otherwise they're logged out automatically.
                  Choose <strong>Disabled</strong> to never auto-log out.
                </span>
              </div>
            </div>
          </div>
        }

        @case ('content') {
          <div class="settings-card">
            <div class="card-header">
              <h2><i class="bi bi-file-text"></i> About Page Content</h2>
            </div>
            <div class="card-body">
              <div class="form-group">
                <label>About Us Content</label>
                <textarea [(ngModel)]="settings.aboutContent" rows="10" placeholder="Write about your store, brand story, mission, and values..."></textarea>
                <span class="help-text">This content will appear on your About Us page</span>
              </div>
            </div>
          </div>

          <div class="settings-card">
            <div class="card-header">
              <h2><i class="bi bi-envelope"></i> Contact Page Content</h2>
            </div>
            <div class="card-body">
              <div class="form-group">
                <label>Contact Page Content</label>
                <textarea [(ngModel)]="settings.contactContent" rows="6" placeholder="Additional information for your contact page..."></textarea>
                <span class="help-text">This content will appear on your Contact Us page</span>
              </div>
            </div>
          </div>
        }

        @case ('policies') {
          <div class="settings-card">
            <div class="card-header">
              <h2><i class="bi bi-arrow-counterclockwise"></i> Return Policy</h2>
            </div>
            <div class="card-body">
              <div class="form-group">
                <label>Return Policy Content</label>
                <textarea
                  [(ngModel)]="settings.returnPolicyContent"
                  rows="14"
                  placeholder="State your return / refund / exchange terms here. Blank lines start a new paragraph.&#10;&#10;Example:&#10;Returns are accepted within 7 days of delivery, provided the item is unworn and in its original packaging."></textarea>
                <span class="help-text">
                  Shown on the public <strong>/shop/return-policy</strong> page and linked from the footer's
                  "Returns &amp; Exchanges" entry. Plain text is fine — paragraphs are separated by blank lines.
                </span>
              </div>
            </div>
          </div>
        }

        }
        </div>
      }
    </div>
  `,
  styles: [`
    .settings-page {
      padding: 1.5rem;
      max-width: 1400px;
      margin: 0 auto;
    }

    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 1.5rem;
    }

    .header-title h1 {
      font-size: 1.5rem;
      font-weight: 600;
      color: var(--adm-ink);
      margin: 0 0 0.25rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .header-title h1 i {
      color: var(--adm-accent);
    }

    .subtitle {
      color: var(--adm-muted);
      font-size: 0.875rem;
      margin: 0;
    }

    .alert {
      padding: 0.75rem 1rem;
      border-radius: 8px;
      margin-bottom: 1rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .alert-success {
      background: #d1fae5;
      color: #065f46;
      border: 1px solid #a7f3d0;
    }

    .alert-danger {
      background: #fee2e2;
      color: #991b1b;
      border: 1px solid #fecaca;
    }

    .loading-state {
      text-align: center;
      padding: 4rem 1rem;
    }

    .spinner {
      width: 40px;
      height: 40px;
      border: 3px solid var(--adm-line);
      border-top-color: var(--adm-accent);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      margin: 0 auto 1rem;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .loading-state p {
      color: var(--adm-muted);
    }

    /* Tab strip — sticky just under the header so it stays visible on long pages */
    .tab-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem;
      padding: 0.25rem;
      margin-bottom: 1.25rem;
      background: white;
      border-radius: 12px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
      position: sticky;
      top: 0;
      z-index: 10;
    }

    .tab-btn {
      flex: 1 1 auto;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      padding: 0.6875rem 1rem;
      background: transparent;
      border: none;
      border-radius: 9px;
      font-size: 0.875rem;
      font-weight: 500;
      color: var(--adm-muted);
      cursor: pointer;
      transition: all 0.15s ease;
      white-space: nowrap;
    }

    .tab-btn i {
      font-size: 1rem;
      line-height: 1;
    }

    .tab-btn:hover:not(.active) {
      background: var(--adm-surface-3);
      color: var(--adm-ink);
    }

    .tab-btn.active {
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      color: white;
      box-shadow: 0 4px 12px rgba(var(--adm-accent-rgb), 0.35);
    }

    .tab-btn:focus-visible {
      outline: 2px solid rgba(var(--adm-accent-rgb), 0.5);
      outline-offset: 2px;
    }

    /* Tab content: two cards side-by-side. Cards start at the top of each row;
       differing heights are fine (grid auto-rows). */
    .tab-panel {
      display: grid;
      grid-template-columns: 1fr 1fr;
      align-items: start;
      gap: 1.5rem;
      animation: tab-fade 0.18s ease;
    }

    /* Below ~1024px the two-column layout starts feeling tight, so collapse
       to one column. */
    @media (max-width: 1024px) {
      .tab-panel { grid-template-columns: 1fr; }
    }

    @keyframes tab-fade {
      from { opacity: 0; transform: translateY(4px); }
      to   { opacity: 1; transform: translateY(0); }
    }

    @media (max-width: 640px) {
      .tab-btn { padding: 0.625rem 0.5rem; font-size: 0.8125rem; }
      .tab-btn span { display: none; }
      .tab-btn i { font-size: 1.125rem; }
    }

    .settings-card {
      background: white;
      border-radius: 12px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
    }

    .card-header {
      padding: 1rem 1.25rem;
      border-bottom: 1px solid var(--adm-line);
    }

    .card-header h2 {
      font-size: 1rem;
      font-weight: 600;
      color: var(--adm-ink);
      margin: 0;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .card-header h2 i {
      color: var(--adm-accent);
    }

    .card-body {
      padding: 1.25rem;
    }

    .form-group {
      margin-bottom: 1rem;
    }

    .form-group:last-child {
      margin-bottom: 0;
    }

    .form-group label {
      display: block;
      font-size: 0.8125rem;
      font-weight: 500;
      color: var(--adm-ink-2);
      margin-bottom: 0.375rem;
    }

    .form-group input[type="text"],
    .form-group input[type="email"],
    .form-group input[type="tel"],
    .form-group input[type="url"],
    .form-group input[type="number"],
    .form-group .select-input,
    .form-group textarea {
      width: 100%;
      padding: 0.625rem 0.75rem;
      border: 1px solid var(--adm-line);
      border-radius: 8px;
      font-size: 0.875rem;
      box-sizing: border-box;
      font-family: inherit;
    }

    .form-group input:focus,
    .form-group textarea:focus {
      outline: none;
      border-color: var(--adm-accent);
    }

    .form-group textarea {
      resize: vertical;
      min-height: 80px;
    }

    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }

    @media (max-width: 600px) {
      .form-row {
        grid-template-columns: 1fr;
      }
    }

    .help-text {
      display: block;
      font-size: 0.75rem;
      color: var(--adm-faint);
      margin-top: 0.375rem;
    }

    .image-upload {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .preview-container {
      position: relative;
      display: inline-block;
      max-width: 200px;
    }

    .image-preview {
      width: 100%;
      max-height: 100px;
      object-fit: contain;
      border-radius: 8px;
      border: 1px solid var(--adm-line);
      background: var(--adm-surface-2);
    }

    .remove-image {
      position: absolute;
      top: -8px;
      right: -8px;
      width: 24px;
      height: 24px;
      border: none;
      background: #dc2626;
      color: white;
      border-radius: 50%;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.875rem;
    }

    .remove-image:hover {
      background: #b91c1c;
    }

    .upload-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.625rem 1rem;
      background: var(--adm-surface-3);
      border: 1px dashed var(--adm-line-strong);
      border-radius: 8px;
      color: var(--adm-ink-2);
      cursor: pointer;
      font-size: 0.875rem;
      width: fit-content;
    }

    .upload-btn:hover {
      background: var(--adm-line);
    }

    .upload-status {
      font-size: 0.75rem;
      color: #667eea;
    }

    .spinner-sm {
      width: 14px;
      height: 14px;
      border: 2px solid rgba(255, 255, 255, 0.3);
      border-top-color: white;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }

    @media (max-width: 768px) {
      .settings-page {
        padding: 1rem;
      }

      .page-header {
        flex-direction: column;
        gap: 1rem;
      }

      .header-actions .btn-primary {
        width: 100%;
        justify-content: center;
      }
    }
  `]
})
export class SettingsComponent implements OnInit {
  private settingsService = inject(SettingsService);
  private uploads = inject(UploadService);
  private themeService = inject(ThemeService);

  loading = signal(true);
  saving = signal(false);
  uploading = signal(false);

  successMessage = signal<string | null>(null);
  errorMessage = signal<string | null>(null);

  // Tab strip. The single Save button at the top still saves everything on the
  // `settings` object regardless of which tab is currently visible.
  readonly tabs = [
    { key: 'general',  label: 'General',          icon: 'palette' },
    { key: 'contact',  label: 'Contact & Social', icon: 'telephone' },
    { key: 'business', label: 'Business & Tax',   icon: 'buildings' },
    { key: 'system',   label: 'System',           icon: 'shield-lock' },
    { key: 'content',  label: 'Pages',            icon: 'file-earmark-text' },
    { key: 'policies', label: 'Policies',         icon: 'shield-check' }
  ] as const;
  activeTab = signal<typeof this.tabs[number]['key']>('general');

  settings: AdminSettingsSave = {
    brandName: '',
    brandTagline: '',
    logoUrl: '',
    supportEmail: '',
    supportPhone: '',
    storeAddress: '',
    aboutContent: '',
    contactContent: '',
    returnPolicyContent: '',
    footerText: '',
    copyrightText: '',
    merchantState: '',
    gstin: '',
    businessRegistrationNumber: '',
    whatsappNumber: '',
    facebookUrl: '',
    instagramUrl: '',
    youtubeUrl: '',
    twitterUrl: '',
    linkedinUrl: '',
    pinterestUrl: '',
    chatRetentionHours: 24,
    idleTimeoutMinutes: 5,
    shippingCharge: 50,
    freeShippingThreshold: 500
  };

  ngOnInit(): void {
    this.loadSettings();
  }

  loadSettings(): void {
    this.loading.set(true);
    this.settingsService.getSettings().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.settings = {
            brandName: response.data.brandName || '',
            brandTagline: response.data.brandTagline || '',
            logoUrl: response.data.logoUrl || '',
            supportEmail: response.data.supportEmail || '',
            supportPhone: response.data.supportPhone || '',
            storeAddress: response.data.storeAddress || '',
            aboutContent: response.data.aboutContent || '',
            contactContent: response.data.contactContent || '',
            returnPolicyContent: response.data.returnPolicyContent || '',
            footerText: response.data.footerText || '',
            copyrightText: response.data.copyrightText || '',
            merchantState: response.data.merchantState || '',
            gstin: response.data.gstin || '',
            businessRegistrationNumber: response.data.businessRegistrationNumber || '',
            whatsappNumber: response.data.whatsappNumber || '',
            facebookUrl: response.data.facebookUrl || '',
            instagramUrl: response.data.instagramUrl || '',
            youtubeUrl: response.data.youtubeUrl || '',
            twitterUrl: response.data.twitterUrl || '',
            linkedinUrl: response.data.linkedinUrl || '',
            pinterestUrl: response.data.pinterestUrl || '',
            chatRetentionHours: response.data.chatRetentionHours ?? 24,
            idleTimeoutMinutes: response.data.idleTimeoutMinutes ?? 5,
            shippingCharge: response.data.shippingCharge ?? 50,
            freeShippingThreshold: response.data.freeShippingThreshold ?? 500
          };
        }
        this.loading.set(false);
      },
      error: (error) => {
        console.error('Error loading settings:', error);
        this.showError('Failed to load settings');
        this.loading.set(false);
      }
    });
  }

  saveSettings(): void {
    if (!this.settings.brandName?.trim()) {
      this.showError('Brand name is required');
      return;
    }

    this.saving.set(true);
    this.settingsService.updateSettings(this.settings).subscribe({
      next: (response) => {
        this.saving.set(false);
        if (response.success) {
          this.showSuccess('Settings saved successfully');
          this.themeService.refreshTheme();
        } else {
          this.showError(response.message || 'Failed to save settings');
        }
      },
      error: (error) => {
        this.saving.set(false);
        console.error('Error saving settings:', error);
        this.showError(error.error?.message || 'Failed to save settings');
      }
    });
  }

  onLogoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];

      if (file.size > 5 * 1024 * 1024) {
        this.showError('File size must be less than 5MB');
        return;
      }

      this.uploading.set(true);
      this.settingsService.uploadLogo(file).subscribe({
        next: (response) => {
          this.uploading.set(false);
          if (response.success && response.data) {
            this.settings.logoUrl = this.uploads.absolute(response.data.url);
            this.showSuccess('Logo uploaded successfully');
          }
        },
        error: (error) => {
          this.uploading.set(false);
          console.error('Error uploading logo:', error);
          this.showError(error.error?.message || 'Failed to upload logo');
        }
      });
    }
  }

  removeLogo(): void {
    this.settings.logoUrl = '';
  }

  private showSuccess(message: string): void {
    this.successMessage.set(message);
    this.clearMessages();
  }

  private showError(message: string): void {
    this.errorMessage.set(message);
    this.clearMessages();
  }

  private clearMessages(): void {
    setTimeout(() => {
      this.successMessage.set(null);
      this.errorMessage.set(null);
    }, 3000);
  }
}
