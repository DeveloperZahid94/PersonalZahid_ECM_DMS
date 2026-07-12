import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { CategoryService } from '../../../core/services/category.service';
import { CategoryDto, CategorySaveDto } from '../../../core/models';

@Component({
  selector: 'app-category-form-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatSnackBarModule
  ],
  template: `
    <div class="dialog-container">
      <!-- Header -->
      <div class="dialog-header">
        <h2 class="modal-title mb-0" style="color: #111827 !important; font-size: 1.25rem !important; font-weight: 600 !important; display: block !important; visibility: visible !important;">
          {{ isEdit ? 'Edit Category' : 'Add New Category' }}
        </h2>
        <button type="button" class="btn-close" mat-dialog-close aria-label="Close"></button>
      </div>

      <!-- Body -->
      <div class="dialog-body">
        <form [formGroup]="form">
          <div class="row">
            <!-- Left Column - Image Upload -->
            <div class="col-md-5">
              <div class="image-upload-section">
                <label class="form-label fw-semibold mb-3">
                  Category Image <span class="text-muted fw-normal">(Optional)</span>
                </label>

                <!-- Image Preview -->
                @if (form.get('imageUrl')?.value) {
                  <div class="image-preview mb-3">
                    <img [src]="form.get('imageUrl')?.value"
                         alt="Category preview"
                         class="uploaded-image"
                         (error)="onImageError()">
                  </div>
                }

                <!-- Image URL Input -->
                <div class="mb-3">
                  <input type="url"
                         class="form-control"
                         formControlName="imageUrl"
                         placeholder="Enter image URL (e.g., https://example.com/image.jpg)">
                  <small class="form-text text-muted">Paste the full URL of your category image</small>
                </div>

                <!-- Status Toggle -->
                <div class="status-section mt-4">
                  <div class="form-check form-switch d-flex align-items-center">
                    <input class="form-check-input me-2"
                           type="checkbox"
                           formControlName="isActive"
                           id="isActiveSwitch">
                    <label class="form-check-label" for="isActiveSwitch">
                      <span class="status-badge" [class.active]="form.get('isActive')?.value">
                        {{ form.get('isActive')?.value ? 'Active' : 'Inactive' }}
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            <!-- Right Column - Form Fields -->
            <div class="col-md-7">
              <!-- Category Name -->
              <div class="form-group mb-3">
                <label class="form-label">
                  Category Name <span class="text-danger">*</span>
                </label>
                <input type="text"
                       class="form-control"
                       formControlName="name"
                       placeholder="e.g., T-Shirts, Jeans, Dresses..."
                       [class.is-invalid]="form.get('name')?.invalid && form.get('name')?.touched">
                @if (form.get('name')?.hasError('required') && form.get('name')?.touched) {
                  <div class="invalid-feedback d-block">
                    Category name is required
                  </div>
                }
              </div>

              <!-- Slug -->
              <div class="form-group mb-3">
                <label class="form-label">URL Slug</label>
                <input type="text"
                       class="form-control"
                       formControlName="slug"
                       placeholder="e.g., t-shirts">
                <small class="form-text text-muted">Auto-generated from name</small>
              </div>

              <!-- Display Order -->
              <div class="form-group mb-3">
                <label class="form-label">Display Order</label>
                <input type="number"
                       class="form-control"
                       formControlName="displayOrder"
                       min="0"
                       placeholder="0">
                <small class="form-text text-muted">Lower numbers appear first</small>
              </div>

              <!-- Description -->
              <div class="form-group mb-0">
                <label class="form-label">Description</label>
                <textarea class="form-control"
                          formControlName="description"
                          rows="3"
                          placeholder="Enter a detailed description of the category..."></textarea>
                <small class="form-text text-muted">Optional. Helps customers understand this category.</small>
              </div>
            </div>
          </div>
        </form>
      </div>

      <!-- Footer -->
      <div class="dialog-footer">
        <button type="button"
                class="btn btn-cancel"
                mat-dialog-close
                [disabled]="saving"
                style="background: #ffffff !important; color: #374151 !important; border: 1px solid #d1d5db !important;">
          <span class="button-text" style="color: #374151 !important; display: inline !important; visibility: visible !important;">Cancel</span>
        </button>
        <button type="button"
                class="btn btn-save"
                (click)="save()"
                [disabled]="saving || !form.valid || !form.get('name')?.value?.trim()"
                style="background: #3b82f6 !important; color: #ffffff !important; border: none !important;">
          @if (saving) {
            <span class="spinner-border spinner-border-sm me-2"></span>
            <span class="button-text" style="color: #ffffff !important; display: inline !important; visibility: visible !important;">{{ isEdit ? 'Updating...' : 'Saving...' }}</span>
          } @else {
            <span class="button-text" style="color: #ffffff !important; display: inline !important; visibility: visible !important;">{{ isEdit ? 'Update Category' : 'Save Category' }}</span>
          }
        </button>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      border-radius: 8px;
      overflow: hidden;
    }

    /* Force text visibility with ::ng-deep */
    ::ng-deep .mat-mdc-dialog-container {
      h2, span, button, label, .button-text {
        visibility: visible !important;
        display: inline-block !important;
        opacity: 1 !important;
      }
    }

    .dialog-container {
      display: flex;
      flex-direction: column;
      max-height: 85vh;
      background: #ffffff;
      border-radius: 8px;
      overflow: hidden;
    }

    /* Header Styles */
    .dialog-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1.5rem 2rem;
      border-bottom: 1px solid #e5e7eb;
      background: #ffffff;
      flex-shrink: 0;
      min-height: 70px;
    }

    .modal-title {
      font-size: 1.25rem !important;
      font-weight: 600 !important;
      color: #111827 !important;
      margin: 0 !important;
      display: block !important;
      visibility: visible !important;
    }

    .btn-close {
      opacity: 0.4;
      transition: opacity 0.2s ease;
      padding: 0;
      background: none;
      border: none;
    }

    .btn-close:hover {
      opacity: 0.8;
    }

    /* Body Styles */
    .dialog-body {
      flex: 1 1 auto;
      overflow-y: auto;
      overflow-x: hidden;
      padding: 2rem;
      background: #ffffff;
      max-height: calc(85vh - 140px);
    }

    .form-group {
      margin-bottom: 1.25rem;
    }

    .form-label {
      display: block;
      margin-bottom: 0.5rem;
      color: #374151;
      font-size: 0.875rem;
      font-weight: 500;
    }

    .form-control {
      width: 100%;
      padding: 0.625rem 0.875rem;
      font-size: 0.875rem;
      border: 1px solid #d1d5db;
      border-radius: 6px;
      transition: all 0.2s ease;
      background: #ffffff;
    }

    .form-control:hover {
      border-color: #9ca3af;
    }

    .form-control:focus {
      border-color: #3b82f6;
      box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
      outline: none;
    }

    .form-control::placeholder {
      color: #9ca3af;
    }

    textarea.form-control {
      resize: vertical;
      min-height: 100px;
    }

    .form-text {
      display: block;
      margin-top: 0.375rem;
      font-size: 0.75rem;
      color: #6b7280;
    }

    .invalid-feedback {
      display: block;
      margin-top: 0.375rem;
      font-size: 0.75rem;
      color: #ef4444;
    }

    /* Image Upload Section */
    .image-upload-section {
      height: 100%;
    }

    .image-preview {
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      padding: 1rem;
      background: #f9fafb;
      text-align: center;
    }

    .uploaded-image {
      max-width: 100%;
      max-height: 200px;
      object-fit: contain;
      border-radius: 6px;
    }

    /* Status Section */
    .status-section {
      padding: 1rem;
      background: #f9fafb;
      border-radius: 8px;
      border: 1px solid #e5e7eb;
    }

    .form-check-input {
      width: 2.5rem;
      height: 1.25rem;
      cursor: pointer;
    }

    .status-badge {
      display: inline-block;
      padding: 0.25rem 0.75rem;
      font-size: 0.75rem;
      font-weight: 600;
      border-radius: 12px;
      background: #fef2f2;
      color: #991b1b;
    }

    .status-badge.active {
      background: #dcfce7;
      color: #166534;
    }

    /* Footer Styles */
    .dialog-footer {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
      padding: 1.25rem 2rem;
      border-top: 1px solid #e5e7eb;
      background: #f9fafb;
      flex-shrink: 0;
      min-height: 70px;
    }

    .btn {
      padding: 0.625rem 1.25rem !important;
      font-size: 0.875rem !important;
      font-weight: 500 !important;
      border-radius: 6px;
      border: none;
      cursor: pointer;
      transition: all 0.2s ease;
      min-width: 100px;
      display: inline-flex !important;
      align-items: center;
      justify-content: center;
      line-height: 1.5 !important;
      position: relative;
    }

    .btn *,
    .btn span,
    .btn .button-text {
      display: inline !important;
      visibility: visible !important;
      opacity: 1 !important;
      position: relative !important;
      z-index: 1 !important;
    }

    .button-text {
      display: inline-block !important;
      font-size: 0.875rem !important;
      font-weight: 500 !important;
      visibility: visible !important;
      opacity: 1 !important;
      color: inherit !important;
    }

    .btn-cancel,
    .btn-cancel * {
      color: #374151 !important;
    }

    .btn-save,
    .btn-save *,
    .btn-save .button-text,
    .btn-save span {
      color: #ffffff !important;
    }

    .btn-cancel {
      background: #ffffff !important;
      color: #374151 !important;
      border: 1px solid #d1d5db !important;
    }

    .btn-cancel:hover:not(:disabled) {
      background: #f3f4f6 !important;
      border-color: #9ca3af !important;
      color: #1f2937 !important;
    }

    .btn-save {
      background: #3b82f6 !important;
      color: #ffffff !important;
      border: none !important;
    }

    .btn-save span {
      color: #ffffff !important;
      display: inline !important;
      visibility: visible !important;
    }

    .btn-save:hover:not(:disabled) {
      background: #2563eb !important;
      box-shadow: 0 2px 8px rgba(59, 130, 246, 0.3);
      color: #ffffff !important;
    }

    .btn-save:hover:not(:disabled) span {
      color: #ffffff !important;
    }

    .btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .spinner-border {
      width: 0.875rem;
      height: 0.875rem;
      border-width: 0.125rem;
    }

    /* Scrollbar */
    .dialog-body::-webkit-scrollbar {
      width: 6px;
    }

    .dialog-body::-webkit-scrollbar-track {
      background: #f3f4f6;
    }

    .dialog-body::-webkit-scrollbar-thumb {
      background: #d1d5db;
      border-radius: 3px;
    }

    .dialog-body::-webkit-scrollbar-thumb:hover {
      background: #9ca3af;
    }

    /* Responsive */
    @media (max-width: 768px) {
      .row {
        flex-direction: column;
      }

      .col-md-5,
      .col-md-7 {
        max-width: 100%;
      }

      .upload-zone {
        min-height: 200px;
      }
    }
  `]
})
export class CategoryFormDialogComponent {
  private fb = inject(FormBuilder);
  private categoryService = inject(CategoryService);
  private dialogRef = inject(MatDialogRef<CategoryFormDialogComponent>);
  private snackBar = inject(MatSnackBar);
  data = inject<CategoryDto | null>(MAT_DIALOG_DATA);

  form: FormGroup;
  saving = false;
  isEdit = false;

  constructor() {
    this.isEdit = !!this.data;

    this.form = this.fb.group({
      name: [this.data?.name || '', Validators.required],
      slug: [this.data?.slug || ''],
      description: [this.data?.description || ''],
      imageUrl: [this.data?.imageUrl || ''],
      displayOrder: [this.data?.displayOrder || 0],
      isActive: [this.data?.isActive ?? true]
    });

    // Auto-generate slug from name
    this.form.get('name')?.valueChanges.subscribe(name => {
      if (!this.isEdit && name) {
        const slug = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        this.form.patchValue({ slug }, { emitEvent: false });
      }
    });
  }

  save(): void {
    // Validate form
    if (this.form.invalid) {
      this.snackBar.open(
        'Please fill in all required fields',
        'Close',
        { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' }
      );
      return;
    }

    // Trim all string values
    const formValue = this.form.value;
    const categoryData: CategorySaveDto = {
      name: formValue.name?.trim(),
      slug: formValue.slug?.trim() || this.generateSlug(formValue.name),
      description: formValue.description?.trim() || undefined,
      imageUrl: formValue.imageUrl?.trim() || undefined,
      displayOrder: formValue.displayOrder || 0,
      isActive: formValue.isActive ?? true
    };

    // Validate name is not empty after trim
    if (!categoryData.name) {
      this.snackBar.open(
        'Category name cannot be empty',
        'Close',
        { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' }
      );
      return;
    }

    this.saving = true;

    const request = this.isEdit
      ? this.categoryService.update(this.data!.id, categoryData)
      : this.categoryService.create(categoryData);

    request.subscribe({
      next: () => {
        this.snackBar.open(
          `Category ${this.isEdit ? 'updated' : 'created'} successfully`,
          'Close',
          { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' }
        );
        this.dialogRef.close(true);
      },
      error: (error) => {
        this.saving = false;
        const errorMessage = error.error?.message || error.message || `Failed to ${this.isEdit ? 'update' : 'create'} category`;
        this.snackBar.open(
          errorMessage,
          'Close',
          { duration: 5000, horizontalPosition: 'end', verticalPosition: 'top' }
        );
      }
    });
  }

  private generateSlug(name: string): string {
    if (!name) return '';
    return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }

  onImageError(): void {
    this.form.patchValue({ imageUrl: '' });
    this.snackBar.open(
      'Invalid image URL',
      'Close',
      { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' }
    );
  }
}
