import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { TaxClassService } from '../../../core/services/tax-class.service';
import { TaxClassDto, TaxClassSaveDto } from '../../../core/models';

@Component({
  selector: 'app-tax-class-form-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatSnackBarModule
  ],
  template: `
    <div class="dialog-container">
      <div class="dialog-header">
        <h2 class="modal-title mb-0">
          <i class="bi bi-percent me-2 text-primary"></i>
          {{ isEdit ? 'Edit Tax Class' : 'Add Tax Class' }}
        </h2>
        <button type="button" class="btn-close" mat-dialog-close aria-label="Close"></button>
      </div>

      <div class="dialog-body">
        <form [formGroup]="form">
          <div class="form-group mb-3">
            <label class="form-label">
              Name <span class="text-danger">*</span>
            </label>
            <input type="text"
                   class="form-control"
                   formControlName="name"
                   placeholder="e.g., GST 12%"
                   [class.is-invalid]="form.get('name')?.invalid && form.get('name')?.touched">
            @if (form.get('name')?.hasError('required') && form.get('name')?.touched) {
              <div class="invalid-feedback d-block">Name is required</div>
            }
          </div>

          <div class="form-group mb-3">
            <label class="form-label">
              Rate (%) <span class="text-danger">*</span>
            </label>
            <div class="input-group">
              <input type="number"
                     class="form-control"
                     formControlName="ratePercent"
                     min="0"
                     max="100"
                     step="0.01"
                     placeholder="0.00"
                     [class.is-invalid]="form.get('ratePercent')?.invalid && form.get('ratePercent')?.touched">
              <span class="input-group-text">%</span>
            </div>
            @if (form.get('ratePercent')?.hasError('required') && form.get('ratePercent')?.touched) {
              <div class="invalid-feedback d-block">Rate is required</div>
            }
            @if (form.get('ratePercent')?.hasError('min') || form.get('ratePercent')?.hasError('max')) {
              <div class="invalid-feedback d-block">Rate must be between 0 and 100</div>
            }
            <small class="form-text text-muted">
              For GST, this is the total slab rate. CGST + SGST split (or IGST) is calculated automatically at checkout.
            </small>
          </div>

          <div class="form-group mb-3">
            <label class="form-label">Description</label>
            <textarea class="form-control"
                      formControlName="description"
                      rows="2"
                      placeholder="Optional notes about what this tax class applies to..."></textarea>
          </div>

          <div class="status-section">
            <div class="form-check form-switch d-flex align-items-center">
              <input class="form-check-input me-2"
                     type="checkbox"
                     formControlName="isActive"
                     id="isActiveSwitch">
              <label class="form-check-label" for="isActiveSwitch">
                <span class="status-badge" [class.active]="form.get('isActive')?.value">
                  {{ form.get('isActive')?.value ? 'Active' : 'Inactive' }}
                </span>
                <small class="ms-2 text-muted">Inactive tax classes are hidden from product assignment</small>
              </label>
            </div>
          </div>
        </form>
      </div>

      <div class="dialog-footer">
        <button type="button"
                class="btn btn-cancel"
                mat-dialog-close
                [disabled]="saving">
          Cancel
        </button>
        <button type="button"
                class="btn btn-save"
                (click)="save()"
                [disabled]="saving || !form.valid">
          @if (saving) {
            <span class="spinner-border spinner-border-sm me-2"></span>
            {{ isEdit ? 'Updating...' : 'Saving...' }}
          } @else {
            {{ isEdit ? 'Update' : 'Save' }}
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

    .dialog-container {
      display: flex;
      flex-direction: column;
      max-height: 85vh;
      background: #ffffff;
      border-radius: 8px;
      overflow: hidden;
    }

    .dialog-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1.25rem 1.75rem;
      border-bottom: 1px solid var(--adm-line);
      background: #ffffff;
      flex-shrink: 0;
    }

    .modal-title {
      font-size: 1.15rem;
      font-weight: 600;
      color: var(--adm-ink);
      margin: 0;
    }

    .btn-close {
      opacity: 0.4;
      padding: 0;
      background: none;
      border: none;
      transition: opacity 0.2s ease;
    }

    .btn-close:hover { opacity: 0.8; }

    .dialog-body {
      flex: 1 1 auto;
      overflow-y: auto;
      padding: 1.75rem;
      background: #ffffff;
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

    .form-control:focus {
      border-color: var(--adm-accent);
      box-shadow: 0 0 0 3px rgba(var(--adm-accent-rgb), 0.1);
      outline: none;
    }

    .input-group .form-control { border-right: none; }
    .input-group-text {
      background: var(--adm-surface-3);
      border: 1px solid var(--adm-line-strong);
      border-left: none;
      color: var(--adm-ink-2);
      font-weight: 500;
    }

    .form-text {
      display: block;
      margin-top: 0.375rem;
      font-size: 0.75rem;
      color: var(--adm-muted);
    }

    .invalid-feedback {
      margin-top: 0.375rem;
      font-size: 0.75rem;
      color: #ef4444;
    }

    .status-section {
      padding: 0.875rem 1rem;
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

    .dialog-footer {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
      padding: 1rem 1.75rem;
      border-top: 1px solid var(--adm-line);
      background: var(--adm-surface-2);
      flex-shrink: 0;
    }

    .btn {
      padding: 0.55rem 1.25rem;
      font-size: 0.875rem;
      font-weight: 500;
      border-radius: 6px;
      border: none;
      cursor: pointer;
      transition: all 0.2s ease;
      min-width: 100px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .btn-cancel {
      background: #ffffff;
      color: var(--adm-ink-2);
      border: 1px solid var(--adm-line-strong);
    }

    .btn-cancel:hover:not(:disabled) {
      background: var(--adm-surface-3);
      border-color: var(--adm-line-strong);
    }

    .btn-save {
      background: var(--adm-accent);
      color: #ffffff;
    }

    .btn-save:hover:not(:disabled) {
      background: var(--adm-accent-strong);
      box-shadow: 0 2px 8px rgba(var(--adm-accent-rgb), 0.3);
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
  `]
})
export class TaxClassFormDialogComponent {
  private fb = inject(FormBuilder);
  private taxClassService = inject(TaxClassService);
  private dialogRef = inject(MatDialogRef<TaxClassFormDialogComponent>);
  private snackBar = inject(MatSnackBar);
  data = inject<TaxClassDto | null>(MAT_DIALOG_DATA);

  form: FormGroup;
  saving = false;
  isEdit = false;

  constructor() {
    this.isEdit = !!this.data;

    this.form = this.fb.group({
      name: [this.data?.name || '', Validators.required],
      ratePercent: [this.data?.ratePercent ?? 0, [Validators.required, Validators.min(0), Validators.max(100)]],
      description: [this.data?.description || ''],
      isActive: [this.data?.isActive ?? true]
    });
  }

  save(): void {
    if (this.form.invalid) {
      this.snackBar.open('Please fix form errors before saving', 'Close', {
        duration: 3000, horizontalPosition: 'end', verticalPosition: 'top'
      });
      return;
    }

    const v = this.form.value;
    const dto: TaxClassSaveDto = {
      name: v.name?.trim(),
      ratePercent: Number(v.ratePercent),
      description: v.description?.trim() || undefined,
      isActive: v.isActive ?? true
    };

    if (!dto.name) {
      this.snackBar.open('Name cannot be empty', 'Close', { duration: 3000 });
      return;
    }

    this.saving = true;

    const request = this.isEdit
      ? this.taxClassService.update(this.data!.id, dto)
      : this.taxClassService.create(dto);

    request.subscribe({
      next: () => {
        this.snackBar.open(
          `Tax class ${this.isEdit ? 'updated' : 'created'} successfully`,
          'Close',
          { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' }
        );
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.saving = false;
        this.snackBar.open(
          err.error?.message || err.message || `Failed to ${this.isEdit ? 'update' : 'create'} tax class`,
          'Close',
          { duration: 5000, horizontalPosition: 'end', verticalPosition: 'top' }
        );
      }
    });
  }
}
