import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { SuperAdminService } from '../../../core/services/super-admin.service';
import { DbAdminTable } from '../../../core/models/brand-settings.model';

@Component({
  selector: 'app-database-tools',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="container-fluid py-4">
      <!-- Header -->
      <div class="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
        <div>
          <h2 class="mb-1">Database Backup &amp; Tools</h2>
          <p class="text-muted mb-0">Back up the database, copy tables, and restore copies under new names.</p>
        </div>
        <a routerLink="/super-admin/dashboard" class="btn btn-outline-secondary">
          <i class="bi bi-arrow-left me-2"></i>Back to Dashboard
        </a>
      </div>

      <!-- Full backup -->
      <div class="card mb-4">
        <div class="card-body d-flex justify-content-between align-items-center flex-wrap gap-3">
          <div>
            <h5 class="mb-1"><i class="bi bi-download me-2"></i>Full Database Backup</h5>
            <p class="text-muted mb-0 small">Downloads a complete <code>.sql</code> dump (schema + data) to your computer.</p>
          </div>
          <button class="btn btn-primary" [disabled]="downloadingBackup()" (click)="downloadFullBackup()">
            @if (downloadingBackup()) {
              <span class="spinner-border spinner-border-sm me-2"></span>Preparing backup...
            } @else {
              <i class="bi bi-database-down me-2"></i>Download Backup
            }
          </button>
        </div>
      </div>

      <!-- Clone / restore -->
      <div class="card mb-4">
        <div class="card-header"><h5 class="mb-0"><i class="bi bi-files me-2"></i>Copy a Table to a New Name</h5></div>
        <div class="card-body">
          <p class="text-muted small">Creates a new table that's an exact copy of an existing one (e.g. restore <code>orders_bak_…</code> as <code>orders_restored</code>). It never overwrites an existing table.</p>
          <div class="row g-3 align-items-end">
            <div class="col-md-4">
              <label class="form-label">Source table</label>
              <select class="form-select" [(ngModel)]="cloneSource">
                <option value="">Select a table...</option>
                @for (t of tables(); track t.name) {
                  <option [value]="t.name">{{ t.name }} ({{ t.approxRows }} rows)</option>
                }
              </select>
            </div>
            <div class="col-md-4">
              <label class="form-label">New table name</label>
              <input type="text" class="form-control" [(ngModel)]="cloneNewName" placeholder="e.g. orders_restored">
            </div>
            <div class="col-md-2">
              <div class="form-check">
                <input class="form-check-input" type="checkbox" id="incData" [(ngModel)]="cloneIncludeData">
                <label class="form-check-label" for="incData">Include data</label>
              </div>
            </div>
            <div class="col-md-2">
              <button class="btn btn-success w-100" [disabled]="cloning() || !cloneSource || !cloneNewName.trim()" (click)="cloneTable()">
                {{ cloning() ? 'Copying...' : 'Create copy' }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Tables -->
      <div class="card">
        <div class="card-header d-flex justify-content-between align-items-center">
          <h5 class="mb-0"><i class="bi bi-table me-2"></i>Tables ({{ tables().length }})</h5>
          <button class="btn btn-sm btn-outline-primary" (click)="loadTables()" [disabled]="loading()">
            <i class="bi bi-arrow-clockwise me-1"></i>Refresh
          </button>
        </div>
        <div class="card-body">
          @if (loading()) {
            <div class="text-center py-4"><div class="spinner-border text-primary"></div></div>
          } @else {
            <div class="table-responsive">
              <table class="table table-hover align-middle mb-0">
                <thead class="table-light">
                  <tr><th>Table</th><th class="text-end">Approx. rows</th><th>Type</th><th class="text-end">Actions</th></tr>
                </thead>
                <tbody>
                  @for (t of tables(); track t.name) {
                    <tr>
                      <td class="fw-medium">{{ t.name }}</td>
                      <td class="text-end text-muted">{{ t.approxRows }}</td>
                      <td>
                        @if (t.isProtected) {
                          <span class="badge bg-secondary-subtle text-secondary">Core</span>
                        } @else {
                          <span class="badge bg-info-subtle text-info">Backup / copy</span>
                        }
                      </td>
                      <td class="text-end">
                        <button class="btn btn-sm btn-outline-primary me-1" [disabled]="busyTable() === t.name" (click)="backupTable(t.name)" title="Make an in-DB copy">
                          <i class="bi bi-copy"></i> Backup
                        </button>
                        @if (!t.isProtected) {
                          <button class="btn btn-sm btn-outline-danger" [disabled]="busyTable() === t.name" (click)="dropTable(t.name)" title="Delete this copy">
                            <i class="bi bi-trash"></i>
                          </button>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </div>
      </div>

      @if (message()) {
        <div class="alert mt-3" [class.alert-success]="messageOk()" [class.alert-danger]="!messageOk()">
          {{ message() }}
        </div>
      }
    </div>
  `,
  styles: [`code { color: #d63384; }`]
})
export class DatabaseToolsComponent implements OnInit {
  private superAdmin = inject(SuperAdminService);
  private router = inject(Router);

  tables = signal<DbAdminTable[]>([]);
  loading = signal(false);
  downloadingBackup = signal(false);
  cloning = signal(false);
  busyTable = signal<string | null>(null);
  message = signal<string | null>(null);
  messageOk = signal(true);

  cloneSource = '';
  cloneNewName = '';
  cloneIncludeData = true;

  ngOnInit(): void {
    this.loadTables();
  }

  private notify(ok: boolean, msg: string) {
    this.messageOk.set(ok);
    this.message.set(msg);
    setTimeout(() => this.message.set(null), 6000);
  }

  loadTables(): void {
    this.loading.set(true);
    this.superAdmin.getDbTables().subscribe({
      next: (res) => { this.tables.set(res.data || []); this.loading.set(false); },
      error: () => { this.loading.set(false); this.notify(false, 'Failed to load tables.'); }
    });
  }

  downloadFullBackup(): void {
    this.downloadingBackup.set(true);
    this.superAdmin.downloadFullBackup().subscribe({
      next: (blob) => {
        this.downloadingBackup.set(false);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '');
        a.download = `database_backup_${stamp}.sql`;
        a.click();
        URL.revokeObjectURL(url);
        this.notify(true, 'Backup downloaded.');
      },
      error: () => {
        this.downloadingBackup.set(false);
        this.notify(false, 'Backup failed. pg_dump may not be available on the server (set Database:PgDumpPath).');
      }
    });
  }

  backupTable(name: string): void {
    if (!confirm(`Create an in-database backup copy of "${name}"?`)) return;
    this.busyTable.set(name);
    this.superAdmin.backupTable(name).subscribe({
      next: (res) => {
        this.busyTable.set(null);
        if (res.success) { this.notify(true, res.message || 'Table backed up.'); this.loadTables(); }
        else this.notify(false, res.message || 'Backup failed.');
      },
      error: (err) => { this.busyTable.set(null); this.notify(false, err?.error?.message || 'Backup failed.'); }
    });
  }

  cloneTable(): void {
    if (!this.cloneSource || !this.cloneNewName.trim()) return;
    this.cloning.set(true);
    this.superAdmin.cloneTable(this.cloneSource, this.cloneNewName.trim(), this.cloneIncludeData).subscribe({
      next: (res) => {
        this.cloning.set(false);
        if (res.success) {
          this.notify(true, res.message || 'Table copied.');
          this.cloneNewName = '';
          this.loadTables();
        } else this.notify(false, res.message || 'Copy failed.');
      },
      error: (err) => { this.cloning.set(false); this.notify(false, err?.error?.message || 'Copy failed.'); }
    });
  }

  dropTable(name: string): void {
    const typed = prompt(`This will permanently delete the table "${name}".\nType the table name to confirm:`);
    if (typed !== name) {
      if (typed !== null) this.notify(false, 'Name did not match. Nothing was deleted.');
      return;
    }
    this.busyTable.set(name);
    this.superAdmin.dropTable(name).subscribe({
      next: (res) => {
        this.busyTable.set(null);
        if (res.success) { this.notify(true, `Table "${name}" deleted.`); this.loadTables(); }
        else this.notify(false, res.message || 'Delete failed.');
      },
      error: (err) => { this.busyTable.set(null); this.notify(false, err?.error?.message || 'Delete failed.'); }
    });
  }
}
