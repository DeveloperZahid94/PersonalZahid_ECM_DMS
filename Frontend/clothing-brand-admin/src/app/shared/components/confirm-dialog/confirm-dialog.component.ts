import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  confirmColor?: 'primary' | 'accent' | 'warn';
  icon?: string;
}

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule
  ],
  template: `
    <div class="confirm-dialog-container">
      <!-- Icon Section -->
      <div class="icon-section">
        @if (data.confirmColor === 'warn') {
          <div class="icon-wrapper danger">
            <i class="bi bi-exclamation-triangle"></i>
          </div>
        } @else {
          <div class="icon-wrapper info">
            <i class="bi bi-question-circle"></i>
          </div>
        }
      </div>

      <!-- Content Section -->
      <div class="content-section">
        <h2 class="dialog-title" style="color: #111827 !important; font-size: 1.25rem !important; font-weight: 600 !important; display: block !important; visibility: visible !important; margin-bottom: 0.75rem;">
          {{ data.title }}
        </h2>
        <p class="dialog-message">{{ data.message }}</p>
      </div>

      <!-- Actions Section -->
      <div class="actions-section">
        <button type="button"
                class="btn btn-cancel"
                mat-dialog-close
                style="background: #ffffff !important; color: #374151 !important; border: 1px solid #d1d5db !important;">
          <span style="color: #374151 !important; display: inline !important; visibility: visible !important;">
            {{ data.cancelText || 'Cancel' }}
          </span>
        </button>
        <button type="button"
                class="btn"
                [class.btn-danger]="data.confirmColor === 'warn'"
                [class.btn-primary]="data.confirmColor !== 'warn'"
                [mat-dialog-close]="true"
                [style]="data.confirmColor === 'warn'
                  ? 'background: #dc3545 !important; color: #ffffff !important; border: none !important;'
                  : 'background: linear-gradient(180deg, var(--adm-accent-lit), var(--adm-accent)) !important; color: #ffffff !important; border: none !important;'">
          <span style="color: #ffffff !important; display: inline !important; visibility: visible !important;">
            {{ data.confirmText || 'Confirm' }}
          </span>
        </button>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
    }

    .confirm-dialog-container {
      padding: 2rem;
      text-align: center;
      max-width: 450px;
      background: #ffffff;
      border-radius: 8px;
    }

    .icon-section {
      margin-bottom: 1.5rem;
      display: flex;
      justify-content: center;
    }

    .icon-wrapper {
      width: 64px;
      height: 64px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      animation: scaleIn 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .icon-wrapper.danger {
      background: linear-gradient(135deg, #fee2e2 0%, #fecaca 100%);
      border: 2px solid #fca5a5;
    }

    .icon-wrapper.info {
      background: linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%);
      border: 2px solid #93c5fd;
    }

    .icon-wrapper i {
      font-size: 2rem;
    }

    .icon-wrapper.danger i {
      color: #dc2626;
    }

    .icon-wrapper.info i {
      color: #2563eb;
    }

    .content-section {
      margin-bottom: 2rem;
    }

    .dialog-title {
      font-size: 1.25rem;
      font-weight: 600;
      color: var(--adm-ink);
      margin-bottom: 0.75rem;
      line-height: 1.4;
    }

    .dialog-message {
      font-size: 0.9375rem;
      color: var(--adm-muted);
      line-height: 1.6;
      margin: 0;
    }

    .actions-section {
      display: flex;
      gap: 0.75rem;
      justify-content: center;
    }

    .btn {
      padding: 0.625rem 1.5rem !important;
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
    }

    .btn span {
      display: inline !important;
      visibility: visible !important;
      opacity: 1 !important;
    }

    .btn-cancel {
      background: #ffffff !important;
      color: var(--adm-ink-2) !important;
      border: 1px solid var(--adm-line-strong) !important;
    }

    .btn-cancel:hover {
      background: var(--adm-surface-2) !important;
      border-color: var(--adm-line-strong) !important;
    }

    .btn-danger {
      background: #dc3545 !important;
      color: #ffffff !important;
    }

    .btn-danger:hover {
      background: #bb2d3b !important;
      box-shadow: 0 4px 12px rgba(220, 53, 69, 0.3);
    }

    .btn-primary {
      background: var(--adm-accent) !important;
      color: #ffffff !important;
    }

    .btn-primary:hover {
      background: var(--adm-accent-strong) !important;
      box-shadow: 0 4px 12px rgba(var(--adm-accent-rgb), 0.3);
    }

    @keyframes scaleIn {
      from {
        transform: scale(0);
        opacity: 0;
      }
      to {
        transform: scale(1);
        opacity: 1;
      }
    }
  `]
})
export class ConfirmDialogComponent {
  data = inject<ConfirmDialogData>(MAT_DIALOG_DATA);
}
