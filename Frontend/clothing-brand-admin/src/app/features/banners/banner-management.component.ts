import { Component, inject, signal, OnInit, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { BannerService, UploadService, UploadResponse } from '../../core/services';
import { BannerDto, BannerSaveDto, BannerSettingsDto, BannerSettingsSaveDto } from '../../core/models';

@Component({
  selector: 'app-banner-management',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="banner-management">
      <!-- Header -->
      <header class="page-header">
        <div class="header-title">
          <h1><i class="bi bi-images"></i> Banner Management</h1>
          <p class="subtitle">Manage your homepage hero banners and carousel settings</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-primary" (click)="openAddModal()">
            <i class="bi bi-plus-lg me-2"></i>
            Add New Banner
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

      <div class="content-grid">
        <!-- Settings Card -->
        <div class="settings-card">
          <div class="card-header">
            <h2><i class="bi bi-gear"></i> Display Settings</h2>
          </div>
          <div class="card-body">
            <div class="setting-item">
              <div class="setting-info">
                <label>Use Carousel</label>
                <span class="setting-desc">Enable multiple rotating banners</span>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" [(ngModel)]="settings.useCarousel" (change)="saveSettings()">
                <span class="toggle-slider"></span>
              </label>
            </div>

            @if (settings.useCarousel) {
              <div class="setting-item">
                <div class="setting-info">
                  <label>Auto-play Interval (ms)</label>
                  <span class="setting-desc">Time between slide transitions</span>
                </div>
                <input type="number" [(ngModel)]="settings.autoPlayInterval"
                       (blur)="saveSettings()"
                       min="1000" max="15000" step="500"
                       class="interval-input">
              </div>

              <div class="setting-item">
                <div class="setting-info">
                  <label>Show Indicators</label>
                  <span class="setting-desc">Display dots for navigation</span>
                </div>
                <label class="toggle-switch">
                  <input type="checkbox" [(ngModel)]="settings.showIndicators" (change)="saveSettings()">
                  <span class="toggle-slider"></span>
                </label>
              </div>

              <div class="setting-item">
                <div class="setting-info">
                  <label>Show Arrows</label>
                  <span class="setting-desc">Display prev/next arrows</span>
                </div>
                <label class="toggle-switch">
                  <input type="checkbox" [(ngModel)]="settings.showArrows" (change)="saveSettings()">
                  <span class="toggle-slider"></span>
                </label>
              </div>
            }
          </div>
        </div>

        <!-- Banners List -->
        <div class="banners-section">
          <div class="section-header">
            <h2><i class="bi bi-collection"></i> Banners ({{ banners().length }})</h2>
            <span class="info-badge">
              @if (settings.useCarousel) {
                Carousel mode - up to 3 active banners
              } @else {
                Single mode - only first active banner shown
              }
            </span>
          </div>

          @if (loading()) {
            <div class="loading-state">
              <div class="spinner"></div>
              <p>Loading banners...</p>
            </div>
          } @else if (banners().length === 0) {
            <div class="empty-state">
              <i class="bi bi-image"></i>
              <h3>No Banners Yet</h3>
              <p>Create your first banner to display on the homepage</p>
              <button class="btn btn-primary" (click)="openAddModal()">
                <i class="bi bi-plus-lg me-2"></i>
                Add Banner
              </button>
            </div>
          } @else {
            <div class="banners-grid">
              @for (banner of banners(); track banner.id) {
                <div class="banner-card" [class.inactive]="!banner.isActive">
                  <div class="banner-image">
                    <img [src]="banner.imageUrl" [alt]="banner.title">
                    <div class="banner-overlay">
                      <button class="overlay-btn" (click)="editBanner(banner)" title="Edit">
                        <i class="bi bi-pencil"></i>
                      </button>
                      <button class="overlay-btn danger" (click)="deleteBanner(banner)" title="Delete">
                        <i class="bi bi-trash"></i>
                      </button>
                    </div>
                    @if (!banner.isActive) {
                      <span class="status-badge inactive">Inactive</span>
                    } @else {
                      <span class="status-badge active">Active</span>
                    }
                  </div>
                  <div class="banner-info">
                    <h3>{{ banner.title }}</h3>
                    @if (banner.subtitle) {
                      <p class="banner-subtitle">{{ banner.subtitle }}</p>
                    }
                    <div class="banner-meta">
                      <span class="order-badge">Order: {{ banner.displayOrder }}</span>
                      @if (banner.buttonText) {
                        <span class="button-badge">
                          <i class="bi bi-link-45deg"></i>
                          {{ banner.buttonText }}
                        </span>
                      }
                    </div>
                  </div>
                </div>
              }
            </div>
          }
        </div>
      </div>

      <!-- Modal -->
      @if (showModal()) {
        <div class="modal-backdrop" (click)="closeModal()">
          <div class="modal-content" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2>{{ editingBanner() ? 'Edit Banner' : 'Add New Banner' }}</h2>
              <button class="close-btn" (click)="closeModal()">
                <i class="bi bi-x-lg"></i>
              </button>
            </div>
            <div class="modal-body">
              <div class="form-group">
                <label>Title *</label>
                <input type="text" [(ngModel)]="formData.title" placeholder="Banner title">
              </div>
              <div class="form-group">
                <label>Subtitle</label>
                <input type="text" [(ngModel)]="formData.subtitle" placeholder="Optional subtitle">
              </div>
              <div class="form-group">
                <label>Description</label>
                <textarea [(ngModel)]="formData.description" rows="2" placeholder="Optional description"></textarea>
              </div>
              <div class="form-group">
                <label>Banner Image *</label>
                <div class="image-upload">
                  @if (formData.imageUrl) {
                    <div class="preview-container">
                      <img [src]="formData.imageUrl" class="image-preview" alt="Preview">
                      <button class="remove-image" (click)="removeImage()">
                        <i class="bi bi-x"></i>
                      </button>
                    </div>
                  }
                  <input type="file" id="bannerImage" accept="image/*" (change)="onImageSelected($event)" hidden>
                  <label for="bannerImage" class="upload-btn">
                    <i class="bi bi-cloud-upload"></i>
                    {{ formData.imageUrl ? 'Change Image' : 'Upload Image' }}
                  </label>
                  @if (uploading()) {
                    <span class="upload-status">Uploading...</span>
                  }
                </div>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label>Primary Button Text</label>
                  <input type="text" [(ngModel)]="formData.buttonText" placeholder="e.g., Shop Now">
                </div>
                <div class="form-group">
                  <label>Primary Button Link</label>
                  <input type="text" [(ngModel)]="formData.buttonLink" placeholder="e.g., /shop/products">
                </div>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label>Secondary Button Text</label>
                  <input type="text" [(ngModel)]="formData.secondaryButtonText" placeholder="e.g., View Lookbook">
                </div>
                <div class="form-group">
                  <label>Secondary Button Link</label>
                  <input type="text" [(ngModel)]="formData.secondaryButtonLink" placeholder="e.g., /shop/featured">
                </div>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label>Display Order</label>
                  <input type="number" [(ngModel)]="formData.displayOrder" min="0" max="99">
                </div>
                <div class="form-group toggle-group">
                  <label>Active</label>
                  <label class="toggle-switch">
                    <input type="checkbox" [(ngModel)]="formData.isActive">
                    <span class="toggle-slider"></span>
                  </label>
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <button class="btn-cancel" (click)="closeModal()">Cancel</button>
              <button class="btn-save" (click)="saveBanner()" [disabled]="saving() || !isFormValid()">
                @if (saving()) {
                  <span class="spinner-sm"></span>
                  Saving...
                } @else {
                  {{ editingBanner() ? 'Update Banner' : 'Create Banner' }}
                }
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Delete Confirmation Modal -->
      @if (showDeleteModal()) {
        <div class="modal-backdrop" (click)="closeDeleteModal()">
          <div class="modal-content delete-modal" (click)="$event.stopPropagation()">
            <div class="modal-header danger">
              <h2><i class="bi bi-exclamation-triangle"></i> Delete Banner</h2>
            </div>
            <div class="modal-body">
              <p>Are you sure you want to delete <strong>{{ bannerToDelete()?.title }}</strong>?</p>
              <p class="warning-text">This action cannot be undone.</p>
            </div>
            <div class="modal-footer">
              <button class="btn-cancel" (click)="closeDeleteModal()">Cancel</button>
              <button class="btn-delete" (click)="confirmDelete()" [disabled]="deleting()">
                @if (deleting()) {
                  <span class="spinner-sm"></span>
                  Deleting...
                } @else {
                  Delete Banner
                }
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .banner-management {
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

    .content-grid {
      display: grid;
      grid-template-columns: 300px 1fr;
      gap: 1.5rem;
    }

    @media (max-width: 968px) {
      .content-grid {
        grid-template-columns: 1fr;
      }
    }

    /* Settings Card */
    .settings-card {
      background: white;
      border-radius: 12px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
      height: fit-content;
      position: sticky;
      top: 1rem;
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
      padding: 1rem;
    }

    .setting-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.75rem 0;
      border-bottom: 1px solid var(--adm-line);
    }

    .setting-item:last-child {
      border-bottom: none;
    }

    .setting-info label {
      display: block;
      font-size: 0.875rem;
      font-weight: 500;
      color: var(--adm-ink);
    }

    .setting-desc {
      font-size: 0.75rem;
      color: var(--adm-muted);
    }

    .toggle-switch {
      position: relative;
      display: inline-block;
      width: 44px;
      height: 24px;
    }

    .toggle-switch input {
      opacity: 0;
      width: 0;
      height: 0;
    }

    .toggle-slider {
      position: absolute;
      cursor: pointer;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background-color: var(--adm-line-strong);
      transition: 0.3s;
      border-radius: 24px;
    }

    .toggle-slider:before {
      position: absolute;
      content: "";
      height: 18px;
      width: 18px;
      left: 3px;
      bottom: 3px;
      background-color: white;
      transition: 0.3s;
      border-radius: 50%;
    }

    input:checked + .toggle-slider {
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
    }

    input:checked + .toggle-slider:before {
      transform: translateX(20px);
    }

    .interval-input {
      width: 100px;
      padding: 0.375rem 0.5rem;
      border: 1px solid var(--adm-line);
      border-radius: 6px;
      font-size: 0.875rem;
      text-align: center;
    }

    .interval-input:focus {
      outline: none;
      border-color: var(--adm-accent);
    }

    /* Banners Section */
    .banners-section {
      background: white;
      border-radius: 12px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
      padding: 1.25rem;
    }

    .section-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1rem;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    .section-header h2 {
      font-size: 1rem;
      font-weight: 600;
      color: var(--adm-ink);
      margin: 0;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .section-header h2 i {
      color: var(--adm-accent);
    }

    .info-badge {
      font-size: 0.75rem;
      padding: 0.25rem 0.75rem;
      background: #f1f5f9;
      color: var(--adm-muted);
      border-radius: 20px;
    }

    .loading-state, .empty-state {
      text-align: center;
      padding: 3rem 1rem;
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

    .empty-state i {
      font-size: 3rem;
      color: #cbd5e1;
      margin-bottom: 1rem;
    }

    .empty-state h3 {
      color: var(--adm-ink);
      margin: 0 0 0.5rem;
    }

    .empty-state p {
      color: var(--adm-muted);
      margin: 0 0 1rem;
    }

    .banners-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 1rem;
    }

    .banner-card {
      background: var(--adm-surface-2);
      border-radius: 10px;
      overflow: hidden;
      transition: transform 0.2s, box-shadow 0.2s;
    }

    .banner-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
    }

    .banner-card.inactive {
      opacity: 0.7;
    }

    .banner-image {
      position: relative;
      height: 160px;
      overflow: hidden;
    }

    .banner-image img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .banner-overlay {
      position: absolute;
      inset: 0;
      background: rgba(0, 0, 0, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      opacity: 0;
      transition: opacity 0.2s;
    }

    .banner-card:hover .banner-overlay {
      opacity: 1;
    }

    .overlay-btn {
      width: 40px;
      height: 40px;
      border: none;
      border-radius: 8px;
      background: white;
      color: var(--adm-ink);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background 0.2s;
    }

    .overlay-btn:hover {
      background: var(--adm-surface-3);
    }

    .overlay-btn.danger:hover {
      background: #fee2e2;
      color: #dc2626;
    }

    .status-badge {
      position: absolute;
      top: 0.5rem;
      right: 0.5rem;
      padding: 0.25rem 0.5rem;
      border-radius: 4px;
      font-size: 0.625rem;
      font-weight: 600;
      text-transform: uppercase;
    }

    .status-badge.active {
      background: #d1fae5;
      color: #065f46;
    }

    .status-badge.inactive {
      background: #fee2e2;
      color: #991b1b;
    }

    .banner-info {
      padding: 1rem;
    }

    .banner-info h3 {
      font-size: 0.9375rem;
      font-weight: 600;
      color: var(--adm-ink);
      margin: 0 0 0.25rem;
    }

    .banner-subtitle {
      font-size: 0.8125rem;
      color: var(--adm-muted);
      margin: 0 0 0.5rem;
    }

    .banner-meta {
      display: flex;
      gap: 0.5rem;
      flex-wrap: wrap;
    }

    .order-badge, .button-badge {
      font-size: 0.6875rem;
      padding: 0.25rem 0.5rem;
      background: #e2e8f0;
      color: var(--adm-ink-2);
      border-radius: 4px;
      display: flex;
      align-items: center;
      gap: 0.25rem;
    }

    /* Modal */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
      padding: 1rem;
    }

    .modal-content {
      background: white;
      border-radius: 12px;
      width: 100%;
      max-width: 560px;
      max-height: 90vh;
      overflow-y: auto;
    }

    .modal-content.delete-modal {
      max-width: 400px;
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem 1.25rem;
      border-bottom: 1px solid var(--adm-line);
    }

    .modal-header.danger {
      background: #fef2f2;
      color: #dc2626;
    }

    .modal-header h2 {
      font-size: 1.125rem;
      font-weight: 600;
      margin: 0;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .close-btn {
      width: 32px;
      height: 32px;
      border: none;
      background: transparent;
      color: var(--adm-muted);
      cursor: pointer;
      border-radius: 6px;
    }

    .close-btn:hover {
      background: var(--adm-surface-3);
    }

    .modal-body {
      padding: 1.25rem;
    }

    .form-group {
      margin-bottom: 1rem;
    }

    .form-group label {
      display: block;
      font-size: 0.8125rem;
      font-weight: 500;
      color: var(--adm-ink-2);
      margin-bottom: 0.375rem;
    }

    .form-group input[type="text"],
    .form-group input[type="number"],
    .form-group textarea {
      width: 100%;
      padding: 0.625rem 0.75rem;
      border: 1px solid var(--adm-line);
      border-radius: 8px;
      font-size: 0.875rem;
      box-sizing: border-box;
    }

    .form-group input:focus,
    .form-group textarea:focus {
      outline: none;
      border-color: var(--adm-accent);
    }

    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }

    .toggle-group {
      display: flex;
      flex-direction: column;
      justify-content: flex-start;
      gap: 0.5rem;
    }

    .image-upload {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .preview-container {
      position: relative;
      display: inline-block;
    }

    .image-preview {
      width: 100%;
      max-height: 180px;
      object-fit: cover;
      border-radius: 8px;
    }

    .remove-image {
      position: absolute;
      top: 0.5rem;
      right: 0.5rem;
      width: 28px;
      height: 28px;
      border: none;
      background: rgba(0, 0, 0, 0.6);
      color: white;
      border-radius: 50%;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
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
    }

    .upload-btn:hover {
      background: var(--adm-line);
    }

    .upload-status {
      font-size: 0.75rem;
      color: #667eea;
    }

    .warning-text {
      color: #dc2626;
      font-size: 0.875rem;
    }

    .modal-footer {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
      padding: 1rem 1.25rem;
      border-top: 1px solid var(--adm-line);
    }

    .btn-cancel, .btn-save, .btn-delete {
      padding: 0.625rem 1.25rem;
      border-radius: 8px;
      font-weight: 500;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .btn-cancel {
      background: var(--adm-surface-3);
      border: 1px solid var(--adm-line);
      color: var(--adm-ink-2);
    }

    .btn-cancel:hover {
      background: var(--adm-line);
    }

    .btn-save {
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      border: none;
      color: white;
    }

    .btn-save:hover:not(:disabled) {
      opacity: 0.9;
    }

    .btn-save:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .btn-delete {
      background: #dc2626;
      border: none;
      color: white;
    }

    .btn-delete:hover:not(:disabled) {
      background: #b91c1c;
    }

    .btn-delete:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .spinner-sm {
      width: 14px;
      height: 14px;
      border: 2px solid rgba(255, 255, 255, 0.3);
      border-top-color: white;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
  `]
})
export class BannerManagementComponent implements OnInit {
  private bannerService = inject(BannerService);
  private uploadService = inject(UploadService);

  banners = signal<BannerDto[]>([]);
  settings: BannerSettingsSaveDto = {
    useCarousel: false,
    autoPlayInterval: 5000,
    showIndicators: true,
    showArrows: true
  };

  loading = signal(true);
  saving = signal(false);
  uploading = signal(false);
  deleting = signal(false);

  successMessage = signal<string | null>(null);
  errorMessage = signal<string | null>(null);

  showModal = signal(false);
  showDeleteModal = signal(false);
  editingBanner = signal<BannerDto | null>(null);
  bannerToDelete = signal<BannerDto | null>(null);

  formData: BannerSaveDto = this.getEmptyFormData();

  ngOnInit(): void {
    this.loadData();
  }

  private getEmptyFormData(): BannerSaveDto {
    return {
      title: '',
      subtitle: '',
      description: '',
      imageUrl: '',
      buttonText: '',
      buttonLink: '',
      secondaryButtonText: 'View Lookbook',
      secondaryButtonLink: '/shop/featured',
      displayOrder: 0,
      isActive: true
    };
  }

  loadData(): void {
    this.loading.set(true);
    this.bannerService.getPageData().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.banners.set(response.data.banners || []);
          if (response.data.settings) {
            this.settings = {
              useCarousel: response.data.settings.useCarousel,
              autoPlayInterval: response.data.settings.autoPlayInterval,
              showIndicators: response.data.settings.showIndicators,
              showArrows: response.data.settings.showArrows
            };
          }
        }
        this.loading.set(false);
      },
      error: (error) => {
        this.errorMessage.set('Failed to load banners');
        this.loading.set(false);
        this.clearMessage();
      }
    });
  }

  saveSettings(): void {
    this.bannerService.updateSettings(this.settings).subscribe({
      next: (response) => {
        if (response.success) {
          this.showSuccess('Settings updated');
        }
      },
      error: () => {
        this.errorMessage.set('Failed to save settings');
        this.clearMessage();
      }
    });
  }

  openAddModal(): void {
    this.editingBanner.set(null);
    this.formData = this.getEmptyFormData();
    this.showModal.set(true);
  }

  editBanner(banner: BannerDto): void {
    this.editingBanner.set(banner);
    this.formData = {
      title: banner.title,
      subtitle: banner.subtitle || '',
      description: banner.description || '',
      imageUrl: banner.imageUrl,
      buttonText: banner.buttonText || '',
      buttonLink: banner.buttonLink || '',
      secondaryButtonText: banner.secondaryButtonText || 'View Lookbook',
      secondaryButtonLink: banner.secondaryButtonLink || '/shop/featured',
      displayOrder: banner.displayOrder,
      isActive: banner.isActive
    };
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
    this.editingBanner.set(null);
    this.formData = this.getEmptyFormData();
  }

  isFormValid(): boolean {
    return !!this.formData.title && !!this.formData.imageUrl;
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      this.uploading.set(true);
      this.uploadService.uploadProductImage(input.files[0]).subscribe({
        next: (response: UploadResponse) => {
          if (response.success && response.data) {
            this.formData.imageUrl = this.uploadService.absolute(response.data.url);
          }
          this.uploading.set(false);
        },
        error: () => {
          this.errorMessage.set('Failed to upload image');
          this.uploading.set(false);
          this.clearMessage();
        }
      });
    }
  }

  removeImage(): void {
    this.formData.imageUrl = '';
  }

  saveBanner(): void {
    if (!this.isFormValid()) return;

    this.saving.set(true);
    const editing = this.editingBanner();

    const request = editing
      ? this.bannerService.update(editing.id, this.formData)
      : this.bannerService.create(this.formData);

    request.subscribe({
      next: (response) => {
        if (response.success) {
          this.showSuccess(editing ? 'Banner updated' : 'Banner created');
          this.closeModal();
          this.loadData();
        } else {
          this.errorMessage.set(response.message || 'Failed to save banner');
        }
        this.saving.set(false);
      },
      error: (error) => {
        this.errorMessage.set(error.error?.message || 'Failed to save banner');
        this.saving.set(false);
        this.clearMessage();
      }
    });
  }

  deleteBanner(banner: BannerDto): void {
    this.bannerToDelete.set(banner);
    this.showDeleteModal.set(true);
  }

  closeDeleteModal(): void {
    this.showDeleteModal.set(false);
    this.bannerToDelete.set(null);
  }

  confirmDelete(): void {
    const banner = this.bannerToDelete();
    if (!banner) return;

    this.deleting.set(true);
    this.bannerService.delete(banner.id).subscribe({
      next: (response) => {
        if (response.success) {
          this.showSuccess('Banner deleted');
          this.closeDeleteModal();
          this.loadData();
        }
        this.deleting.set(false);
      },
      error: () => {
        this.errorMessage.set('Failed to delete banner');
        this.deleting.set(false);
        this.clearMessage();
      }
    });
  }

  private showSuccess(message: string): void {
    this.successMessage.set(message);
    this.clearMessage();
  }

  private clearMessage(): void {
    setTimeout(() => {
      this.successMessage.set(null);
      this.errorMessage.set(null);
    }, 3000);
  }
}
