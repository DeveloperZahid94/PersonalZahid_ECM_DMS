import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { SizeChartService } from '../../core/services/size-chart.service';
import {
  SizeChart, SizeChartSummary, SizeChartRow, SizeChartSave, SizeChartUnit
} from '../../core/models/size-chart.model';

/**
 * Admin page for managing reusable size-chart templates. Two-column layout:
 *   - Left: list of charts (click to edit, plus a "+ New chart" button)
 *   - Right: editor for the active chart — name, description, unit, plus a
 *     spreadsheet-style rows editor with the 5 fixed measurement columns.
 *
 * Saving REPLACES the row set on the server (simplest, matches the form's
 * "submit everything" model).
 */
@Component({
  selector: 'app-size-charts',
  standalone: true,
  imports: [CommonModule, FormsModule, MatSnackBarModule],
  template: `
    <div class="charts-page">
      <header class="page-header">
        <div>
          <h1><i class="bi bi-rulers"></i> Size Charts</h1>
          <p class="subtitle">Reusable measurement tables that products can share.</p>
        </div>
        <button class="btn btn-primary" (click)="startNewChart()">
          <i class="bi bi-plus-lg me-2"></i> New chart
        </button>
      </header>

      <div class="layout">
        <!-- List -->
        <aside class="chart-list">
          @if (loadingList()) {
            <div class="empty"><span class="spinner"></span><span>Loading…</span></div>
          } @else if (charts().length === 0 && !isNewChart()) {
            <div class="empty">
              <i class="bi bi-rulers"></i>
              <p>No size charts yet. Click <strong>New chart</strong> to create one.</p>
            </div>
          } @else {
            <ul class="chart-items">
              @for (c of charts(); track c.id) {
                <li class="chart-item"
                    [class.active]="!isNewChart() && selectedId() === c.id"
                    (click)="selectChart(c.id)">
                  <div class="item-name">
                    {{ c.name }}
                    @if (!c.isActive) { <span class="badge-inactive">Inactive</span> }
                  </div>
                  <div class="item-meta">
                    {{ c.rowCount }} size{{ c.rowCount === 1 ? '' : 's' }} · {{ c.unit }}
                  </div>
                </li>
              }
            </ul>
          }
        </aside>

        <!-- Editor -->
        <section class="chart-editor">
          @if (!editing() && !isNewChart()) {
            <div class="editor-empty">
              <i class="bi bi-arrow-left-circle"></i>
              <h3>Pick a chart on the left</h3>
              <p>Or click <strong>New chart</strong> to create your first size chart.</p>
            </div>
          } @else if (editing()) {
            <header class="editor-header">
              <h2>{{ isNewChart() ? 'New size chart' : 'Edit chart' }}</h2>
              <div class="editor-actions">
                @if (!isNewChart()) {
                  <button class="btn btn-outline-danger btn-sm" (click)="confirmDelete()" [disabled]="saving()">
                    <i class="bi bi-trash"></i> Delete
                  </button>
                }
                <button class="btn btn-light btn-sm" (click)="cancelEdit()" [disabled]="saving()">Cancel</button>
                <button class="btn btn-primary btn-sm" (click)="save()" [disabled]="saving() || !isValid()">
                  @if (saving()) {
                    <span class="spinner-sm"></span> Saving…
                  } @else {
                    <i class="bi bi-check-lg me-1"></i> Save
                  }
                </button>
              </div>
            </header>

            <div class="editor-body">
              <div class="form-grid">
                <div class="form-group">
                  <label>Chart name <span class="req">*</span></label>
                  <input type="text" [(ngModel)]="editing()!.name" placeholder="e.g. Men's T-Shirt" maxlength="120" />
                </div>
                <div class="form-group">
                  <label>Unit <span class="req">*</span></label>
                  <select [(ngModel)]="editing()!.unit">
                    <option value="cm">Centimeters (cm)</option>
                    <option value="in">Inches (in)</option>
                  </select>
                </div>
                <div class="form-group full-width">
                  <label>Description</label>
                  <input type="text" [(ngModel)]="editing()!.description" placeholder="Optional — helpful note shown to admins only." maxlength="2000" />
                </div>
                <div class="form-group">
                  <label class="checkbox-label">
                    <input type="checkbox" [(ngModel)]="editing()!.isActive" />
                    <span>Active (shown in product dropdown)</span>
                  </label>
                </div>
              </div>

              <!-- Rows editor -->
              <div class="rows-section">
                <div class="rows-header">
                  <h3>Measurement rows</h3>
                  <button class="btn btn-light btn-sm" (click)="addRow()">
                    <i class="bi bi-plus-lg"></i> Add size
                  </button>
                </div>

                @if (editing()!.rows.length === 0) {
                  <div class="rows-empty">
                    No sizes yet. Click <strong>Add size</strong> to start filling the chart.
                  </div>
                } @else {
                  <div class="rows-table-wrap">
                    <table class="rows-table">
                      <thead>
                        <tr>
                          <th style="width: 56px;"></th>
                          <th>Size</th>
                          <th>Chest</th>
                          <th>Waist</th>
                          <th>Hip</th>
                          <th>Length</th>
                          <th>Sleeve</th>
                          <th style="width: 44px;"></th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (row of editing()!.rows; track $index; let i = $index) {
                          <tr>
                            <td>
                              <div class="reorder">
                                <button class="reorder-btn" (click)="moveRow(i, -1)" [disabled]="i === 0" title="Move up" aria-label="Move up">
                                  <i class="bi bi-chevron-up"></i>
                                </button>
                                <button class="reorder-btn" (click)="moveRow(i, 1)" [disabled]="i === editing()!.rows.length - 1" title="Move down" aria-label="Move down">
                                  <i class="bi bi-chevron-down"></i>
                                </button>
                              </div>
                            </td>
                            <td>
                              <input type="text" class="cell size-cell"
                                     [(ngModel)]="row.sizeLabel"
                                     placeholder="e.g. M"
                                     maxlength="40" />
                            </td>
                            <td><input type="number" class="cell" [(ngModel)]="row.chest" min="0" max="999" step="0.5" placeholder="—" /></td>
                            <td><input type="number" class="cell" [(ngModel)]="row.waist" min="0" max="999" step="0.5" placeholder="—" /></td>
                            <td><input type="number" class="cell" [(ngModel)]="row.hip" min="0" max="999" step="0.5" placeholder="—" /></td>
                            <td><input type="number" class="cell" [(ngModel)]="row.length" min="0" max="999" step="0.5" placeholder="—" /></td>
                            <td><input type="number" class="cell" [(ngModel)]="row.sleeve" min="0" max="999" step="0.5" placeholder="—" /></td>
                            <td>
                              <button class="row-delete" (click)="removeRow(i)" title="Delete row" aria-label="Delete row">
                                <i class="bi bi-trash"></i>
                              </button>
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                  <p class="rows-hint">All measurement values are in {{ editing()!.unit === 'cm' ? 'centimeters' : 'inches' }}. Leave blank for "not applicable".</p>
                }
              </div>
            </div>
          }
        </section>
      </div>

      @if (pendingDelete()) {
        <div class="modal-backdrop" (click)="cancelDelete()">
          <div class="modal-card" (click)="$event.stopPropagation()">
            <div class="modal-icon"><i class="bi bi-exclamation-triangle-fill"></i></div>
            <h3>Delete this size chart?</h3>
            <p>
              Deleting <strong>{{ pendingDelete()!.name }}</strong> will remove it from every
              product currently using it. Existing orders are not affected.
            </p>
            <div class="modal-actions">
              <button class="btn btn-light" (click)="cancelDelete()" [disabled]="deleting()">Cancel</button>
              <button class="btn btn-danger" (click)="performDelete()" [disabled]="deleting()">
                @if (deleting()) { <span class="spinner-sm"></span> Deleting… }
                @else { <i class="bi bi-trash"></i> Delete }
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .charts-page { padding: 1.25rem; max-width: 1400px; margin: 0 auto; }
    .page-header {
      display: flex; justify-content: space-between; align-items: center;
      margin-bottom: 1rem;
    }
    .page-header h1 {
      font-size: 1.5rem; font-weight: 600; color: var(--adm-ink);
      margin: 0 0 0.25rem; display: flex; align-items: center; gap: 0.5rem;
    }
    .page-header h1 i { color: var(--primary-color, var(--adm-accent)); }
    .subtitle { color: var(--adm-muted); font-size: 0.875rem; margin: 0; }

    .layout {
      display: grid;
      grid-template-columns: 320px 1fr;
      gap: 1rem;
      min-height: 540px;
    }
    @media (max-width: 900px) { .layout { grid-template-columns: 1fr; } }

    .chart-list, .chart-editor {
      background: white;
      border-radius: 12px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .empty, .editor-empty {
      flex: 1;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: 0.5rem; padding: 2rem; text-align: center;
      color: var(--adm-faint);
    }
    .empty i, .editor-empty i { font-size: 2.5rem; color: #cbd5e1; }
    .editor-empty h3 { margin: 0; color: var(--adm-ink-2); font-size: 1.0625rem; }
    .editor-empty p { margin: 0; font-size: 0.875rem; }

    .spinner {
      width: 18px; height: 18px;
      border: 2px solid var(--adm-line-strong); border-top-color: var(--primary-color, var(--adm-accent));
      border-radius: 50%; animation: spin 0.8s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }

    /* Chart list */
    .chart-items { list-style: none; margin: 0; padding: 0.5rem; overflow-y: auto; flex: 1; }
    .chart-item {
      padding: 0.6875rem 0.875rem;
      border-radius: 8px;
      cursor: pointer;
      transition: background 0.15s ease;
    }
    .chart-item:hover { background: var(--adm-surface-2); }
    .chart-item.active { background: var(--adm-accent-soft); }
    .item-name {
      font-size: 0.9375rem; font-weight: 500; color: var(--adm-ink);
      display: flex; align-items: center; gap: 0.5rem;
    }
    .item-meta { font-size: 0.75rem; color: var(--adm-muted); margin-top: 0.125rem; }
    .badge-inactive {
      background: #fef3c7; color: #92400e;
      padding: 0.0625rem 0.4375rem;
      font-size: 0.6875rem;
      border-radius: 999px;
    }

    /* Editor */
    .editor-header {
      display: flex; justify-content: space-between; align-items: center;
      padding: 0.875rem 1.25rem;
      border-bottom: 1px solid var(--adm-line);
      gap: 0.5rem; flex-wrap: wrap;
    }
    .editor-header h2 { margin: 0; font-size: 1.125rem; color: var(--adm-ink); }
    .editor-actions { display: flex; gap: 0.5rem; align-items: center; }

    .editor-body {
      flex: 1; overflow-y: auto;
      padding: 1.25rem;
    }

    .form-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
      margin-bottom: 1.5rem;
    }
    .form-group { display: flex; flex-direction: column; gap: 0.375rem; }
    .form-group.full-width { grid-column: 1 / -1; }
    .form-group label {
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--adm-ink-2);
    }
    .form-group label.checkbox-label {
      flex-direction: row; align-items: center; gap: 0.5rem;
      font-weight: 500; cursor: pointer;
    }
    .form-group input[type="text"],
    .form-group input[type="number"],
    .form-group select {
      width: 100%; box-sizing: border-box;
      padding: 0.5625rem 0.75rem;
      border: 1px solid var(--adm-line); border-radius: 8px;
      font-size: 0.9375rem; color: var(--adm-ink); background: white;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .form-group input:focus, .form-group select:focus {
      outline: none;
      border-color: var(--primary-color, var(--adm-accent-strong));
      box-shadow: 0 0 0 3px rgba(var(--adm-accent-rgb), 0.1);
    }
    .req { color: #dc2626; }

    /* Rows */
    .rows-section { margin-top: 0.5rem; }
    .rows-header {
      display: flex; justify-content: space-between; align-items: center;
      margin-bottom: 0.75rem;
    }
    .rows-header h3 { margin: 0; font-size: 1rem; color: var(--adm-ink); }
    .rows-empty {
      padding: 1.5rem;
      background: var(--adm-surface-2);
      border: 1px dashed var(--adm-line-strong);
      border-radius: 10px;
      text-align: center;
      color: var(--adm-muted);
      font-size: 0.875rem;
    }

    .rows-table-wrap { overflow-x: auto; }
    .rows-table {
      width: 100%;
      border-collapse: separate;
      border-spacing: 0;
      font-size: 0.875rem;
    }
    .rows-table thead th {
      text-align: left;
      padding: 0.5rem 0.5rem;
      color: var(--adm-ink-2); font-weight: 600;
      background: var(--adm-surface-2);
      border-bottom: 1px solid var(--adm-line);
      white-space: nowrap;
    }
    .rows-table tbody td {
      padding: 0.375rem 0.5rem;
      border-bottom: 1px solid var(--adm-line);
      vertical-align: middle;
    }
    .cell {
      width: 100%; box-sizing: border-box;
      padding: 0.4375rem 0.625rem;
      border: 1px solid var(--adm-line); border-radius: 6px;
      font-size: 0.875rem;
    }
    .cell:focus {
      outline: none; border-color: var(--primary-color, var(--adm-accent-strong));
      box-shadow: 0 0 0 2px rgba(var(--adm-accent-rgb), 0.1);
    }
    .size-cell { font-weight: 600; }

    .reorder { display: flex; flex-direction: column; gap: 1px; }
    .reorder-btn {
      width: 22px; height: 18px;
      border: 1px solid var(--adm-line); background: white;
      color: var(--adm-muted); cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      padding: 0;
    }
    .reorder-btn:first-child { border-radius: 4px 4px 0 0; }
    .reorder-btn:last-child { border-radius: 0 0 4px 4px; border-top: none; }
    .reorder-btn:hover:not(:disabled) { background: var(--adm-surface-3); color: var(--adm-ink); }
    .reorder-btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .reorder-btn i { font-size: 0.625rem; }

    .row-delete {
      width: 30px; height: 30px;
      border: none; background: transparent; cursor: pointer;
      color: var(--adm-faint); border-radius: 6px;
      display: flex; align-items: center; justify-content: center;
    }
    .row-delete:hover { background: #fee2e2; color: #dc2626; }

    .rows-hint {
      font-size: 0.75rem;
      color: var(--adm-faint);
      margin: 0.625rem 0 0;
    }

    /* Confirm delete modal */
    .modal-backdrop {
      position: fixed; inset: 0;
      background: rgba(15, 23, 42, 0.55);
      display: flex; align-items: center; justify-content: center;
      z-index: 2000; padding: 1rem;
    }
    .modal-card {
      background: white; border-radius: 14px;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.25);
      max-width: 420px; width: 100%;
      padding: 1.5rem; text-align: center;
    }
    .modal-icon {
      width: 56px; height: 56px; border-radius: 50%;
      background: #fef3c7; color: #b45309;
      font-size: 1.625rem; margin: 0 auto 0.75rem;
      display: flex; align-items: center; justify-content: center;
    }
    .modal-card h3 { margin: 0 0 0.5rem; font-size: 1.125rem; color: var(--adm-ink); }
    .modal-card p { margin: 0 0 1.25rem; font-size: 0.875rem; color: var(--adm-ink-2); line-height: 1.5; }
    .modal-actions { display: flex; gap: 0.625rem; justify-content: flex-end; }
    .spinner-sm {
      width: 14px; height: 14px;
      border: 2px solid rgba(255, 255, 255, 0.4);
      border-top-color: white;
      border-radius: 50%;
      animation: spin 0.7s linear infinite;
      display: inline-block;
    }
  `]
})
export class SizeChartsComponent implements OnInit {
  private service = inject(SizeChartService);
  private snackBar = inject(MatSnackBar);

  charts = signal<SizeChartSummary[]>([]);
  loadingList = signal(false);

  // Editor state — either editing an existing chart (selectedId set) or
  // creating a new one (isNewChart true).
  selectedId = signal<string | null>(null);
  isNewChart = signal(false);
  editing = signal<SizeChartSave | null>(null);

  saving = signal(false);
  pendingDelete = signal<SizeChartSummary | null>(null);
  deleting = signal(false);

  // Active when the editor has either a new chart in progress OR an existing
  // chart loaded.
  hasEditor = computed(() => this.editing() !== null);

  isValid = computed(() => {
    const e = this.editing();
    if (!e) return false;
    if (!e.name.trim()) return false;
    // Every row must have a size label.
    return e.rows.every(r => r.sizeLabel.trim().length > 0);
  });

  ngOnInit(): void {
    this.refresh();
  }

  refresh(): void {
    this.loadingList.set(true);
    this.service.listSummaries(true).subscribe({
      next: list => {
        this.charts.set(list);
        this.loadingList.set(false);
      },
      error: () => this.loadingList.set(false)
    });
  }

  startNewChart(): void {
    this.selectedId.set(null);
    this.isNewChart.set(true);
    this.editing.set({
      name: '',
      description: '',
      unit: 'cm',
      isActive: true,
      rows: [
        // Sensible starter rows so admin sees the shape immediately.
        { sizeLabel: 'S',  chest: null, waist: null, hip: null, length: null, sleeve: null, displayOrder: 0 },
        { sizeLabel: 'M',  chest: null, waist: null, hip: null, length: null, sleeve: null, displayOrder: 1 },
        { sizeLabel: 'L',  chest: null, waist: null, hip: null, length: null, sleeve: null, displayOrder: 2 }
      ]
    });
  }

  selectChart(id: string): void {
    this.isNewChart.set(false);
    this.selectedId.set(id);
    this.editing.set(null);
    this.service.getById(id).subscribe({
      next: chart => {
        if (!chart) return;
        this.editing.set({
          name: chart.name,
          description: chart.description ?? '',
          unit: chart.unit,
          isActive: chart.isActive,
          rows: chart.rows.map(r => ({ ...r }))
        });
      },
      error: () => this.snackBar.open('Failed to load chart.', 'Close', { duration: 4000 })
    });
  }

  addRow(): void {
    this.editing.update(e => {
      if (!e) return e;
      return {
        ...e,
        rows: [...e.rows, {
          sizeLabel: '',
          chest: null, waist: null, hip: null, length: null, sleeve: null,
          displayOrder: e.rows.length
        }]
      };
    });
  }

  removeRow(index: number): void {
    this.editing.update(e => {
      if (!e) return e;
      const next = [...e.rows];
      next.splice(index, 1);
      return { ...e, rows: next.map((r, i) => ({ ...r, displayOrder: i })) };
    });
  }

  moveRow(index: number, direction: -1 | 1): void {
    this.editing.update(e => {
      if (!e) return e;
      const next = [...e.rows];
      const target = index + direction;
      if (target < 0 || target >= next.length) return e;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...e, rows: next.map((r, i) => ({ ...r, displayOrder: i })) };
    });
  }

  save(): void {
    const e = this.editing();
    if (!e || !this.isValid() || this.saving()) return;

    this.saving.set(true);
    const payload: SizeChartSave = {
      name: e.name.trim(),
      description: e.description?.trim() || undefined,
      unit: e.unit,
      isActive: e.isActive,
      rows: e.rows.map((r, i) => ({
        sizeLabel: r.sizeLabel.trim(),
        chest:  this.coerceNumber(r.chest),
        waist:  this.coerceNumber(r.waist),
        hip:    this.coerceNumber(r.hip),
        length: this.coerceNumber(r.length),
        sleeve: this.coerceNumber(r.sleeve),
        displayOrder: i
      }))
    };

    const action$ = this.isNewChart()
      ? this.service.create(payload)
      : this.service.update(this.selectedId()!, payload);

    action$.subscribe({
      next: saved => {
        this.saving.set(false);
        this.snackBar.open(this.isNewChart() ? 'Size chart created.' : 'Size chart saved.',
          'Close', { duration: 3000 });
        this.isNewChart.set(false);
        this.selectedId.set(saved.id);
        this.refresh();
        // Reload editor from the freshly-saved version so row ids appear.
        this.selectChart(saved.id);
      },
      error: err => {
        this.saving.set(false);
        this.snackBar.open(err?.error?.message || err?.message || 'Failed to save.',
          'Close', { duration: 5000 });
      }
    });
  }

  cancelEdit(): void {
    if (this.saving()) return;
    if (this.isNewChart()) {
      this.editing.set(null);
      this.isNewChart.set(false);
    } else if (this.selectedId()) {
      this.selectChart(this.selectedId()!);
    }
  }

  confirmDelete(): void {
    const id = this.selectedId();
    if (!id) return;
    const summary = this.charts().find(c => c.id === id);
    if (summary) this.pendingDelete.set(summary);
  }

  cancelDelete(): void {
    if (this.deleting()) return;
    this.pendingDelete.set(null);
  }

  performDelete(): void {
    const target = this.pendingDelete();
    if (!target || this.deleting()) return;
    this.deleting.set(true);
    this.service.delete(target.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.pendingDelete.set(null);
        this.snackBar.open('Size chart deleted.', 'Close', { duration: 3000 });
        if (this.selectedId() === target.id) {
          this.selectedId.set(null);
          this.editing.set(null);
        }
        this.refresh();
      },
      error: err => {
        this.deleting.set(false);
        this.snackBar.open(err?.error?.message || 'Failed to delete.',
          'Close', { duration: 5000 });
      }
    });
  }

  /**
   * Number inputs from forms may surface "" or null when cleared. Normalize
   * to null so we don't send NaN to the server.
   */
  private coerceNumber(v: number | null | undefined | string): number | null {
    if (v === null || v === undefined || v === '') return null;
    const n = typeof v === 'number' ? v : parseFloat(String(v));
    return Number.isFinite(n) ? n : null;
  }
}
