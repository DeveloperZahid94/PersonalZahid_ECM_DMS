import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AdminAlertService } from '../../../core/services/admin-alert.service';
import { AdminAlert } from '../../../core/models';

@Component({
  selector: 'app-admin-alerts',
  standalone: true,
  imports: [CommonModule, RouterLink, ReactiveFormsModule, MatSnackBarModule],
  template: `
    <div class="aa-page">
      <div class="aa-header">
        <a routerLink="/super-admin/dashboard" class="back-link"><i class="bi bi-arrow-left"></i> SuperAdmin</a>
        <h1>Admin Alerts</h1>
        <p>Send a message that shows as a banner to all admins — e.g. a payment reminder.</p>
      </div>

      <!-- Composer -->
      <form class="aa-card" [formGroup]="form">
        <h3>{{ editingId() ? 'Edit alert' : 'New alert' }}</h3>
        <label>Message <span class="req">*</span></label>
        <textarea class="ctrl" rows="2" formControlName="message" placeholder="e.g. Your monthly hosting payment is due on the 5th. Please clear it to avoid interruption."></textarea>

        <div class="grid">
          <div>
            <label>Type</label>
            <select class="ctrl" formControlName="level">
              <option value="info">Info (blue)</option>
              <option value="warning">Warning (amber)</option>
              <option value="payment">Payment (red)</option>
            </select>
          </div>
          <div>
            <label>Button label <span class="muted">(optional)</span></label>
            <input class="ctrl" formControlName="actionLabel" placeholder="e.g. Pay now">
          </div>
          <div>
            <label>Button link <span class="muted">(optional)</span></label>
            <input class="ctrl" formControlName="actionUrl" placeholder="https://…  (leave blank = dismiss button)">
          </div>
        </div>

        <div class="aa-actions">
          <label class="chk"><input type="checkbox" formControlName="isActive"> Active (visible to admins)</label>
          <div class="d-flex gap-2">
            @if (editingId()) { <button type="button" class="btn-ghost" (click)="resetForm()">Cancel</button> }
            <button type="button" class="btn-primary" (click)="save()" [disabled]="saving() || !form.get('message')?.value?.trim()">
              @if (saving()) { <span class="spinner sm"></span> }
              {{ editingId() ? 'Update alert' : 'Send alert' }}
            </button>
          </div>
        </div>
      </form>

      <!-- List -->
      <h3 class="list-title">All alerts</h3>
      @if (loading()) {
        <div class="aa-empty"><div class="spinner"></div></div>
      } @else if (alerts().length === 0) {
        <div class="aa-empty"><i class="bi bi-megaphone"></i><p>No alerts yet.</p></div>
      } @else {
        <div class="aa-list">
          @for (a of alerts(); track a.id) {
            <div class="aa-row" [class.off]="!a.isActive">
              <span class="lvl-badge" [class]="'lvl-' + a.level">{{ a.level }}</span>
              <div class="aa-msg">
                <p>{{ a.message }}</p>
                @if (a.actionLabel) { <small>Button: {{ a.actionLabel }}{{ a.actionUrl ? ' → ' + a.actionUrl : '' }}</small> }
              </div>
              <label class="toggle-switch" title="Show/hide to admins">
                <input type="checkbox" [checked]="a.isActive" (change)="toggle(a)">
                <span class="slider"></span>
              </label>
              <button class="icon-btn" (click)="edit(a)" title="Edit"><i class="bi bi-pencil"></i></button>
              <button class="icon-btn del" (click)="remove(a)" title="Delete"><i class="bi bi-trash"></i></button>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .aa-page { max-width: 860px; margin: 0 auto; padding: 2rem 1.5rem 4rem; }
    .aa-header h1 { font-size: 1.5rem; font-weight: 700; color: var(--adm-ink); margin: .25rem 0; }
    .aa-header p { color: var(--adm-muted); margin: 0 0 1.25rem; }
    .back-link { color: var(--adm-accent); text-decoration: none; font-size: .8125rem; font-weight: 600; }
    .aa-card { background: #fff; border: 1px solid var(--adm-line); border-radius: 12px; padding: 1.5rem; margin-bottom: 2rem; }
    .aa-card h3 { font-size: 1.05rem; font-weight: 700; margin: 0 0 1rem; color: var(--adm-ink); }
    label { display: block; font-size: .8125rem; font-weight: 600; color: var(--adm-ink-2); margin: 0 0 .35rem; }
    .req { color: #dc2626; } .muted { color: var(--adm-faint); font-weight: 400; }
    .ctrl { width: 100%; padding: .55rem .75rem; border: 1px solid var(--adm-line-strong); border-radius: 6px; font-size: .875rem; }
    .ctrl:focus { border-color: var(--adm-accent); box-shadow: 0 0 0 3px rgba(var(--adm-accent-rgb), .1); outline: none; }
    textarea.ctrl { resize: vertical; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: .75rem; margin-top: .75rem; }
    @media(max-width:768px){ .grid { grid-template-columns: 1fr; } }
    .aa-actions { display: flex; justify-content: space-between; align-items: center; margin-top: 1.25rem; }
    .chk { display: flex; align-items: center; gap: .4rem; font-weight: 600; color: var(--adm-ink-2); margin: 0; }
    .btn-primary { display: inline-flex; align-items: center; gap: .4rem; background: var(--adm-accent); color: #fff; border: none; border-radius: 8px; padding: .6rem 1.1rem; font-weight: 600; cursor: pointer; }
    .btn-primary:hover:not(:disabled){ background: var(--adm-accent-strong); } .btn-primary:disabled { opacity: .5; cursor: not-allowed; }
    .btn-ghost { background: #fff; border: 1px solid var(--adm-line-strong); border-radius: 8px; padding: .55rem 1rem; font-weight: 600; color: var(--adm-ink-2); cursor: pointer; }

    .list-title { font-size: 1rem; font-weight: 700; color: var(--adm-ink); margin: 0 0 .75rem; }
    .aa-list { display: flex; flex-direction: column; gap: .5rem; }
    .aa-row { display: flex; align-items: center; gap: .85rem; background: #fff; border: 1px solid var(--adm-line); border-radius: 10px; padding: .85rem 1rem; }
    .aa-row.off { opacity: .6; }
    .aa-msg { flex: 1 1 auto; min-width: 0; } .aa-msg p { margin: 0; font-size: .9rem; color: var(--adm-ink); } .aa-msg small { color: var(--adm-faint); }
    .lvl-badge { flex: 0 0 auto; font-size: .68rem; font-weight: 800; text-transform: uppercase; padding: .2rem .5rem; border-radius: 4px; }
    .lvl-info { background: #dbeafe; color: #1e40af; } .lvl-warning { background: #fef3c7; color: #92400e; } .lvl-payment { background: #fee2e2; color: #991b1b; }
    .icon-btn { border: none; background: transparent; color: var(--adm-muted); cursor: pointer; padding: .35rem; border-radius: 6px; }
    .icon-btn:hover { background: var(--adm-surface-3); color: var(--adm-ink); } .icon-btn.del:hover { background: #fee2e2; color: #dc2626; }

    .toggle-switch { position: relative; display: inline-block; width: 42px; height: 22px; flex: 0 0 auto; }
    .toggle-switch input { opacity: 0; width: 0; height: 0; }
    .toggle-switch .slider { position: absolute; cursor: pointer; inset: 0; background: var(--adm-line-strong); border-radius: 22px; transition: .25s; }
    .toggle-switch .slider:before { content: ""; position: absolute; height: 16px; width: 16px; left: 3px; top: 3px; background: #fff; border-radius: 50%; transition: .25s; box-shadow: 0 1px 2px rgba(0,0,0,.25); }
    .toggle-switch input:checked + .slider { background: #22c55e; }
    .toggle-switch input:checked + .slider:before { transform: translateX(20px); }

    .aa-empty { text-align: center; padding: 3rem; color: var(--adm-faint); }
    .aa-empty i { font-size: 2.5rem; display: block; margin-bottom: .5rem; }
    .spinner { width: 2rem; height: 2rem; border: 3px solid var(--adm-line); border-top-color: var(--adm-accent); border-radius: 50%; animation: spin .7s linear infinite; margin: 0 auto; }
    .spinner.sm { width: .9rem; height: .9rem; border-width: 2px; display: inline-block; }
    @keyframes spin { to { transform: rotate(360deg); } }
  `]
})
export class AdminAlertsComponent implements OnInit {
  private fb = inject(FormBuilder);
  private service = inject(AdminAlertService);
  private snackBar = inject(MatSnackBar);

  loading = signal(true);
  saving = signal(false);
  editingId = signal<string | null>(null);
  alerts = signal<AdminAlert[]>([]);

  form: FormGroup = this.fb.group({
    message: ['', Validators.required],
    level: ['info'],
    actionLabel: [''],
    actionUrl: [''],
    isActive: [true]
  });

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.service.getAll(true).subscribe({
      next: res => { this.alerts.set(res.success ? res.data : []); this.loading.set(false); },
      error: () => { this.alerts.set([]); this.loading.set(false); }
    });
  }

  resetForm(): void {
    this.editingId.set(null);
    this.form.reset({ message: '', level: 'info', actionLabel: '', actionUrl: '', isActive: true });
  }

  edit(a: AdminAlert): void {
    this.editingId.set(a.id);
    this.form.patchValue({
      message: a.message, level: a.level,
      actionLabel: a.actionLabel || '', actionUrl: a.actionUrl || '', isActive: a.isActive
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  save(): void {
    if (this.form.invalid) return;
    const v = this.form.value;
    const payload = {
      message: v.message.trim(),
      level: v.level,
      actionLabel: v.actionLabel?.trim() || undefined,
      actionUrl: v.actionUrl?.trim() || undefined,
      isActive: v.isActive ?? true
    };
    this.saving.set(true);
    const id = this.editingId();
    const req = id ? this.service.update(id, payload) : this.service.create(payload);
    req.subscribe({
      next: (res: any) => {
        this.saving.set(false);
        this.snackBar.open(res?.message || 'Saved', 'Close', { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' });
        this.resetForm();
        this.load();
      },
      error: (err) => {
        this.saving.set(false);
        this.snackBar.open(err.error?.message || 'Failed to save alert', 'Close', { duration: 5000, horizontalPosition: 'end', verticalPosition: 'top' });
      }
    });
  }

  toggle(a: AdminAlert): void {
    const next = !a.isActive;
    this.alerts.update(list => list.map(x => x.id === a.id ? { ...x, isActive: next } : x));
    this.service.update(a.id, {
      message: a.message, level: a.level, actionLabel: a.actionLabel, actionUrl: a.actionUrl, isActive: next
    }).subscribe({
      next: () => this.snackBar.open(next ? 'Alert shown to admins' : 'Alert hidden', 'Close', { duration: 2500, horizontalPosition: 'end', verticalPosition: 'top' }),
      error: (err) => {
        this.alerts.update(list => list.map(x => x.id === a.id ? { ...x, isActive: a.isActive } : x));
        this.snackBar.open(err.error?.message || 'Failed to update', 'Close', { duration: 5000, horizontalPosition: 'end', verticalPosition: 'top' });
      }
    });
  }

  remove(a: AdminAlert): void {
    if (!confirm('Delete this alert permanently?')) return;
    this.service.delete(a.id).subscribe({
      next: (res: any) => { this.snackBar.open(res?.message || 'Deleted', 'Close', { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' }); this.load(); },
      error: (err) => this.snackBar.open(err.error?.message || 'Failed to delete', 'Close', { duration: 5000, horizontalPosition: 'end', verticalPosition: 'top' })
    });
  }
}
