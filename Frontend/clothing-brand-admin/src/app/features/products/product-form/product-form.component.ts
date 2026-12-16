import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormControl, FormArray, UntypedFormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatStepperModule } from '@angular/material/stepper';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { ProductService } from '../../../core/services/product.service';
import { CategoryService } from '../../../core/services/category.service';
import { TaxClassService } from '../../../core/services/tax-class.service';
import { SizeChartService } from '../../../core/services/size-chart.service';
import { SizeChartSummary } from '../../../core/models/size-chart.model';
import { UploadService } from '../../../core/services/upload.service';
import { ProductDto, ProductSaveDto, ProductImageSaveDto, ProductColorSaveDto, ProductSizeSaveDto, CategoryDto, CategoryVariantType, CategoryOptionType, CategoryAttributeDef, parseOptionTypes, parseAttributeDefs, TaxClassDto, PromoCode, PromoCodeSave } from '../../../core/models';
import { PromoCodeService } from '../../../core/services/promo-code.service';
import { ThemeService } from '../../../core/services/theme.service';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-product-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    MatSnackBarModule,
    MatStepperModule,
    MatProgressBarModule,
    DragDropModule
  ],
  template: `
    <div class="container-fluid" style="max-width: 1000px;">
      <!-- Page Header -->
      <div class="d-flex align-items-center mb-4">
        <a routerLink="/products" class="btn btn-link text-dark p-0 me-3">
          <i class="bi bi-arrow-left fs-5"></i>
        </a>
        <div>
          <h1 class="h3 fw-bold text-dark mb-1">{{ isEdit ? 'Edit Product' : 'Create New Product' }}</h1>
          <p class="text-muted mb-0">{{ isEdit ? 'Update product details' : 'Add a new product to your store' }}</p>
        </div>
      </div>

      @if (loading()) {
        <div class="d-flex justify-content-center align-items-center py-5">
          <div class="spinner-border text-primary" role="status">
            <span class="visually-hidden">Loading...</span>
          </div>
        </div>
      } @else {
        <!-- Stepper -->
        <mat-stepper #stepper class="modern-stepper">
          <!-- Step 1: Basic Info -->
          <mat-step [editable]="true">
            <ng-template matStepLabel>Basic</ng-template>
            <div class="step-content">
              <div class="card border-0 shadow-sm">
                <div class="card-body p-4">
                  <h5 class="fw-semibold mb-4">
                    <i class="bi bi-info-circle me-2 text-primary"></i>
                    Product Details
                  </h5>
                  <form [formGroup]="basicInfoForm">
                    <div class="row g-3">
                      <div class="col-12">
                        <label class="form-label fw-medium">Product Name <span class="text-danger">*</span></label>
                        <input type="text"
                               class="form-control form-control-lg"
                               formControlName="name"
                               placeholder="e.g., Premium Kashmiri Almonds (Mamra)"
                               [class.is-invalid]="basicInfoForm.get('name')?.invalid && basicInfoForm.get('name')?.touched">
                        @if (basicInfoForm.get('name')?.hasError('required') && basicInfoForm.get('name')?.touched) {
                          <div class="invalid-feedback">Product name is required</div>
                        }
                      </div>

                      <div class="col-md-6">
                        <label class="form-label fw-medium">SKU <span class="text-danger">*</span></label>
                        <input type="text"
                               class="form-control"
                               formControlName="sku"
                               placeholder="e.g., ALM-500"
                               [class.is-invalid]="basicInfoForm.get('sku')?.invalid && basicInfoForm.get('sku')?.touched">
                        @if (basicInfoForm.get('sku')?.hasError('required') && basicInfoForm.get('sku')?.touched) {
                          <div class="invalid-feedback">SKU is required</div>
                        }
                      </div>

                      <div class="col-md-6">
                        <label class="form-label fw-medium">Category <span class="text-danger">*</span></label>
                        <select class="form-select"
                                formControlName="categoryId"
                                [class.is-invalid]="basicInfoForm.get('categoryId')?.invalid && basicInfoForm.get('categoryId')?.touched">
                          <option value="">Select a category</option>
                          @for (category of categories(); track category.id) {
                            <option [value]="category.id">{{ category.name }}</option>
                          }
                        </select>
                        @if (basicInfoForm.get('categoryId')?.hasError('required') && basicInfoForm.get('categoryId')?.touched) {
                          <div class="invalid-feedback">Category is required</div>
                        }
                      </div>

                      <div class="col-12">
                        <label class="form-label fw-medium">Short Description</label>
                        <input type="text"
                               class="form-control"
                               formControlName="shortDescription"
                               placeholder="Brief product description (max 200 characters)"
                               maxlength="200">
                      </div>

                      <div class="col-12">
                        <label class="form-label fw-medium">Full Description</label>
                        <textarea class="form-control"
                                  formControlName="description"
                                  rows="4"
                                  placeholder="Detailed product description"></textarea>
                      </div>
                    </div>
                  </form>
                </div>
              </div>
              <div class="d-flex justify-content-end gap-2 mt-4">
                <button type="button" class="btn btn-primary px-4" matStepperNext>
                  Next <i class="bi bi-arrow-right ms-2"></i>
                </button>
              </div>
            </div>
          </mat-step>

          <!-- Step 3: Pricing & Variants (fields adapt to the category's product type) -->
          <mat-step [editable]="true">
            <ng-template matStepLabel>Pricing & Variants</ng-template>
            <div class="step-content">
              <!-- Product-type indicator (driven by the selected category) -->
              <div class="alert alert-light border d-flex align-items-center gap-2 mb-4">
                <i class="bi bi-info-circle text-primary"></i>
                <span>
                  These fields match this category's product type:
                  <strong>{{ variantTypeLabel() }}</strong>.
                  @if (!basicInfoForm.get('categoryId')?.value) {
                    <em>Pick a category on the Basic step first.</em>
                  } @else {
                    Change it in Categories if it's wrong.
                  }
                </span>
              </div>

              <!-- Variant dimension → the ProductSizes table (generic, from category config) -->
              @if (hasSizeDimension()) {
              <div class="card border-0 shadow-sm mb-4">
                <div class="card-body p-4">
                  <div class="d-flex justify-content-between align-items-center mb-2">
                    <h5 class="fw-semibold mb-0">
                      <i class="bi bi-box-seam me-2 text-primary"></i>
                      {{ sizeDimensionName() }} options
                    </h5>
                    <div class="d-flex gap-2">
                      @if (sizeDimensionPresets().length > 0) {
                        <button type="button" class="btn btn-outline-secondary btn-sm" (click)="addCommonSizes()">
                          <i class="bi bi-lightning me-1"></i>Add presets
                        </button>
                      }
                      <button type="button" class="btn btn-outline-primary btn-sm" (click)="addSize()">
                        <i class="bi bi-plus-lg me-1"></i>Add {{ sizeDimensionName() }}
                      </button>
                    </div>
                  </div>
                  <p class="text-muted small mb-4">
                    The {{ sizeDimensionName() }} values this product comes in. Leave empty for a single option.
                  </p>

                  <form [formGroup]="variantsForm">
                    @if (isPerMeasure()) {
                      <div class="price-per-kg-box mb-4">
                        <label class="form-label fw-medium mb-1">
                          <i class="bi bi-cash-coin me-1 text-primary"></i>Price per {{ unitLabel() }} (₹)
                        </label>
                        <div class="input-group" style="max-width: 280px;">
                          <span class="input-group-text">₹</span>
                          <input type="number" class="form-control" formControlName="pricePerKg"
                                 min="0" step="0.01" placeholder="e.g. 900" (input)="recalcPackPrices()">
                          <span class="input-group-text">/ {{ unitLabel() }}</span>
                        </div>
                        <div class="form-text">
                          Each row's price is auto-calculated from this rate and its measure.
                        </div>
                      </div>
                    }

                    @if (sizesArray.controls.length === 0) {
                      <div class="empty-variant-state text-center py-4">
                        <i class="bi bi-box-seam fs-1 text-muted d-block mb-2"></i>
                        <p class="text-muted mb-2">No {{ sizeDimensionName() }} values yet</p>
                        <div class="d-flex gap-2 justify-content-center">
                          @if (sizeDimensionPresets().length > 0) {
                            <button type="button" class="btn btn-primary btn-sm" (click)="addCommonSizes()">
                              <i class="bi bi-lightning me-1"></i>Add presets
                            </button>
                          }
                          <button type="button" class="btn btn-outline-primary btn-sm" (click)="addSize()">
                            <i class="bi bi-plus-lg me-1"></i>Add {{ sizeDimensionName() }}
                          </button>
                        </div>
                      </div>
                    } @else {
                      <div formArrayName="sizes" class="size-rows" [class.apparel]="!sizeRowsPriced()">
                        <div class="size-row-head text-muted small fw-medium" [class.apparel]="!sizeRowsPriced()">
                          <span>{{ sizeDimensionName() }}</span>
                          @if (sizeRowsPriced()) { <span>Price</span> }
                          <span>Qty in stock</span>
                          <span></span>
                        </div>
                        @for (size of sizesArray.controls; track $index; let i = $index) {
                          <div [formGroupName]="i" class="size-row" [class.apparel]="!sizeRowsPriced()">
                            <input type="text" class="form-control" formControlName="name"
                                   [placeholder]="sizeDimensionName()" (input)="recalcPackPrices()"
                                   [class.is-invalid]="size.get('name')?.invalid && size.get('name')?.touched">
                            @if (sizeRowsPriced()) {
                              <div class="input-group pack-price">
                                <span class="input-group-text">₹</span>
                                <input type="number" class="form-control" formControlName="price" min="0" step="0.01" placeholder="0.00"
                                       [readonly]="isPerMeasure() && (variantsForm.get('pricePerKg')?.value || 0) > 0"
                                       [title]="isPerMeasure() ? 'Auto-calculated from the rate above' : 'Price for this option'">
                              </div>
                            }
                            <input type="number" class="form-control" formControlName="stock" min="0" placeholder="0"
                                   (input)="onSizeStockChange(i)"
                                   [class.is-invalid]="size.get('stock')?.invalid && size.get('stock')?.touched">
                            <button type="button" class="btn btn-outline-danger btn-sm size-remove-btn" (click)="removeSize(i)">
                              <i class="bi bi-x-lg"></i>
                            </button>
                          </div>
                        }

                        <div class="size-alloc mt-3">
                          @if (sizeRowsPriced()) {
                            <span>Base price (cheapest): <strong>₹{{ cheapestPackPrice() | number:'1.2-2' }}</strong></span>
                          }
                          <span>Total stock: <strong>{{ getSizesTotalStock() }}</strong></span>
                        </div>
                        <div class="form-text mt-1">
                          <i class="bi bi-info-circle"></i>
                          @if (sizeRowsPriced()) {
                            Price and total stock come from the rows above.
                          } @else {
                            Every {{ sizeDimensionName() }} uses the base Price below; total stock = sum of rows.
                          }
                        </div>
                      </div>
                    }
                  </form>
                </div>
              </div>
              }

              <!-- Color swatch dimension → ProductColors -->
              @if (showColors()) {
                <!-- Colors -->
                <div class="card border-0 shadow-sm mb-4">
                  <div class="card-body p-4">
                    <div class="d-flex justify-content-between align-items-center mb-4">
                      <h5 class="fw-semibold mb-0">
                        <i class="bi bi-palette me-2 text-primary"></i>
                        Available Colors
                      </h5>
                      <button type="button" class="btn btn-outline-primary btn-sm" (click)="addColor()">
                        <i class="bi bi-plus-lg me-1"></i>Add Color
                      </button>
                    </div>
                    <form [formGroup]="variantsForm">
                      @if (colorsArray.controls.length === 0) {
                        <div class="empty-variant-state text-center py-4">
                          <i class="bi bi-palette fs-1 text-muted d-block mb-2"></i>
                          <p class="text-muted mb-2">No colors added yet</p>
                          <button type="button" class="btn btn-primary btn-sm" (click)="addColor()">
                            <i class="bi bi-plus-lg me-1"></i>Add First Color
                          </button>
                        </div>
                      } @else {
                        <div formArrayName="colors" class="variant-list">
                          @for (color of colorsArray.controls; track $index; let i = $index) {
                            <div [formGroupName]="i" class="variant-item">
                              <div class="variant-item-content">
                                <div class="color-preview-wrapper" (click)="openColorPicker(i)">
                                  <input type="color"
                                         class="color-input"
                                         formControlName="colorCode"
                                         [id]="'colorPicker-' + i"
                                         (input)="onColorChange($event, i)">
                                  <div class="color-preview"
                                       [style.background-color]="color.get('colorCode')?.value || '#000000'">
                                    <i class="bi bi-palette color-picker-icon"></i>
                                  </div>
                                </div>
                                <div class="flex-grow-1">
                                  <input type="text"
                                         class="form-control"
                                         formControlName="name"
                                         placeholder="Color name (e.g., Navy Blue)"
                                         [class.is-invalid]="color.get('name')?.invalid && color.get('name')?.touched">
                                </div>
                                <div class="color-code-display">
                                  <small class="text-muted">{{ color.get('colorCode')?.value || '#000000' }}</small>
                                </div>
                                <button type="button"
                                        class="btn btn-sm btn-outline-danger"
                                        (click)="removeColor(i)">
                                  <i class="bi bi-trash"></i>
                                </button>
                              </div>
                            </div>
                          }
                        </div>
                      }
                    </form>
                  </div>
                </div>

              }

              <!-- Size Chart (apparel-style categories) -->
              @if (showSizeChart()) {
                <div class="card border-0 shadow-sm mb-4">
                  <div class="card-body p-4">
                    <div class="d-flex justify-content-between align-items-center mb-3">
                      <h5 class="fw-semibold mb-0">
                        <i class="bi bi-rulers me-2 text-primary"></i>
                        Size Chart
                      </h5>
                      <a routerLink="/size-charts" target="_blank" class="text-decoration-none small">
                        <i class="bi bi-box-arrow-up-right me-1"></i> Manage charts
                      </a>
                    </div>
                    <form [formGroup]="variantsForm">
                      <select class="form-select form-select-lg" formControlName="sizeChartId">
                        <option [ngValue]="null">— No size chart —</option>
                        @for (chart of sizeCharts(); track chart.id) {
                          <option [ngValue]="chart.id">
                            {{ chart.name }} ({{ chart.rowCount }} size{{ chart.rowCount === 1 ? '' : 's' }} · {{ chart.unit }})
                          </option>
                        }
                      </select>
                      <div class="form-text">
                        Customers see a <strong>Size Guide</strong> button on the product page. Leave blank to hide it.
                      </div>
                    </form>
                  </div>
                </div>
              }

              <!-- Custom attributes (defined on the category) -->
              @if (attributeDefs().length > 0) {
                <div class="card border-0 shadow-sm mb-4">
                  <div class="card-body p-4">
                    <h5 class="fw-semibold mb-4">
                      <i class="bi bi-list-check me-2 text-primary"></i>
                      Details
                    </h5>
                    <form [formGroup]="attributeValuesForm">
                      <div class="row g-3">
                        @for (def of attributeDefs(); track def.name) {
                          <div class="col-md-6">
                            <label class="form-label fw-medium">{{ def.name }}</label>
                            @switch (def.dataType) {
                              @case ('bool') {
                                <div class="form-check form-switch">
                                  <input class="form-check-input" type="checkbox" [formControlName]="def.name" [id]="'attr-' + def.name">
                                  <label class="form-check-label" [for]="'attr-' + def.name">Yes</label>
                                </div>
                              }
                              @case ('number') {
                                <input type="number" class="form-control" [formControlName]="def.name" placeholder="0">
                              }
                              @case ('select') {
                                <select class="form-select" [formControlName]="def.name">
                                  <option value="">— Select —</option>
                                  @for (opt of def.options; track opt) { <option [value]="opt">{{ opt }}</option> }
                                </select>
                              }
                              @default {
                                <input type="text" class="form-control" [formControlName]="def.name" [placeholder]="def.name">
                              }
                            }
                          </div>
                        }
                      </div>
                    </form>
                  </div>
                </div>
              }

              <!-- Base Price / Stock: shown per the product type -->
              @if (showBasePrice() || showBaseStock()) {
                <div class="card border-0 shadow-sm mt-4">
                  <div class="card-body p-4">
                    <h5 class="fw-semibold mb-4">
                      <i class="bi bi-currency-rupee me-2 text-primary"></i>
                      Price &amp; Stock
                    </h5>
                    <form [formGroup]="pricingForm">
                      <div class="row g-3">
                        @if (showBasePrice()) {
                          <div class="col-md-6">
                            <label class="form-label fw-medium">Price <span class="text-danger">*</span></label>
                            <div class="input-group input-group-lg">
                              <span class="input-group-text">₹</span>
                              <input type="number"
                                     class="form-control"
                                     formControlName="price"
                                     min="0"
                                     step="0.01"
                                     placeholder="0.00"
                                     [class.is-invalid]="pricingForm.get('price')?.invalid && pricingForm.get('price')?.touched">
                            </div>
                            <div class="form-text">
                              @if (hasSizeDimension()) {
                                Price per item — every {{ sizeDimensionName() }} uses this.
                              } @else {
                                Price for this product sold as a single unit.
                              }
                            </div>
                          </div>
                        }
                        @if (showBaseStock()) {
                          <div class="col-md-6">
                            <label class="form-label fw-medium">Stock Quantity <span class="text-danger">*</span></label>
                            <input type="number"
                                   class="form-control form-control-lg"
                                   formControlName="stockQuantity"
                                   min="0"
                                   placeholder="0"
                                   [class.is-invalid]="pricingForm.get('stockQuantity')?.invalid && pricingForm.get('stockQuantity')?.touched">
                            <div class="form-text">Total inventory available.</div>
                          </div>
                        }
                      </div>
                    </form>
                  </div>
                </div>
              }

              <!-- Discount reference + low-stock alert (applies to all product types) -->
              <div class="card border-0 shadow-sm mt-4">
                <div class="card-body p-4">
                  <h5 class="fw-semibold mb-4">
                    <i class="bi bi-tags me-2 text-primary"></i>
                    Discount & Stock Alert
                  </h5>
                  <form [formGroup]="pricingForm">
                    <div class="row g-3">
                      <div class="col-md-6">
                        <label class="form-label fw-medium">Compare at Price</label>
                        <div class="input-group input-group-lg">
                          <span class="input-group-text">₹</span>
                          <input type="number"
                                 class="form-control"
                                 formControlName="compareAtPrice"
                                 min="0"
                                 step="0.01"
                                 placeholder="0.00">
                        </div>
                        <div class="form-text">Original price shown struck-through to highlight a discount.</div>
                      </div>
                      <div class="col-md-6">
                        <label class="form-label fw-medium">Low Stock Alert</label>
                        <input type="number"
                               class="form-control form-control-lg"
                               formControlName="lowStockThreshold"
                               min="0"
                               placeholder="10">
                        <div class="form-text">Alert when stock falls below this number.</div>
                      </div>
                    </div>
                  </form>
                </div>
              </div>

              <!-- Tax Settings -->
              <div class="card border-0 shadow-sm mt-4">
                <div class="card-body p-4">
                  <h5 class="fw-semibold mb-4">
                    <i class="bi bi-percent me-2 text-primary"></i>
                    Tax Settings
                  </h5>
                  <form [formGroup]="pricingForm">
                    <div class="row g-3">
                      <div class="col-12">
                        <label class="tax-switch">
                          <input type="checkbox" formControlName="isTaxable">
                          <span class="tax-slider"></span>
                          <span class="tax-switch-text fw-medium">
                            Charge tax on this product
                            <small class="d-block text-muted fw-normal mt-1">
                              When off, no GST is added at checkout regardless of the assigned tax class.
                            </small>
                          </span>
                        </label>
                      </div>

                      <!-- Tax Class + HSN: dimmed when tax is turned off -->
                      <div class="col-12 tax-fields" [class.tax-off]="!pricingForm.get('isTaxable')?.value">
                        <div class="row g-3">
                          <div class="col-md-6">
                            <div class="d-flex justify-content-between align-items-center mb-1">
                              <label class="form-label fw-medium mb-0">Tax Class</label>
                              <a routerLink="/tax-classes" target="_blank" class="small text-decoration-none">
                                <i class="bi bi-box-arrow-up-right me-1"></i>Manage
                              </a>
                            </div>
                            <select class="form-select form-select-lg" formControlName="taxClassId">
                              <option [ngValue]="null">— No tax class —</option>
                              @for (tc of taxClasses(); track tc.id) {
                                <option [ngValue]="tc.id">{{ tc.name }} ({{ tc.ratePercent }}%)</option>
                              }
                            </select>
                            @if (taxClasses().length === 0) {
                              <div class="form-text">
                                No tax classes yet — <a routerLink="/tax-classes" target="_blank">create one</a> to charge GST.
                              </div>
                            } @else if (pricingForm.get('isTaxable')?.value && !pricingForm.get('taxClassId')?.value) {
                              <div class="form-text text-warning-emphasis">
                                <i class="bi bi-exclamation-triangle me-1"></i>No tax class selected — no GST will be charged.
                              </div>
                            } @else {
                              <div class="form-text">
                                CGST/SGST (intra-state) or IGST (inter-state) is computed at checkout from this rate.
                              </div>
                            }
                          </div>

                          <div class="col-md-6">
                            <label class="form-label fw-medium">HSN Code</label>
                            <input type="text"
                                   class="form-control form-control-lg"
                                   formControlName="hsnCode"
                                   maxlength="20"
                                   placeholder="e.g., 0801 (nuts)">
                            <div class="form-text">Optional. Required on GST invoices over the turnover threshold.</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </form>
                </div>
              </div>

              <div class="d-flex justify-content-between gap-2 mt-4">
                <button type="button" class="btn btn-outline-secondary px-4" matStepperPrevious>
                  <i class="bi bi-arrow-left me-2"></i> Back
                </button>
                <button type="button" class="btn btn-primary px-4" matStepperNext>
                  Next <i class="bi bi-arrow-right ms-2"></i>
                </button>
              </div>
            </div>
          </mat-step>

          <!-- Step 3: Images -->
          <mat-step [editable]="true">
            <ng-template matStepLabel>Images</ng-template>
            <div class="step-content">
              <div class="card border-0 shadow-sm">
                <div class="card-body p-4">
                  <div class="d-flex justify-content-between align-items-center mb-4">
                    <h5 class="fw-semibold mb-0">
                      <i class="bi bi-images me-2 text-primary"></i>
                      Upload Images
                    </h5>
                    <div class="d-flex gap-2">
                      <input type="file"
                             #fileInput
                             accept="image/*"
                             multiple
                             (change)="onFileSelected($event)"
                             style="display: none">
                      <button type="button" class="btn btn-outline-primary btn-sm" (click)="fileInput.click()">
                        <i class="bi bi-upload me-1"></i>Upload Files
                      </button>
                      <button type="button" class="btn btn-outline-secondary btn-sm" (click)="addImageUrl()">
                        <i class="bi bi-link-45deg me-1"></i>Add URL
                      </button>
                    </div>
                  </div>

                  <!-- Upload Progress -->
                  @if (uploading()) {
                    <div class="mb-3">
                      <div class="d-flex justify-content-between align-items-center mb-2">
                        <small class="text-muted">Uploading images...</small>
                        <small class="text-muted">{{ uploadProgress() }}%</small>
                      </div>
                      <mat-progress-bar mode="determinate" [value]="uploadProgress()"></mat-progress-bar>
                    </div>
                  }

                  <form [formGroup]="imagesForm">
                    @if (imagesArray.controls.length === 0) {
                      <!-- Drag and Drop Zone -->
                      <div class="drop-zone"
                           (dragover)="onDragOver($event)"
                           (dragleave)="onDragLeave($event)"
                           (drop)="onDrop($event)"
                           [class.drag-over]="isDragging">
                        <i class="bi bi-cloud-upload fs-1 text-primary d-block mb-3"></i>
                        <h6 class="fw-semibold mb-2">Drag & Drop Images Here</h6>
                        <p class="text-muted small mb-3">or click the buttons above to upload</p>
                        <div class="d-flex gap-2 justify-content-center">
                          <button type="button" class="btn btn-primary" (click)="fileInput.click()">
                            <i class="bi bi-upload me-2"></i>Choose Files
                          </button>
                          <button type="button" class="btn btn-outline-secondary" (click)="addImageUrl()">
                            <i class="bi bi-link-45deg me-2"></i>Add URL
                          </button>
                        </div>
                        <p class="text-muted small mt-3 mb-0">Supported formats: JPG, PNG, GIF, WebP (Max 10MB)</p>
                      </div>
                    } @else {
                      <div formArrayName="images" cdkDropList (cdkDropListDropped)="onImageDrop($event)" class="image-list">
                        @for (image of imagesArray.controls; track $index; let i = $index) {
                          <div [formGroupName]="i" cdkDrag class="image-item">
                          <div class="image-item-content">
                            <div class="drag-handle" cdkDragHandle>
                              <i class="bi bi-grip-vertical"></i>
                            </div>

                            <div class="image-preview">
                              @if (image.get('imageUrl')?.value) {
                                <img [src]="image.get('imageUrl')?.value"
                                     alt="Product image"
                                     (error)="$event.target.src='/assets/placeholder.png'">
                              } @else {
                                <div class="placeholder">
                                  <i class="bi bi-image"></i>
                                </div>
                              }
                            </div>

                            <div class="image-details flex-grow-1">
                              <input type="url"
                                     class="form-control mb-2"
                                     formControlName="imageUrl"
                                     placeholder="https://example.com/image.jpg"
                                     [class.is-invalid]="image.get('imageUrl')?.invalid && image.get('imageUrl')?.touched">

                              <div class="d-flex gap-2 align-items-center">
                                <div class="form-check form-switch mb-0">
                                  <input class="form-check-input"
                                         type="checkbox"
                                         formControlName="isPrimary"
                                         [id]="'primary-' + i"
                                         (change)="onPrimaryChange(i)">
                                  <label class="form-check-label small" [for]="'primary-' + i">
                                    Primary Image
                                  </label>
                                </div>
                                @if (image.get('isPrimary')?.value) {
                                  <span class="badge bg-primary">Main</span>
                                }
                              </div>
                            </div>

                            <button type="button"
                                    class="btn btn-sm btn-outline-danger ms-2"
                                    (click)="removeImage(i)">
                              <i class="bi bi-trash"></i>
                            </button>
                          </div>
                          <div class="drag-placeholder" *cdkDragPlaceholder></div>
                        </div>
                      }
                    </div>

                    @if (imagesArray.controls.length > 0) {
                      <div class="alert alert-info mt-3 mb-0">
                        <i class="bi bi-info-circle me-2"></i>
                        <small>Drag and drop to reorder images. The first image (or primary image) will be displayed as the main product image.</small>
                      </div>
                    }
                  }
                  </form>
                </div>
              </div>
              <div class="d-flex justify-content-between gap-2 mt-4">
                <button type="button" class="btn btn-outline-secondary px-4" matStepperPrevious>
                  <i class="bi bi-arrow-left me-2"></i> Back
                </button>
                <button type="button"
                        class="btn btn-primary px-4"
                        matStepperNext
                        [disabled]="imagesArray.controls.length === 0">
                  Next <i class="bi bi-arrow-right ms-2"></i>
                </button>
              </div>
            </div>
          </mat-step>

          <!-- Step 4b: Promo Codes (edit mode only — codes are FK'd to a saved product) -->
          @if (isEdit) {
            <mat-step [editable]="true">
              <ng-template matStepLabel>Promo</ng-template>
              <div class="step-content">
                <div class="card border-0 shadow-sm mb-4">
                  <div class="card-body p-4">
                    <div class="d-flex justify-content-between align-items-center mb-3">
                      <h5 class="fw-semibold mb-0">
                        <i class="bi bi-tag-fill me-2 text-primary"></i>
                        Promo Codes
                      </h5>
                      <button type="button" class="btn btn-outline-primary btn-sm" (click)="openPromoCodeForm()">
                        <i class="bi bi-plus-lg me-1"></i>Add Code
                      </button>
                    </div>

                    @if (!themeService.theme()?.enablePromoCodes) {
                      <div class="alert alert-warning mb-3">
                        <i class="bi bi-exclamation-triangle me-2"></i>
                        Promo codes are globally disabled. Enable them in
                        <strong>SuperAdmin &rarr; Payment Gateways &rarr; Promo Codes</strong>
                        before customers can use any code you create here.
                      </div>
                    }

                    @if (loadingPromoCodes()) {
                      <div class="text-center py-3 text-muted">
                        <div class="spinner-border spinner-border-sm me-2"></div>
                        Loading codes...
                      </div>
                    } @else if (promoCodes().length === 0) {
                      <div class="empty-variant-state text-center py-4">
                        <i class="bi bi-tag fs-1 text-muted d-block mb-2"></i>
                        <p class="text-muted mb-0">No promo codes for this product yet.</p>
                        <small class="text-muted">Add one to offer a discount at checkout.</small>
                      </div>
                    } @else {
                      <div class="table-responsive">
                        <table class="table table-sm align-middle mb-0">
                          <thead>
                            <tr>
                              <th>Code</th>
                              <th>Discount</th>
                              <th>Active</th>
                              <th>Valid</th>
                              <th class="text-end">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            @for (pc of promoCodes(); track pc.id) {
                              <tr>
                                <td><code class="fw-semibold">{{ pc.code }}</code></td>
                                <td>
                                  @if (pc.discountType === 'percent') {
                                    {{ pc.discountValue }}% off
                                  } @else {
                                    &#8377;{{ pc.discountValue }} off
                                  }
                                </td>
                                <td>
                                  @if (pc.isActive) {
                                    <span class="badge bg-success">Active</span>
                                  } @else {
                                    <span class="badge bg-secondary">Off</span>
                                  }
                                </td>
                                <td class="text-muted small">
                                  @if (pc.startDate || pc.endDate) {
                                    {{ pc.startDate ? (pc.startDate | date:'shortDate') : '—' }}
                                    →
                                    {{ pc.endDate ? (pc.endDate | date:'shortDate') : '—' }}
                                  } @else {
                                    Always
                                  }
                                </td>
                                <td class="text-end">
                                  <button type="button" class="btn btn-link btn-sm p-1" (click)="openPromoCodeForm(pc)" title="Edit">
                                    <i class="bi bi-pencil"></i>
                                  </button>
                                  <button type="button" class="btn btn-link btn-sm p-1 text-danger" (click)="deletePromoCode(pc)" title="Delete">
                                    <i class="bi bi-trash"></i>
                                  </button>
                                </td>
                              </tr>
                            }
                          </tbody>
                        </table>
                      </div>
                    }
                  </div>
                </div>

                <!-- Inline create/edit form, shown when openPromoCodeForm is clicked. -->
                @if (showPromoCodeForm()) {
                  <div class="card border-0 shadow-sm mb-4">
                    <div class="card-body p-4">
                      <h6 class="fw-semibold mb-3">
                        {{ editingPromoCode() ? 'Edit Promo Code' : 'New Promo Code' }}
                      </h6>
                      <form [formGroup]="promoCodeForm" (ngSubmit)="savePromoCode()">
                        <div class="row g-3">
                          <div class="col-md-6">
                            <label class="form-label small fw-medium">Code *</label>
                            <input type="text" class="form-control" formControlName="code"
                                   placeholder="SUMMER25" style="text-transform: uppercase;">
                          </div>
                          <div class="col-md-3">
                            <label class="form-label small fw-medium">Discount Type *</label>
                            <select class="form-select" formControlName="discountType">
                              <option value="percent">Percent (%)</option>
                              <option value="amount">Amount (&#8377;)</option>
                            </select>
                          </div>
                          <div class="col-md-3">
                            <label class="form-label small fw-medium">Value *</label>
                            <input type="number" class="form-control" formControlName="discountValue"
                                   min="0.01" step="0.01">
                          </div>
                          <div class="col-md-4">
                            <label class="form-label small fw-medium">Start date <span class="text-muted">(optional)</span></label>
                            <input type="date" class="form-control" formControlName="startDate">
                          </div>
                          <div class="col-md-4">
                            <label class="form-label small fw-medium">End date <span class="text-muted">(optional)</span></label>
                            <input type="date" class="form-control" formControlName="endDate">
                          </div>
                          <div class="col-md-4 d-flex align-items-end">
                            <div class="form-check form-switch">
                              <input type="checkbox" class="form-check-input" formControlName="isActive" id="promoActive">
                              <label class="form-check-label small" for="promoActive">Active</label>
                            </div>
                          </div>
                        </div>
                        <div class="mt-3 d-flex gap-2 justify-content-end">
                          <button type="button" class="btn btn-outline-secondary btn-sm" (click)="closePromoCodeForm()">Cancel</button>
                          <button type="submit" class="btn btn-primary btn-sm" [disabled]="promoCodeForm.invalid || savingPromoCode()">
                            @if (savingPromoCode()) {
                              <span class="spinner-border spinner-border-sm me-1"></span>
                            }
                            {{ editingPromoCode() ? 'Save changes' : 'Add code' }}
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                }
              </div>
            </mat-step>
          }

          <!-- Step 5: Settings & Review -->
          <mat-step [editable]="true">
            <ng-template matStepLabel>Review</ng-template>
            <div class="step-content">
              <div class="card border-0 shadow-sm mb-4">
                <div class="card-body p-4">
                  <h5 class="fw-semibold mb-4">
                    <i class="bi bi-gear me-2 text-primary"></i>
                    Product Settings
                  </h5>
                  <form [formGroup]="settingsForm">
                    <div class="d-flex flex-column gap-4">
                      <div class="form-check form-switch d-flex align-items-start">
                        <input class="form-check-input me-3"
                               type="checkbox"
                               formControlName="isFeatured"
                               id="isFeaturedSwitch"
                               style="width: 3em; height: 1.5em;">
                        <div>
                          <label class="form-check-label fw-medium" for="isFeaturedSwitch">
                            Featured Product
                          </label>
                          <p class="text-muted small mb-0">Display this product prominently on your homepage</p>
                        </div>
                      </div>

                      <div class="form-check form-switch d-flex align-items-start">
                        <input class="form-check-input me-3"
                               type="checkbox"
                               formControlName="isActive"
                               id="isActiveSwitch"
                               style="width: 3em; height: 1.5em;">
                        <div>
                          <label class="form-check-label fw-medium" for="isActiveSwitch">
                            Active Status
                          </label>
                          <p class="text-muted small mb-0">Make this product visible to customers</p>
                        </div>
                      </div>
                    </div>
                  </form>
                </div>
              </div>

              <!-- Review Summary -->
              <div class="card border-0 shadow-sm">
                <div class="card-body p-4">
                  <h5 class="fw-semibold mb-4">
                    <i class="bi bi-check-circle me-2 text-success"></i>
                    Review & Confirm
                  </h5>
                  <div class="row g-3">
                    <div class="col-md-6">
                      <p class="text-muted small mb-1">Product Name</p>
                      <p class="fw-medium">{{ basicInfoForm.get('name')?.value || '-' }}</p>
                    </div>
                    <div class="col-md-6">
                      <p class="text-muted small mb-1">SKU</p>
                      <p class="fw-medium">{{ basicInfoForm.get('sku')?.value || '-' }}</p>
                    </div>
                    <div class="col-md-6">
                      <p class="text-muted small mb-1">Price</p>
                      <p class="fw-medium">
                        @if (sizeRowsPriced() && sizesArray.controls.length > 0) {
                          From ₹{{ cheapestPackPrice() | number:'1.2-2' }} <span class="text-muted small">(per {{ sizeDimensionName() }})</span>
                        } @else {
                          ₹{{ pricingForm.get('price')?.value || 0 }}
                        }
                      </p>
                    </div>
                    <div class="col-md-6">
                      <p class="text-muted small mb-1">Stock</p>
                      <p class="fw-medium">
                        @if (sizesArray.controls.length > 0) {
                          {{ getSizesTotalStock() }} units <span class="text-muted small">(across packs)</span>
                        } @else {
                          {{ pricingForm.get('stockQuantity')?.value || 0 }} units
                        }
                      </p>
                    </div>
                    <div class="col-md-6">
                      <p class="text-muted small mb-1">Tax</p>
                      <p class="fw-medium">
                        @if (!pricingForm.get('isTaxable')?.value) {
                          <span class="text-muted">Not taxed</span>
                        } @else if (selectedTaxClass(); as tc) {
                          {{ tc.name }} ({{ tc.ratePercent }}%)
                        } @else {
                          <span class="text-warning">No tax class selected</span>
                        }
                      </p>
                    </div>
                    <div class="col-md-6">
                      <p class="text-muted small mb-1">Images</p>
                      <p class="fw-medium">{{ imagesArray.controls.length }} image(s) added</p>
                    </div>
                    <div class="col-12">
                      <p class="text-muted small mb-1">{{ hasSizeDimension() ? sizeDimensionName() : 'Variants' }}</p>
                      <p class="fw-medium">
                        @if (sizesArray.controls.length > 0) {
                          {{ getSizeNames() }}
                        } @else {
                          <span class="text-muted">{{ hasSizeDimension() ? 'None yet' : 'Single unit' }}</span>
                        }
                      </p>
                    </div>
                    @if (showColors() && colorsArray.controls.length > 0) {
                      <div class="col-12">
                        <p class="text-muted small mb-1">Colors</p>
                        <p class="fw-medium">{{ getColorNames() }}</p>
                      </div>
                    }
                  </div>
                </div>
              </div>

              <div class="d-flex justify-content-between gap-2 mt-4">
                <button type="button" class="btn btn-outline-secondary px-4" matStepperPrevious>
                  <i class="bi bi-arrow-left me-2"></i> Back
                </button>
                <div class="d-flex gap-2">
                  <a routerLink="/products" class="btn btn-outline-secondary px-4">Cancel</a>
                  <button type="button"
                          class="btn btn-success px-5"
                          (click)="onSubmit()"
                          [disabled]="saving || !isFormValid()">
                    @if (saving) {
                      <span class="spinner-border spinner-border-sm me-2" role="status"></span>
                    }
                    <i class="bi bi-check-lg me-2"></i>
                    {{ isEdit ? 'Update Product' : 'Create Product' }}
                  </button>
                </div>
              </div>
            </div>
          </mat-step>
        </mat-stepper>
      }
    </div>
  `,
  styles: [`
    .modern-stepper {
      background: transparent;
    }

    ::ng-deep .mat-stepper-horizontal {
      background: transparent;
    }

    /* Tighter stepper — smaller icons, less padding, no per-header card. */
    ::ng-deep .mat-step-header {
      padding: 0.5rem 0.75rem;
      background: transparent;
      border-radius: 6px;
      margin-bottom: 0;
      box-shadow: none;
      min-height: 0 !important;
      height: auto;
    }

    ::ng-deep .mat-step-header:hover {
      background: var(--adm-surface-3);
    }

    ::ng-deep .mat-step-header .mat-step-icon {
      background-color: var(--adm-line);
      color: var(--adm-muted);
      width: 24px;
      height: 24px;
      font-size: 0.78rem;
      margin-right: 0.5rem;
    }

    ::ng-deep .mat-step-header .mat-step-icon-selected {
      background-color: var(--adm-accent);
      color: white;
    }

    ::ng-deep .mat-step-header .mat-step-icon-state-done {
      background-color: #198754;
      color: white;
    }

    ::ng-deep .mat-step-label {
      font-weight: 500;
      font-size: 0.85rem;
      min-width: 0;
    }

    ::ng-deep .mat-step-label-selected {
      font-weight: 600;
      color: var(--adm-accent);
    }

    /* Connector line between steps — thinner and tighter. */
    ::ng-deep .mat-stepper-horizontal-line {
      border-top-width: 1px;
      margin: 0 -8px;
      min-width: 16px;
    }

    /* Outer stepper header strip — single light strip instead of stacked cards. */
    ::ng-deep .mat-horizontal-stepper-header-container {
      background: #ffffff;
      border: 1px solid var(--adm-line);
      border-radius: 8px;
      padding: 0.25rem 0.5rem;
      margin-bottom: 0.75rem;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
    }

    ::ng-deep .mat-horizontal-content-container {
      padding: 0 !important;
    }

    .step-content {
      padding: 0.5rem 0 0;
    }

    .image-list {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .image-item {
      background: white;
      border: 2px solid var(--adm-line);
      border-radius: 8px;
      transition: all 0.3s ease;
    }

    .image-item:hover {
      border-color: var(--adm-accent);
      box-shadow: 0 2px 8px rgba(var(--adm-accent-rgb), 0.1);
    }

    .image-item-content {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 1rem;
    }

    .drag-handle {
      cursor: move;
      color: var(--adm-muted);
      font-size: 1.25rem;
      padding: 0.5rem;
    }

    .drag-handle:hover {
      color: var(--adm-accent);
    }

    .image-preview {
      width: 80px;
      height: 80px;
      border-radius: 8px;
      overflow: hidden;
      background: var(--adm-surface-2);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .image-preview img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .image-preview .placeholder {
      font-size: 2rem;
      color: var(--adm-faint);
    }

    .image-details {
      min-width: 0;
    }

    .drag-placeholder {
      background: var(--adm-accent-soft);
      border: 2px dashed var(--adm-accent);
      border-radius: 8px;
      min-height: 100px;
    }

    .cdk-drag-preview {
      box-shadow: 0 5px 15px rgba(0, 0, 0, 0.3);
      opacity: 0.9;
      border-radius: 8px;
    }

    .cdk-drag-animating {
      transition: transform 250ms cubic-bezier(0, 0, 0.2, 1);
    }

    .empty-state {
      background: linear-gradient(135deg, var(--adm-surface-2) 0%, var(--adm-surface-3) 100%);
      border-radius: 12px;
      border: 2px dashed var(--adm-line);
    }

    .form-control-lg {
      font-size: 1rem;
      padding: 0.75rem 1rem;
    }

    .form-check-input:checked {
      background-color: var(--adm-accent);
      border-color: var(--adm-accent);
    }

    /* Self-contained tax toggle (independent of Bootstrap's form-switch) */
    .tax-switch {
      display: flex;
      align-items: flex-start;
      gap: 0.75rem;
      cursor: pointer;
      padding: 1rem;
      margin: 0;
      background: linear-gradient(135deg, var(--adm-surface-2) 0%, var(--adm-surface-3) 100%);
      border: 1px solid var(--adm-line);
      border-radius: 0.5rem;
    }
    .tax-switch > input {
      position: absolute;
      opacity: 0;
      width: 0;
      height: 0;
      pointer-events: none;
    }
    .tax-slider {
      position: relative;
      flex: 0 0 auto;
      width: 2.75rem;
      height: 1.5rem;
      margin-top: 2px;
      background: var(--adm-line-strong);
      border-radius: 999px;
      transition: background-color 0.2s ease;
    }
    .tax-slider::after {
      content: '';
      position: absolute;
      top: 2px;
      left: 2px;
      width: 1.1rem;
      height: 1.1rem;
      background: #fff;
      border-radius: 50%;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
      transition: transform 0.2s ease;
    }
    .tax-switch > input:checked + .tax-slider {
      background: var(--primary-color, var(--adm-accent));
    }
    .tax-switch > input:checked + .tax-slider::after {
      transform: translateX(1.25rem);
    }
    .tax-switch > input:focus-visible + .tax-slider {
      box-shadow: 0 0 0 3px rgba(var(--adm-accent-rgb), 0.3);
    }
    .tax-switch-text { user-select: none; }

    /* Tax Class + HSN dim out when "Charge tax" is off */
    .tax-fields {
      transition: opacity 0.2s ease;
    }
    .tax-fields.tax-off {
      opacity: 0.5;
      pointer-events: none;
    }

    .drop-zone {
      border: 3px dashed var(--adm-line);
      border-radius: 12px;
      padding: 3rem 2rem;
      text-align: center;
      background: linear-gradient(135deg, var(--adm-surface-2) 0%, var(--adm-surface-3) 100%);
      transition: all 0.3s ease;
      cursor: pointer;
    }

    .drop-zone:hover {
      border-color: var(--adm-accent);
      background: linear-gradient(135deg, var(--adm-accent-soft) 0%, #d0e7ff 100%);
    }

    .drop-zone.drag-over {
      border-color: var(--adm-accent);
      background: linear-gradient(135deg, var(--adm-accent-soft) 0%, #d0e7ff 100%);
      transform: scale(1.02);
    }

    ::ng-deep .mat-mdc-progress-bar {
      --mdc-linear-progress-active-indicator-color: var(--adm-accent);
      --mdc-linear-progress-track-color: #e9ecef;
    }

    /* Variants Section Styles */
    .empty-variant-state {
      background: linear-gradient(135deg, var(--adm-surface-2) 0%, var(--adm-surface-3) 100%);
      border-radius: 8px;
      border: 2px dashed var(--adm-line);
    }

    .variant-list {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .variant-item {
      background: white;
      border: 2px solid var(--adm-line);
      border-radius: 8px;
      transition: all 0.3s ease;
    }

    .variant-item:hover {
      border-color: var(--adm-accent);
      box-shadow: 0 2px 8px rgba(var(--adm-accent-rgb), 0.1);
    }

    .variant-item-content {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 0.75rem 1rem;
    }

    .color-preview-wrapper {
      position: relative;
      width: 40px;
      height: 40px;
    }

    .color-input {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      opacity: 0;
      cursor: pointer;
    }

    .color-preview {
      width: 40px;
      height: 40px;
      border-radius: 8px;
      border: 2px solid var(--adm-line);
      transition: transform 0.2s ease, box-shadow 0.2s ease;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
    }

    .color-picker-icon {
      opacity: 0;
      color: white;
      font-size: 1rem;
      text-shadow: 0 1px 2px rgba(0,0,0,0.5);
      transition: opacity 0.2s ease;
    }

    .color-preview-wrapper:hover .color-preview {
      transform: scale(1.1);
      box-shadow: 0 2px 8px rgba(0,0,0,0.2);
    }

    .color-preview-wrapper:hover .color-picker-icon {
      opacity: 1;
    }

    .color-code-display {
      min-width: 70px;
      text-align: center;
    }

    .size-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
    }

    .size-chip {
      display: flex;
      align-items: center;
      background: var(--adm-surface-2);
      border: 2px solid var(--adm-line);
      border-radius: 8px;
      overflow: hidden;
      transition: all 0.3s ease;
    }

    .size-chip:hover {
      border-color: var(--adm-accent);
    }

    .size-input {
      width: 70px;
      border: none;
      background: transparent;
      padding: 0.5rem 0.75rem;
      font-weight: 500;
      text-align: center;
      outline: none;
    }

    .size-input:focus {
      background: var(--adm-accent-soft);
    }

    .size-remove-btn {
      border: none;
      background: transparent;
      color: var(--adm-muted);
      padding: 0.5rem;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .size-remove-btn:hover {
      background: #dc3545;
      color: white;
    }

    /* Per-size stock rows */
    .size-rows {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .size-row-head,
    .size-row {
      display: grid;
      grid-template-columns: 1fr 150px 120px 44px;
      gap: 0.75rem;
      align-items: center;
    }

    /* Apparel sizes have no per-pack price column */
    .size-row-head.apparel,
    .size-row.apparel {
      grid-template-columns: 1fr 140px 44px;
    }

    .size-row .pack-price .form-control[readonly] {
      background-color: var(--adm-surface-2);
      color: var(--adm-ink-2);
    }

    .size-row-head {
      padding: 0 0.25rem;
    }

    .size-row .size-remove-btn {
      padding: 0.375rem;
      border-radius: 6px;
    }

    .size-alloc {
      display: flex;
      flex-wrap: wrap;
      gap: 1.25rem;
      padding: 0.625rem 0.875rem;
      background: var(--adm-surface-2);
      border: 1px solid var(--adm-line);
      border-radius: 8px;
      font-size: 0.875rem;
    }

    .size-alloc.over {
      background: #fdf2f2;
      border-color: #f5c2c7;
    }
  `]
})
export class ProductFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private productService = inject(ProductService);
  private categoryService = inject(CategoryService);
  private taxClassService = inject(TaxClassService);
  private sizeChartService = inject(SizeChartService);
  private uploadService = inject(UploadService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private snackBar = inject(MatSnackBar);
  private promoCodeService = inject(PromoCodeService);
  themeService = inject(ThemeService);

  loading = signal(true);
  saving = false;
  isEdit = false;
  productId: string | null = null;
  categories = signal<CategoryDto[]>([]);
  // Variant style of the selected category — drives which fields the form shows.
  categoryVariantType = signal<CategoryVariantType>('weight');
  // Parsed config of the selected category — the source of truth for the form.
  categoryConfig = signal<{ pricingMode: 'fixed' | 'per_measure'; unitLabel: string; dimensions: CategoryOptionType[]; attributeDefs: CategoryAttributeDef[] }>(
    { pricingMode: 'fixed', unitLabel: 'kg', dimensions: [], attributeDefs: [] }
  );
  // Dynamic form holding this product's attribute values (controls keyed by attribute name).
  attributeValuesForm = new UntypedFormGroup({});
  taxClasses = signal<TaxClassDto[]>([]);
  sizeCharts = signal<SizeChartSummary[]>([]);

  // Promo codes — only meaningful in edit mode (FK to a saved product).
  promoCodes = signal<PromoCode[]>([]);
  loadingPromoCodes = signal(false);
  savingPromoCode = signal(false);
  showPromoCodeForm = signal(false);
  editingPromoCode = signal<PromoCode | null>(null);
  promoCodeForm = this.fb.group({
    code: ['', [Validators.required, Validators.maxLength(64)]],
    discountType: ['percent', Validators.required],
    discountValue: [10, [Validators.required, Validators.min(0.01)]],
    isActive: [true],
    startDate: [''],
    endDate: ['']
  });

  // File upload state
  uploading = signal(false);
  uploadProgress = signal(0);
  isDragging = false;

  basicInfoForm: FormGroup;
  pricingForm: FormGroup;
  imagesForm: FormGroup;
  variantsForm: FormGroup;
  settingsForm: FormGroup;

  get imagesArray(): FormArray {
    return this.imagesForm.get('images') as FormArray;
  }

  get colorsArray(): FormArray {
    return this.variantsForm.get('colors') as FormArray;
  }

  get sizesArray(): FormArray {
    return this.variantsForm.get('sizes') as FormArray;
  }

  constructor() {
    this.basicInfoForm = this.fb.group({
      name: ['', Validators.required],
      sku: ['', Validators.required],
      slug: [''],
      categoryId: ['', Validators.required],
      shortDescription: [''],
      description: ['']
    });

    this.pricingForm = this.fb.group({
      price: [0, [Validators.required, Validators.min(0)]],
      compareAtPrice: [null],
      stockQuantity: [0, [Validators.required, Validators.min(0)]],
      lowStockThreshold: [10],
      taxClassId: [null],
      hsnCode: [''],
      isTaxable: [true]
    });

    this.imagesForm = this.fb.group({
      images: this.fb.array([])
    });

    this.variantsForm = this.fb.group({
      colors: this.fb.array([]),
      sizes: this.fb.array([]),
      sizeChartId: [null as string | null],
      // Price per kg drives each pack's auto-computed price (not persisted itself).
      pricePerKg: [null as number | null]
    });

    this.settingsForm = this.fb.group({
      isFeatured: [false],
      isActive: [true]
    });

    // Auto-generate slug from name
    this.basicInfoForm.get('name')?.valueChanges.subscribe(name => {
      if (name && !this.isEdit) {
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        this.basicInfoForm.patchValue({ slug }, { emitEvent: false });
      }
    });

    // The chosen category decides the product type (simple/weight/apparel).
    this.basicInfoForm.get('categoryId')?.valueChanges.subscribe(() => {
      this.syncVariantTypeFromCategory();
    });
  }

  /** Parse the selected category's config into the driving signals. */
  private syncVariantTypeFromCategory(): void {
    const id = this.basicInfoForm.get('categoryId')?.value;
    const cat = this.categories().find(c => c.id === id);
    this.categoryVariantType.set(cat?.variantType ?? 'simple');
    this.categoryConfig.set({
      pricingMode: (cat?.pricingMode as any) ?? 'fixed',
      unitLabel: cat?.unitLabel || 'kg',
      dimensions: parseOptionTypes(cat?.optionTypes),
      attributeDefs: parseAttributeDefs(cat?.attributes)
    });
    this.rebuildAttributeControls();
  }

  // ---- Config-derived helpers (drive the whole Pricing & Variants step) ----
  /** The one variant dimension that maps to the ProductSizes table (non-swatch). */
  pricedDimension(): CategoryOptionType | undefined {
    return this.categoryConfig().dimensions.find(d => d.inputType !== 'swatch');
  }
  /** The color-swatch dimension that maps to ProductColors, if any. */
  swatchDimension(): CategoryOptionType | undefined {
    return this.categoryConfig().dimensions.find(d => d.inputType === 'swatch');
  }
  attributeDefs(): CategoryAttributeDef[] { return this.categoryConfig().attributeDefs; }
  isPerMeasure(): boolean { return this.categoryConfig().pricingMode === 'per_measure'; }
  unitLabel(): string { return this.categoryConfig().unitLabel || 'kg'; }
  hasSizeDimension(): boolean { return !!this.pricedDimension(); }
  sizeDimensionName(): string { return this.pricedDimension()?.name || 'Option'; }
  sizeDimensionPresets(): string[] { return this.pricedDimension()?.presets || []; }
  /** Do the variant rows carry their own price (per-measure, or a fixed priced dimension)? */
  sizeRowsPriced(): boolean {
    const d = this.pricedDimension();
    return !!d && (this.isPerMeasure() || !!d.affectsPrice);
  }
  showColors(): boolean { return !!this.swatchDimension(); }
  showSizeChart(): boolean { return !!this.swatchDimension(); }
  /** Base Price shown unless the variant rows already carry their own price. */
  showBasePrice(): boolean { return !this.sizeRowsPriced(); }
  /** Base Stock shown only when there is no variant dimension to sum stock from. */
  showBaseStock(): boolean { return !this.hasSizeDimension(); }

  variantTypeLabel(): string {
    const c = this.categoryConfig();
    if (!this.basicInfoForm.get('categoryId')?.value) return 'choose a category';
    const dims = c.dimensions.map(d => d.name).join(' + ') || 'no variants';
    const price = c.pricingMode === 'per_measure' ? `priced per ${c.unitLabel}` : 'fixed price';
    return `${dims} · ${price}`;
  }

  /** Saved attribute values from an edited product, applied once defs are known. */
  private loadedAttributeValues: Record<string, any> | null = null;

  /** Rebuild attribute-value controls to match the category's attribute defs. */
  private rebuildAttributeControls(existing?: Record<string, any>): void {
    const defs = this.attributeDefs();
    // Prefer values the user has already typed; fall back to saved (edit) values.
    const current = existing ?? { ...(this.loadedAttributeValues || {}), ...(this.attributeValuesForm.value || {}) };
    Object.keys(this.attributeValuesForm.controls).forEach(k => this.attributeValuesForm.removeControl(k, { emitEvent: false }));
    defs.forEach(d => {
      const initial = current[d.name] ?? (d.dataType === 'bool' ? false : '');
      this.attributeValuesForm.addControl(d.name, new FormControl(initial), { emitEvent: false });
    });
  }

  ngOnInit(): void {
    this.productId = this.route.snapshot.paramMap.get('id');
    this.isEdit = !!this.productId;

    this.loadCategories();
    this.loadTaxClasses();
    this.loadSizeCharts();

    if (this.isEdit && this.productId) {
      this.loadProduct(this.productId);
      this.loadPromoCodes();
    } else {
      this.loading.set(false);
    }
  }

  // ---------- Promo codes ----------

  loadPromoCodes(): void {
    if (!this.productId) return;
    this.loadingPromoCodes.set(true);
    this.promoCodeService.listForProduct(this.productId).subscribe({
      next: (resp) => {
        this.promoCodes.set(resp.data || []);
        this.loadingPromoCodes.set(false);
      },
      error: () => this.loadingPromoCodes.set(false)
    });
  }

  openPromoCodeForm(existing?: PromoCode): void {
    this.editingPromoCode.set(existing ?? null);
    if (existing) {
      this.promoCodeForm.setValue({
        code: existing.code,
        discountType: existing.discountType,
        discountValue: existing.discountValue,
        isActive: existing.isActive,
        // Convert ISO timestamp to yyyy-MM-dd for the <input type="date">.
        startDate: existing.startDate ? existing.startDate.substring(0, 10) : '',
        endDate: existing.endDate ? existing.endDate.substring(0, 10) : ''
      });
    } else {
      this.promoCodeForm.reset({
        code: '', discountType: 'percent', discountValue: 10,
        isActive: true, startDate: '', endDate: ''
      });
    }
    this.showPromoCodeForm.set(true);
  }

  closePromoCodeForm(): void {
    this.showPromoCodeForm.set(false);
    this.editingPromoCode.set(null);
  }

  savePromoCode(): void {
    if (this.promoCodeForm.invalid || !this.productId) return;

    const v = this.promoCodeForm.value;
    const dto: PromoCodeSave = {
      code: (v.code ?? '').trim().toUpperCase(),
      productId: this.productId,
      discountType: (v.discountType as 'percent' | 'amount') ?? 'percent',
      discountValue: Number(v.discountValue ?? 0),
      isActive: v.isActive ?? true,
      // Empty string → null so the column stores NULL and the validator passes.
      startDate: v.startDate ? new Date(v.startDate).toISOString() : null,
      endDate:   v.endDate   ? new Date(v.endDate).toISOString()   : null
    };

    this.savingPromoCode.set(true);
    const existing = this.editingPromoCode();
    const obs = existing
      ? this.promoCodeService.update(existing.id, dto)
      : this.promoCodeService.create(dto);

    obs.subscribe({
      next: (resp) => {
        this.savingPromoCode.set(false);
        if (resp.success) {
          this.snackBar.open(existing ? 'Promo code updated' : 'Promo code added', 'Close', { duration: 2500 });
          this.closePromoCodeForm();
          this.loadPromoCodes();
        } else {
          this.snackBar.open(resp.message || 'Save failed', 'Close', { duration: 4000 });
        }
      },
      error: (err) => {
        this.savingPromoCode.set(false);
        this.snackBar.open(err?.error?.message || 'Save failed', 'Close', { duration: 4000 });
      }
    });
  }

  deletePromoCode(pc: PromoCode): void {
    if (!window.confirm(`Delete promo code "${pc.code}"?`)) return;
    this.promoCodeService.delete(pc.id).subscribe({
      next: (resp) => {
        if (resp.success) {
          this.snackBar.open('Promo code deleted', 'Close', { duration: 2500 });
          this.loadPromoCodes();
        } else {
          this.snackBar.open(resp.message || 'Delete failed', 'Close', { duration: 4000 });
        }
      },
      error: () => this.snackBar.open('Delete failed', 'Close', { duration: 3000 })
    });
  }

  loadCategories(): void {
    this.categoryService.getAll().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.categories.set(response.data.filter((c: any) => c.isActive));
          // A category may already be selected (edit mode or a preselected value).
          this.syncVariantTypeFromCategory();
        }
      },
      error: () => {
        this.categories.set([]);
      }
    });
  }

  loadTaxClasses(): void {
    this.taxClassService.getAll(false).subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.taxClasses.set(response.data);
        }
      },
      error: () => {
        this.taxClasses.set([]);
      }
    });
  }

  /** Load active size charts so the dropdown can be populated. */
  loadSizeCharts(): void {
    this.sizeChartService.listSummaries(false).subscribe({
      next: charts => this.sizeCharts.set(charts.filter(c => c.isActive)),
      error: () => this.sizeCharts.set([])
    });
  }

  loadProduct(id: string): void {
    this.productService.getById(id).subscribe({
      next: (response) => {
        if (response.success) {
          const product = response.data;
          this.basicInfoForm.patchValue({
            name: product.name,
            sku: product.sku,
            slug: product.slug,
            categoryId: product.categoryId,
            shortDescription: product.shortDescription,
            description: product.description
          });

          this.pricingForm.patchValue({
            price: product.price,
            compareAtPrice: product.compareAtPrice,
            stockQuantity: product.stockQuantity,
            lowStockThreshold: product.lowStockThreshold,
            taxClassId: product.taxClassId ?? null,
            hsnCode: product.hsnCode ?? '',
            isTaxable: product.isTaxable ?? true
          });

          this.settingsForm.patchValue({
            isFeatured: product.isFeatured,
            isActive: product.isActive
          });

          // Restore the assigned size chart (if any) onto the variants form.
          this.variantsForm.patchValue({ sizeChartId: product.sizeChartId ?? null });

          // Load images
          if (product.images) {
            product.images.forEach(img => this.addImage(img));
          }

          // Load colors
          if (product.colors) {
            product.colors.forEach(color => this.addColor(color));
          }

          // Load sizes
          if (product.sizes) {
            product.sizes.forEach(size => this.addSize(size));
            this.derivePricePerKgFromPacks();
          }

          // Remember saved attribute values; controls are (re)built once the
          // category config is known (may arrive after this via loadCategories).
          try {
            this.loadedAttributeValues = product.attributeValues ? JSON.parse(product.attributeValues) : {};
          } catch { this.loadedAttributeValues = {}; }
          this.rebuildAttributeControls();
        }
        this.loading.set(false);
      },
      error: () => {
        this.snackBar.open('Failed to load product', 'Close', { duration: 5000 });
        this.router.navigate(['/products']);
      }
    });
  }

  addImage(image?: any): void {
    const imageGroup = this.fb.group({
      imageUrl: [image?.imageUrl || '', Validators.required],
      altText: [image?.altText || ''],
      displayOrder: [image?.displayOrder || this.imagesArray.length],
      isPrimary: [image?.isPrimary || this.imagesArray.length === 0]
    });
    this.imagesArray.push(imageGroup);
  }

  addImageUrl(): void {
    this.addImage();
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = true;
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = false;

    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      this.uploadFiles(Array.from(files));
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.uploadFiles(Array.from(input.files));
      input.value = ''; // Reset input
    }
  }

  private uploadFiles(files: File[]): void {
    // Validate files
    const validFiles = files.filter(file => {
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
      const maxSize = 10 * 1024 * 1024; // 10 MB

      if (!validTypes.includes(file.type)) {
        this.snackBar.open(`${file.name}: Invalid file type. Only JPG, PNG, GIF, and WebP are allowed.`, 'Close', {
          duration: 4000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
        return false;
      }

      if (file.size > maxSize) {
        this.snackBar.open(`${file.name}: File size exceeds 10 MB limit.`, 'Close', {
          duration: 4000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
        return false;
      }

      return true;
    });

    if (validFiles.length === 0) return;

    this.uploading.set(true);
    this.uploadProgress.set(0);

    let uploadedCount = 0;
    const totalFiles = validFiles.length;

    validFiles.forEach((file, index) => {
      this.uploadService.uploadProductImage(file).subscribe({
        next: (response) => {
          if (response.success) {
            // Derive server base URL from configured API URL (strip trailing /api)
            const baseUrl = environment.apiUrl.replace(/\/api\/?$/, '');
            const imageUrl = `${baseUrl}${response.data.url}`;

            // Add image to form array
            this.addImage({
              imageUrl: imageUrl,
              altText: file.name,
              displayOrder: this.imagesArray.length,
              isPrimary: this.imagesArray.length === 0
            });

            uploadedCount++;
            this.uploadProgress.set(Math.round((uploadedCount / totalFiles) * 100));

            if (uploadedCount === totalFiles) {
              this.uploading.set(false);
              this.snackBar.open(`${totalFiles} image(s) uploaded successfully`, 'Close', {
                duration: 3000,
                horizontalPosition: 'end',
                verticalPosition: 'top'
              });
            }
          }
        },
        error: (error) => {
          uploadedCount++;
          this.uploadProgress.set(Math.round((uploadedCount / totalFiles) * 100));

          this.snackBar.open(`Failed to upload ${file.name}: ${error.error?.message || error.message}`, 'Close', {
            duration: 5000,
            horizontalPosition: 'end',
            verticalPosition: 'top'
          });

          if (uploadedCount === totalFiles) {
            this.uploading.set(false);
          }
        }
      });
    });
  }

  removeImage(index: number): void {
    this.imagesArray.removeAt(index);
    // Update display order
    this.imagesArray.controls.forEach((control, i) => {
      control.patchValue({ displayOrder: i });
    });
  }

  onImageDrop(event: CdkDragDrop<string[]>): void {
    moveItemInArray(this.imagesArray.controls, event.previousIndex, event.currentIndex);
    // Update display order after drag
    this.imagesArray.controls.forEach((control, i) => {
      control.patchValue({ displayOrder: i });
    });
  }

  onPrimaryChange(index: number): void {
    // Unset primary for all other images
    this.imagesArray.controls.forEach((control, i) => {
      if (i !== index) {
        control.patchValue({ isPrimary: false });
      }
    });
  }

  // Color management methods
  addColor(color?: any): void {
    const colorGroup = this.fb.group({
      name: [color?.name || '', Validators.required],
      colorCode: [color?.colorCode || '#000000'],
      displayOrder: [color?.displayOrder || this.colorsArray.length]
    });
    this.colorsArray.push(colorGroup);
  }

  removeColor(index: number): void {
    this.colorsArray.removeAt(index);
    // Update display order
    this.colorsArray.controls.forEach((control, i) => {
      control.patchValue({ displayOrder: i });
    });
  }

  openColorPicker(index: number): void {
    const colorInput = document.getElementById('colorPicker-' + index) as HTMLInputElement;
    if (colorInput) {
      colorInput.click();
    }
  }

  onColorChange(event: Event, index: number): void {
    const input = event.target as HTMLInputElement;
    const colorControl = this.colorsArray.at(index);
    if (colorControl) {
      colorControl.patchValue({ colorCode: input.value });
    }
  }

  // Size management methods
  addSize(size?: any): void {
    const sizeGroup = this.fb.group({
      name: [size?.name || '', Validators.required],
      displayOrder: [size?.displayOrder || this.sizesArray.length],
      stock: [size?.stock ?? 0, [Validators.required, Validators.min(0)]],
      // Per-pack price — auto-computed from price-per-kg, or typed manually.
      price: [size?.price ?? 0, [Validators.min(0)]]
    });
    this.sizesArray.push(sizeGroup);
    this.recalcPackPrices();
  }

  /**
   * Parse a variant label into a quantity expressed in the category's rate unit.
   * Handles weight (g/kg) and volume (ml/l); for count units (piece/dozen) the
   * leading number is taken as-is. Returns 0 if unparseable.
   */
  private measureQty(name: string): number {
    if (!name) return 0;
    const m = name.trim().toLowerCase().match(/([\d.]+)\s*(kg|kgs|g|gm|gms|gram|grams|l|ltr|litre|litres|liter|liters|ml)?/);
    if (!m) return 0;
    const val = parseFloat(m[1]);
    if (isNaN(val)) return 0;
    const u = m[2] || '';
    const unit = this.unitLabel().toLowerCase();
    if (unit === 'kg') return (u === 'g' || u === 'gm' || u === 'gms' || u === 'gram' || u === 'grams') ? val / 1000 : val;
    if (unit === 'g')  return u.startsWith('k') ? val * 1000 : val;
    if (unit === 'litre' || unit === 'l') return (u === 'ml') ? val / 1000 : val;
    if (unit === 'ml') return (u === 'l' || u.startsWith('lit') || u.startsWith('liter')) ? val * 1000 : val;
    return val; // piece / dozen / other: number = count in the rate unit
  }

  /**
   * On edit, back-compute the per-unit rate from the first variant that has a
   * parseable measure and a stored price, so the rate field is populated.
   */
  private derivePricePerKgFromPacks(): void {
    if (!this.isPerMeasure()) return;
    for (const ctrl of this.sizesArray.controls) {
      const qty = this.measureQty(ctrl.get('name')?.value || '');
      const price = Number(ctrl.get('price')?.value) || 0;
      if (qty > 0 && price > 0) {
        const rate = Math.round((price / qty) * 100) / 100;
        this.variantsForm.get('pricePerKg')?.setValue(rate, { emitEvent: false });
        return;
      }
    }
  }

  /**
   * Recompute each variant's price from the entered per-unit rate and its measure.
   * Only applies to per-measure categories; otherwise prices are typed manually.
   */
  recalcPackPrices(): void {
    if (!this.isPerMeasure()) return;
    const rate = Number(this.variantsForm.get('pricePerKg')?.value) || 0;
    if (rate <= 0) return;
    this.sizesArray.controls.forEach(ctrl => {
      const qty = this.measureQty(ctrl.get('name')?.value || '');
      if (qty > 0) {
        const price = Math.round(rate * qty * 100) / 100;
        ctrl.get('price')?.setValue(price, { emitEvent: false });
      }
    });
  }

  removeSize(index: number): void {
    this.sizesArray.removeAt(index);
    // Update display order
    this.sizesArray.controls.forEach((control, i) => {
      control.patchValue({ displayOrder: i });
    });
  }

  /** Total inventory = the sum of every pack's stock (packs define the total now). */
  getSizesTotalStock(): number {
    return this.sizesArray.controls
      .reduce((sum, c) => sum + (Number(c.get('stock')?.value) || 0), 0);
  }

  /** Cheapest pack price — shown as the "from"/base price for a packed product. */
  cheapestPackPrice(): number {
    const prices = this.sizesArray.controls
      .map(c => Number(c.get('price')?.value) || 0)
      .filter(p => p > 0);
    return prices.length > 0 ? Math.min(...prices) : 0;
  }

  /** Keep a pack's quantity non-negative. Packs define the total, so no cap. */
  onSizeStockChange(index: number): void {
    const ctrl = this.sizesArray.at(index).get('stock');
    const val = Math.max(0, Number(ctrl?.value) || 0);
    ctrl?.setValue(val, { emitEvent: false });
  }

  addCommonSizes(): void {
    // Presets come from the category's variant-dimension config.
    const presets = this.sizeDimensionPresets();
    if (presets.length === 0) { this.addSize(); return; }
    // Clear existing entries
    while (this.sizesArray.length > 0) {
      this.sizesArray.removeAt(0);
    }
    presets.forEach((name, index) => {
      this.addSize({ name, displayOrder: index });
    });
  }

  getColorNames(): string {
    return this.colorsArray.controls
      .map(c => c.get('name')?.value)
      .filter(name => name)
      .join(', ');
  }

  getSizeNames(): string {
    return this.sizesArray.controls
      .map(s => s.get('name')?.value)
      .filter(name => name)
      .join(', ');
  }

  selectedTaxClass(): TaxClassDto | null {
    const id = this.pricingForm.get('taxClassId')?.value;
    if (!id) return null;
    return this.taxClasses().find(tc => tc.id === id) ?? null;
  }

  isFormValid(): boolean {
    return this.basicInfoForm.valid &&
           this.pricingForm.valid &&
           this.imagesArray.controls.length > 0;
  }

  onSubmit(): void {
    if (!this.isFormValid()) {
      this.snackBar.open('Please fill in all required fields and add at least one image', 'Close', {
        duration: 3000,
        horizontalPosition: 'end',
        verticalPosition: 'top'
      });
      return;
    }

    const basicInfo = this.basicInfoForm.value;
    const pricing = this.pricingForm.value;
    const imagesData = this.imagesForm.value;
    const variantsData = this.variantsForm.value;
    const settings = this.settingsForm.value;

    const trimmedName = basicInfo.name?.trim();
    const trimmedSku = basicInfo.sku?.trim();

    if (!trimmedName || !trimmedSku) {
      this.snackBar.open('Product name and SKU cannot be empty', 'Close', {
        duration: 3000,
        horizontalPosition: 'end',
        verticalPosition: 'top'
      });
      return;
    }

    this.saving = true;

    // Format images array
    const images: ProductImageSaveDto[] = imagesData.images
      .filter((img: any) => img.imageUrl?.trim())
      .map((img: any, index: number) => ({
        imageUrl: img.imageUrl.trim(),
        altText: img.altText?.trim() || trimmedName,
        displayOrder: index,
        isPrimary: img.isPrimary || false
      }));

    // Ensure at least one primary image
    if (!images.some(img => img.isPrimary)) {
      images[0].isPrimary = true;
    }

    const slug = basicInfo.slug?.trim() || this.generateSlug(trimmedName);

    // Format colors array — only when the category has a color-swatch dimension.
    const colors: ProductColorSaveDto[] = this.showColors()
      ? variantsData.colors
          .filter((color: any) => color.name?.trim())
          .map((color: any, index: number) => ({
            name: color.name.trim(),
            colorCode: color.colorCode || '#000000',
            displayOrder: index
          }))
      : [];

    // Format sizes array (per-pack stock + auto-computed per-pack price)
    const sizes: ProductSizeSaveDto[] = variantsData.sizes
      .filter((size: any) => size.name?.trim())
      .map((size: any, index: number) => ({
        name: size.name.trim(),
        displayOrder: index,
        stock: Number(size.stock) || 0,
        price: Number(size.price) || 0
      }));

    // When the product is sold in priced packs, the base Product.Price shown on
    // listing cards should be the cheapest pack (a sensible "from" price).
    const pricedPacks = sizes.filter(s => s.price > 0);
    const basePrice = pricedPacks.length > 0
      ? Math.min(...pricedPacks.map(s => s.price))
      : (Number(pricing.price) || 0);

    // Packs define the total inventory (sum of pack stock). Only single-unit
    // products (no packs) use the manually-entered Stock Quantity.
    const packStockTotal = sizes.reduce((sum, s) => sum + (s.stock || 0), 0);
    const totalStock = sizes.length > 0 ? packStockTotal : (Number(pricing.stockQuantity) || 0);

    const productData: ProductSaveDto = {
      name: trimmedName,
      sku: trimmedSku,
      slug: slug,
      description: basicInfo.description?.trim() || undefined,
      shortDescription: basicInfo.shortDescription?.trim() || undefined,
      categoryId: basicInfo.categoryId,
      price: basePrice,
      compareAtPrice: pricing.compareAtPrice ? Number(pricing.compareAtPrice) : undefined,
      stock: totalStock,
      lowStockThreshold: pricing.lowStockThreshold ? Number(pricing.lowStockThreshold) : 10,
      taxClassId: pricing.taxClassId || null,
      hsnCode: pricing.hsnCode?.trim() || undefined,
      isTaxable: pricing.isTaxable ?? true,
      sizeChartId: this.showSizeChart() ? (variantsData.sizeChartId || null) : null,
      attributeValues: JSON.stringify(this.attributeValuesForm.value || {}),
      isFeatured: settings.isFeatured ?? false,
      isActive: settings.isActive ?? true,
      images: images,
      colors: colors.length > 0 ? colors : undefined,
      sizes: sizes.length > 0 ? sizes : undefined
    };

    const request = this.isEdit
      ? this.productService.update(this.productId!, productData)
      : this.productService.create(productData);

    request.subscribe({
      next: () => {
        this.snackBar.open(
          `Product ${this.isEdit ? 'updated' : 'created'} successfully`,
          'Close',
          { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' }
        );
        this.router.navigate(['/products']);
      },
      error: (error) => {
        this.saving = false;
        this.snackBar.open(
          error.error?.message || error.message || `Failed to ${this.isEdit ? 'update' : 'create'} product`,
          'Close',
          { duration: 5000, horizontalPosition: 'end', verticalPosition: 'top' }
        );
      }
    });
  }

  private generateSlug(name: string): string {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }
}
