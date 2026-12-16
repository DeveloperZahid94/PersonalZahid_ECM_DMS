import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormArray, AbstractControl, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { CategoryService } from '../../../core/services/category.service';
import { ProductTypePresetService } from '../../../core/services/product-type-preset.service';
import { CategoryDto, CategorySaveDto, CategoryVariantType, ProductTypePreset, parseOptionTypes, parseAttributeDefs } from '../../../core/models';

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
          <!-- ===== Basics ===== -->
          <div class="row g-3">
            <div class="col-md-8">
              <label class="form-label">Category Name <span class="text-danger">*</span></label>
              <input type="text"
                     class="form-control"
                     formControlName="name"
                     placeholder="e.g., Dry Fruits, Milk, T-Shirts…"
                     [class.is-invalid]="form.get('name')?.invalid && form.get('name')?.touched">
              @if (form.get('name')?.hasError('required') && form.get('name')?.touched) {
                <div class="invalid-feedback d-block">Category name is required</div>
              }
            </div>
            <div class="col-md-4">
              <label class="form-label">Display Order</label>
              <input type="number" class="form-control" formControlName="displayOrder" min="0" placeholder="0">
            </div>

            <div class="col-md-8">
              <label class="form-label">URL Slug</label>
              <input type="text" class="form-control" formControlName="slug" placeholder="auto-generated from name">
            </div>
            <div class="col-md-4 d-flex align-items-center">
              <div class="form-check form-switch status-switch mt-3">
                <input class="form-check-input" type="checkbox" role="switch" formControlName="isActive" id="isActiveSwitch">
                <label class="form-check-label" for="isActiveSwitch">
                  <span class="status-badge" [class.active]="form.get('isActive')?.value">
                    {{ form.get('isActive')?.value ? 'Active' : 'Inactive' }}
                  </span>
                </label>
              </div>
            </div>

            <div class="col-12">
              <label class="form-label">Description <span class="text-muted fw-normal">(optional)</span></label>
              <textarea class="form-control" formControlName="description" rows="2"
                        placeholder="Short description shown to customers on the category page."></textarea>
            </div>
          </div>

          <!-- ===== What are you selling? (friendly presets) ===== -->
          <div class="builder-section">
            <div class="builder-head">
              <div>
                <h6 class="builder-title">What are you selling?</h6>
                <small class="text-muted">Pick the closest match — we'll set up the options for you. You can fine-tune below.</small>
              </div>
            </div>
            <div class="preset-grid">
              @for (p of presets(); track p.id) {
                <button type="button" class="preset-card" [class.selected]="selectedPreset === p.presetKey" (click)="applyPreset(p.presetKey)">
                  <span class="icon-badge"><i class="bi {{ p.icon }}"></i></span>
                  <span class="preset-title">{{ p.title }}</span>
                  <span class="preset-desc">{{ p.description }}</span>
                  @if (selectedPreset === p.presetKey) {
                    <span class="preset-check"><i class="bi bi-check-lg"></i></span>
                  }
                </button>
              }
            </div>
          </div>

          @if (selectedPreset) {
          <!-- ===== Pricing ===== -->
          <div class="builder-section">
            <div class="builder-head">
              <div>
                <h6 class="builder-title">Pricing</h6>
                <small class="text-muted">How products in this category are priced.</small>
              </div>
            </div>
            <div class="row g-2">
              <div class="col-md-8">
                <select class="form-control" formControlName="pricingMode">
                  <option value="fixed">Fixed price — you type the price</option>
                  <option value="per_measure">Per measure — rate × amount (e.g. ₹/kg)</option>
                </select>
              </div>
              @if (form.get('pricingMode')?.value === 'per_measure') {
                <div class="col-md-4">
                  <select class="form-control" formControlName="unitLabel">
                    <option value="kg">per kg</option>
                    <option value="g">per g</option>
                    <option value="litre">per litre</option>
                    <option value="ml">per ml</option>
                    <option value="piece">per piece</option>
                    <option value="dozen">per dozen</option>
                  </select>
                </div>
              }
            </div>
          </div>

          <!-- ===== Variant dimensions builder ===== -->
          <div class="builder-section">
            <div class="builder-head">
              <div>
                <h6 class="builder-title">Options customers pick</h6>
                <small class="text-muted">e.g. Weight (250g / 500g / 1kg), Size (S / M / L), Colour. Usually the preset already set this up.</small>
              </div>
              <button type="button" class="btn btn-outline-secondary btn-sm" (click)="addDimension()">
                + Add option
              </button>
            </div>

            @if (dimensions.length === 0) {
              <p class="text-muted small mb-0">No options — products in this category have a single price &amp; stock.</p>
            } @else {
              <div formArrayName="dimensions" class="builder-rows">
                <div class="builder-col-head">
                  <span>Option name</span>
                  <span>How customers choose</span>
                  <span>Choices</span>
                  <span>Diff. price</span>
                  <span></span>
                </div>
                @for (dim of dimensions.controls; track $index; let i = $index) {
                  <div [formGroupName]="i" class="builder-row">
                    <input type="text" class="form-control" formControlName="name" placeholder="e.g. Weight">
                    <select class="form-control" formControlName="inputType">
                      <option value="list">Pick from a list</option>
                      <option value="measure">Weight / volume</option>
                      <option value="swatch">Colour swatch</option>
                    </select>
                    <div class="chips-field">
                      @for (chip of chipList(dim.get('presets')); track chip; let ci = $index) {
                        <span class="chip">{{ chip }}<button type="button" (click)="removeChip(dim.get('presets'), ci)" aria-label="Remove">✕</button></span>
                      }
                      <input #dimChip type="text" class="chip-input" placeholder="type & Enter"
                             (keydown)="onChipKeydown($event, dim.get('presets'), dimChip)"
                             (blur)="addChip(dim.get('presets'), dimChip.value); dimChip.value=''">
                    </div>
                    <label class="affects-price" title="Tick if each choice costs a different price">
                      <input type="checkbox" formControlName="affectsPrice">
                    </label>
                    <button type="button" class="btn btn-outline-danger btn-sm" (click)="removeDimension(i)">✕</button>
                  </div>
                }
              </div>
            }
          </div>

          <!-- ===== Attributes builder ===== -->
          <div class="builder-section">
            <div class="builder-head">
              <div>
                <h6 class="builder-title">Extra details <span class="text-muted fw-normal">(optional)</span></h6>
                <small class="text-muted">Info shown on the product page and usable as filters — e.g. Origin, Brand, Organic.</small>
              </div>
              <button type="button" class="btn btn-outline-secondary btn-sm" (click)="addAttribute()">
                + Add detail
              </button>
            </div>

            @if (attributesArr.length === 0) {
              <p class="text-muted small mb-0">No extra details.</p>
            } @else {
              <div formArrayName="attributes" class="builder-rows">
                <div class="builder-col-head attr">
                  <span>Detail name</span>
                  <span>Kind</span>
                  <span>Choices (if Select)</span>
                  <span>Filter</span>
                  <span>Show</span>
                  <span></span>
                </div>
                @for (attr of attributesArr.controls; track $index; let i = $index) {
                  <div [formGroupName]="i" class="builder-row attr">
                    <input type="text" class="form-control" formControlName="name" placeholder="e.g. Origin">
                    <select class="form-control" formControlName="dataType">
                      <option value="text">Text</option>
                      <option value="number">Number</option>
                      <option value="bool">Yes / No</option>
                      <option value="select">Choose one</option>
                    </select>
                    @if (attr.get('dataType')?.value === 'select') {
                      <div class="chips-field">
                        @for (chip of chipList(attr.get('options')); track chip; let ci = $index) {
                          <span class="chip">{{ chip }}<button type="button" (click)="removeChip(attr.get('options'), ci)" aria-label="Remove">✕</button></span>
                        }
                        <input #attrChip type="text" class="chip-input" placeholder="type & Enter"
                               (keydown)="onChipKeydown($event, attr.get('options'), attrChip)"
                               (blur)="addChip(attr.get('options'), attrChip.value); attrChip.value=''">
                      </div>
                    } @else {
                      <span class="text-muted small chips-na">—</span>
                    }
                    <label class="affects-price" title="Let customers filter by this">
                      <input type="checkbox" formControlName="filterable">
                    </label>
                    <label class="affects-price" title="Show on the product page">
                      <input type="checkbox" formControlName="showOnStorefront">
                    </label>
                    <button type="button" class="btn btn-outline-danger btn-sm" (click)="removeAttribute(i)">✕</button>
                  </div>
                }
              </div>
            }
          </div>
          }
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
                style="background: linear-gradient(180deg, var(--adm-accent-lit), var(--adm-accent)) !important; color: #ffffff !important; border: none !important;">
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

    /* Keep dialog text visible (Material theming quirk) WITHOUT forcing display —
       forcing display:inline-block broke flex layouts like the preset cards. */
    ::ng-deep .mat-mdc-dialog-container {
      h2, span, button, label, .button-text {
        visibility: visible !important;
        opacity: 1 !important;
      }
      /* Only the footer button labels need the explicit display. */
      .button-text { display: inline-block !important; }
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
      border-bottom: 1px solid var(--adm-line);
      background: #ffffff;
      flex-shrink: 0;
      min-height: 70px;
    }

    .modal-title {
      font-size: 1.25rem !important;
      font-weight: 600 !important;
      color: var(--adm-ink) !important;
      margin: 0 !important;
      display: block !important;
      visibility: visible !important;
    }

    .btn-close {
      opacity: 0.4;
      transition: opacity 0.2s ease;
      padding: 0;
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
      color: var(--adm-ink-2);
      font-size: 0.875rem;
      font-weight: 500;
    }

    .form-control {
      width: 100%;
      padding: 0.625rem 0.875rem;
      font-size: 0.875rem;
      border: 1px solid var(--adm-line-strong);
      border-radius: 6px;
      transition: all 0.2s ease;
      background: #ffffff;
    }

    .form-control:hover {
      border-color: var(--adm-line-strong);
    }

    .form-control:focus {
      border-color: var(--adm-accent);
      box-shadow: 0 0 0 3px rgba(var(--adm-accent-rgb), 0.1);
      outline: none;
    }

    .form-control::placeholder {
      color: var(--adm-faint);
    }

    textarea.form-control {
      resize: vertical;
      min-height: 100px;
    }

    .form-text {
      display: block;
      margin-top: 0.375rem;
      font-size: 0.75rem;
      color: var(--adm-muted);
    }

    .invalid-feedback {
      display: block;
      margin-top: 0.375rem;
      font-size: 0.75rem;
      color: #ef4444;
    }

    /* Config builder */
    .builder-section {
      margin-top: 1.5rem;
      padding-top: 1.25rem;
      border-top: 1px solid var(--adm-line);
    }
    .builder-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 1rem;
      margin-bottom: 0.75rem;
    }
    .builder-title {
      font-size: 0.9375rem;
      font-weight: 600;
      color: var(--adm-ink);
      margin: 0 0 0.125rem;
    }
    .builder-rows {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .builder-row,
    .builder-col-head {
      display: grid;
      grid-template-columns: 1.3fr 1.2fr 1.6fr 68px 32px;
      gap: 0.5rem;
      align-items: center;
    }
    .builder-row.attr,
    .builder-col-head.attr {
      grid-template-columns: 1.3fr 1.2fr 1.6fr 52px 52px 32px;
    }
    .builder-col-head {
      font-size: 0.6875rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--adm-faint);
      font-weight: 600;
      padding: 0 0.125rem 0.125rem;
    }
    .builder-col-head span:nth-child(n+4) { text-align: center; }
    .builder-row .affects-price {
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0;
    }
    .builder-row .affects-price input { width: 1.05rem; height: 1.05rem; cursor: pointer; }

    /* Chip / tag input */
    .chips-field {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.25rem;
      min-height: 38px;
      padding: 0.25rem 0.4rem;
      border: 1px solid var(--adm-line-strong);
      border-radius: 6px;
      background: #fff;
    }
    .chips-field:focus-within {
      border-color: var(--adm-accent);
      box-shadow: 0 0 0 3px rgba(var(--adm-accent-rgb), 0.1);
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
      padding: 0.125rem 0.25rem 0.125rem 0.5rem;
      background: var(--adm-accent-soft);
      color: #3730a3;
      border: 1px solid var(--adm-accent-soft);
      border-radius: 999px;
      font-size: 0.75rem;
      font-weight: 600;
      white-space: nowrap;
    }
    .chip button {
      border: none;
      background: transparent;
      color: var(--adm-accent);
      cursor: pointer;
      font-size: 0.7rem;
      line-height: 1;
      padding: 0.1rem 0.2rem;
      border-radius: 50%;
    }
    .chip button:hover { background: rgba(var(--adm-accent-rgb), 0.15); color: #3730a3; }
    .chip-input {
      flex: 1 1 70px;
      min-width: 70px;
      border: none;
      outline: none;
      font-size: 0.8125rem;
      padding: 0.2rem;
      background: transparent;
    }
    .chips-na { padding-left: 0.25rem; }

    /* Preset picker */
    .preset-grid {
      display: grid;
      /* Fixed 4 per row — a lone card keeps its cell size instead of stretching. */
      grid-template-columns: repeat(4, 1fr);
      gap: 0.625rem;
    }
    @media (max-width: 768px) {
      .preset-grid { grid-template-columns: repeat(2, 1fr); }
    }
    @media (max-width: 420px) {
      .preset-grid { grid-template-columns: 1fr; }
    }
    .preset-card {
      position: relative;
      /* !important overrides a global dialog rule that forces buttons to inline-block */
      display: flex !important;
      flex-direction: column;
      align-items: flex-start;
      gap: 0.55rem;
      text-align: left;
      padding: 1.1rem 1rem;
      min-height: 138px;
      border: 1.5px solid var(--adm-line);
      border-radius: 14px;
      background: #fff;
      cursor: pointer;
      transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease, background 0.18s ease;
    }
    .preset-card:hover {
      border-color: #bfdbfe;
      box-shadow: 0 8px 20px rgba(2, 6, 23, 0.09);
      transform: translateY(-3px);
    }
    .preset-card .icon-badge {
      width: 42px; height: 42px;
      display: flex !important; align-items: center; justify-content: center;
      border-radius: 11px;
      background: var(--adm-accent-soft); color: var(--adm-accent);
      font-size: 1.2rem;
      transition: transform 0.18s ease, background 0.18s ease, color 0.18s ease;
    }
    .preset-card:hover .icon-badge { transform: scale(1.06); }
    .preset-title { font-weight: 700; font-size: 0.9rem; color: var(--adm-ink); }
    .preset-desc { font-size: 0.75rem; color: var(--adm-muted); line-height: 1.35; }

    .preset-card.selected {
      border-color: var(--adm-accent);
      background: linear-gradient(180deg, var(--adm-accent-soft) 0%, #ffffff 70%);
      box-shadow: 0 0 0 3px rgba(var(--adm-accent-rgb), 0.18);
    }
    .preset-card.selected .icon-badge {
      background: linear-gradient(165deg, var(--adm-accent-lit), var(--adm-accent));
      color: #fff;
    }
    .preset-card .preset-check {
      position: absolute;
      top: 0.6rem; right: 0.6rem;
      width: 20px; height: 20px;
      display: flex !important; align-items: center; justify-content: center;
      background: var(--adm-accent); color: #fff;
      border-radius: 50%;
      font-size: 0.7rem;
      box-shadow: 0 2px 5px rgba(var(--adm-accent-rgb), 0.4);
    }

    @media (max-width: 768px) {
      .builder-row, .builder-row.attr { grid-template-columns: 1fr; }
      .builder-col-head { display: none; }
    }

    /* Image Upload Section */
    .image-upload-section {
      height: 100%;
    }

    .image-preview {
      border: 1px solid var(--adm-line);
      border-radius: 8px;
      padding: 1rem;
      background: var(--adm-surface-2);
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
      border: 1px solid var(--adm-line);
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
      border-top: 1px solid var(--adm-line);
      background: var(--adm-surface-2);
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
      color: var(--adm-ink-2) !important;
    }

    .btn-save,
    .btn-save *,
    .btn-save .button-text,
    .btn-save span {
      color: #ffffff !important;
    }

    .btn-cancel {
      background: #ffffff !important;
      color: var(--adm-ink-2) !important;
      border: 1px solid var(--adm-line-strong) !important;
    }

    .btn-cancel:hover:not(:disabled) {
      background: var(--adm-surface-3) !important;
      border-color: var(--adm-line-strong) !important;
      color: var(--adm-ink) !important;
    }

    .btn-save {
      background: var(--adm-accent) !important;
      color: #ffffff !important;
      border: none !important;
    }

    .btn-save span {
      color: #ffffff !important;
      display: inline !important;
      visibility: visible !important;
    }

    .btn-save:hover:not(:disabled) {
      background: var(--adm-accent-strong) !important;
      box-shadow: 0 2px 8px rgba(var(--adm-accent-rgb), 0.3);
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
      background: var(--adm-surface-3);
    }

    .dialog-body::-webkit-scrollbar-thumb {
      background: var(--adm-line-strong);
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
  private presetService = inject(ProductTypePresetService);
  private dialogRef = inject(MatDialogRef<CategoryFormDialogComponent>);
  private snackBar = inject(MatSnackBar);
  data = inject<CategoryDto | null>(MAT_DIALOG_DATA);

  form: FormGroup;
  saving = false;
  isEdit = false;

  /** Which preset the admin picked (presetKey or 'custom'); gates the builder. */
  selectedPreset = '';

  /** SuperAdmin-managed presets, loaded from the API. ('Custom' is UI-only.) */
  presets = signal<ProductTypePreset[]>([]);

  constructor() {
    this.isEdit = !!this.data;

    this.form = this.fb.group({
      name: [this.data?.name || '', Validators.required],
      slug: [this.data?.slug || ''],
      description: [this.data?.description || ''],
      pricingMode: [this.data?.pricingMode || 'fixed'],
      unitLabel: [this.data?.unitLabel || 'kg'],
      dimensions: this.fb.array([]),
      attributes: this.fb.array([]),
      displayOrder: [this.data?.displayOrder || 0],
      isActive: [this.data?.isActive ?? true]
    });

    // Populate the builder from the saved config (edit mode).
    parseOptionTypes(this.data?.optionTypes).forEach(d => this.dimensions.push(this.newDimension(d)));
    parseAttributeDefs(this.data?.attributes).forEach(a => this.attributesArr.push(this.newAttribute(a)));

    // When editing, the details are already configured, so show the builder.
    if (this.isEdit) this.selectedPreset = 'custom';

    // Load the SuperAdmin-managed presets for the "What are you selling?" cards.
    this.presetService.getAll().subscribe({
      next: res => {
        if (res.success) {
          this.presets.set(res.data);
          // If there's only one option, pre-select it so the admin can go straight in.
          if (!this.isEdit && res.data.length === 1) {
            this.applyPreset(res.data[0].presetKey);
          }
        }
      },
      error: () => this.presets.set([])
    });

    // Auto-generate slug from name
    this.form.get('name')?.valueChanges.subscribe(name => {
      if (!this.isEdit && name) {
        const slug = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        this.form.patchValue({ slug }, { emitEvent: false });
      }
    });
  }

  get dimensions(): FormArray { return this.form.get('dimensions') as FormArray; }
  get attributesArr(): FormArray { return this.form.get('attributes') as FormArray; }

  private newDimension(d?: any): FormGroup {
    return this.fb.group({
      name: [d?.name || '', Validators.required],
      inputType: [d?.inputType || 'list'],
      presets: [(d?.presets || []).join(', ')],
      affectsPrice: [d?.affectsPrice ?? false]
    });
  }
  addDimension(): void { this.dimensions.push(this.newDimension()); }
  removeDimension(i: number): void { this.dimensions.removeAt(i); }

  /** Apply a SuperAdmin-managed preset: fills pricing + variant options + attributes
   *  from its config so the admin rarely needs the advanced fields.
   *  'custom' just reveals the builder unchanged. */
  applyPreset(key: string): void {
    this.selectedPreset = key;
    if (key === 'custom') return;

    const preset = this.presets().find(p => p.presetKey === key);
    if (!preset) return;

    this.form.patchValue({
      pricingMode: preset.pricingMode || 'fixed',
      unitLabel: preset.unitLabel || 'kg'
    });

    // Rebuild the variant-options builder from the preset.
    while (this.dimensions.length) this.dimensions.removeAt(0);
    parseOptionTypes(preset.optionTypes).forEach(d => this.dimensions.push(this.newDimension(d)));

    // Rebuild the attributes builder from the preset.
    while (this.attributesArr.length) this.attributesArr.removeAt(0);
    parseAttributeDefs(preset.attributes).forEach(a => this.attributesArr.push(this.newAttribute(a)));
  }

  private newAttribute(a?: any): FormGroup {
    return this.fb.group({
      name: [a?.name || '', Validators.required],
      dataType: [a?.dataType || 'text'],
      options: [(a?.options || []).join(', ')],
      filterable: [a?.filterable ?? false],
      showOnStorefront: [a?.showOnStorefront ?? true]
    });
  }
  addAttribute(): void { this.attributesArr.push(this.newAttribute()); }
  removeAttribute(i: number): void { this.attributesArr.removeAt(i); }

  // ---- Chip/tag input for the comma-separated "choices" fields ----
  /** Parse a control's comma-joined value into a chip list. */
  chipList(ctrl: AbstractControl | null): string[] {
    return String(ctrl?.value || '').split(',').map(s => s.trim()).filter(Boolean);
  }
  /** Add a chip (ignores empties/dupes) and write back as a comma-joined string. */
  addChip(ctrl: AbstractControl | null, value: string): void {
    if (!ctrl) return;
    const v = (value || '').trim();
    if (!v) return;
    const list = this.chipList(ctrl);
    if (!list.some(x => x.toLowerCase() === v.toLowerCase())) list.push(v);
    ctrl.setValue(list.join(', '));
  }
  removeChip(ctrl: AbstractControl | null, index: number): void {
    if (!ctrl) return;
    const list = this.chipList(ctrl);
    list.splice(index, 1);
    ctrl.setValue(list.join(', '));
  }
  /** Commit the chip on Enter or comma. */
  onChipKeydown(event: KeyboardEvent, ctrl: AbstractControl | null, input: HTMLInputElement): void {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      this.addChip(ctrl, input.value);
      input.value = '';
    } else if (event.key === 'Backspace' && !input.value) {
      // Backspace on an empty box removes the last chip (familiar tag-input behaviour).
      const list = this.chipList(ctrl);
      if (list.length) this.removeChip(ctrl, list.length - 1);
    }
  }

  /** Legacy coarse hint kept in sync for any code still reading variantType. */
  private deriveVariantType(pricingMode: string, dims: any[]): CategoryVariantType {
    if (pricingMode === 'per_measure') return 'weight';
    if (dims.some(d => d.inputType === 'swatch')) return 'apparel';
    return dims.length > 0 ? 'apparel' : 'simple';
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

    // Serialize the builder into the config the API expects.
    const dimensions = (formValue.dimensions || []).map((d: any) => ({
      name: (d.name || '').trim(),
      inputType: d.inputType,
      presets: (d.presets || '').split(',').map((s: string) => s.trim()).filter(Boolean),
      affectsPrice: !!d.affectsPrice
    })).filter((d: any) => d.name);
    const attributes = (formValue.attributes || []).map((a: any) => ({
      name: (a.name || '').trim(),
      dataType: a.dataType,
      options: (a.options || '').split(',').map((s: string) => s.trim()).filter(Boolean),
      filterable: !!a.filterable,
      showOnStorefront: !!a.showOnStorefront
    })).filter((a: any) => a.name);

    const categoryData: CategorySaveDto = {
      name: formValue.name?.trim(),
      slug: formValue.slug?.trim() || this.generateSlug(formValue.name),
      description: formValue.description?.trim() || undefined,
      pricingMode: formValue.pricingMode || 'fixed',
      unitLabel: formValue.pricingMode === 'per_measure' ? (formValue.unitLabel || 'kg') : undefined,
      optionTypes: JSON.stringify(dimensions),
      attributes: JSON.stringify(attributes),
      variantType: this.deriveVariantType(formValue.pricingMode, dimensions),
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
}
