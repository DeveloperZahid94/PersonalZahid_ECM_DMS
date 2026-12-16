import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { SuperAdminService } from '../../../core/services/super-admin.service';
import {
  DatabaseQueryResponse,
  DatabaseTableInfo,
  DatabaseHealth
} from '../../../core/models/brand-settings.model';

@Component({
  selector: 'app-database-monitor',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="container-fluid py-4">
      <!-- Header -->
      <div class="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 class="mb-1">Database Monitor</h2>
          <p class="text-muted mb-0">Query and monitor your database</p>
        </div>
        <div class="d-flex align-items-center gap-3">
          <div class="admin-badge d-flex align-items-center gap-2">
            <i class="bi bi-person-circle text-primary"></i>
            <span class="fw-semibold">ZahidAnjum</span>
          </div>
          <a routerLink="/super-admin/dashboard" class="btn btn-outline-secondary">
            <i class="bi bi-arrow-left me-2"></i>Back to Dashboard
          </a>
        </div>
      </div>

      <!-- Database Health Card -->
      <div class="row mb-4">
        <div class="col-12">
          <div class="card">
            <div class="card-header d-flex justify-content-between align-items-center">
              <h5 class="mb-0">
                <i class="bi bi-heart-pulse me-2"></i>Database Health
              </h5>
              <button class="btn btn-sm btn-outline-primary" (click)="loadHealth()" [disabled]="loadingHealth()">
                <i class="bi bi-arrow-clockwise me-1" [class.spin]="loadingHealth()"></i>Refresh
              </button>
            </div>
            <div class="card-body">
              @if (loadingHealth()) {
                <div class="text-center py-3">
                  <div class="spinner-border spinner-border-sm text-primary" role="status"></div>
                  <span class="ms-2">Loading health info...</span>
                </div>
              } @else if (health()) {
                <div class="row">
                  <div class="col-md-3 col-sm-6 mb-3">
                    <div class="d-flex align-items-center">
                      <div class="health-icon bg-success-subtle text-success">
                        <i class="bi bi-check-circle"></i>
                      </div>
                      <div class="ms-3">
                        <small class="text-muted d-block">Status</small>
                        <strong>{{ health()!.status }}</strong>
                      </div>
                    </div>
                  </div>
                  <div class="col-md-3 col-sm-6 mb-3">
                    <div class="d-flex align-items-center">
                      <div class="health-icon bg-primary-subtle text-primary">
                        <i class="bi bi-hdd"></i>
                      </div>
                      <div class="ms-3">
                        <small class="text-muted d-block">Database Size</small>
                        <strong>{{ health()!.databaseSize }}</strong>
                      </div>
                    </div>
                  </div>
                  <div class="col-md-3 col-sm-6 mb-3">
                    <div class="d-flex align-items-center">
                      <div class="health-icon bg-info-subtle text-info">
                        <i class="bi bi-table"></i>
                      </div>
                      <div class="ms-3">
                        <small class="text-muted d-block">Tables</small>
                        <strong>{{ health()!.tableCount }}</strong>
                      </div>
                    </div>
                  </div>
                  <div class="col-md-3 col-sm-6 mb-3">
                    <div class="d-flex align-items-center">
                      <div class="health-icon bg-warning-subtle text-warning">
                        <i class="bi bi-plug"></i>
                      </div>
                      <div class="ms-3">
                        <small class="text-muted d-block">Active Connections</small>
                        <strong>{{ health()!.activeConnections }}</strong>
                      </div>
                    </div>
                  </div>
                </div>
              }
            </div>
          </div>
        </div>
      </div>

      <div class="row">
        <!-- Tables List -->
        <div class="col-md-3 mb-4">
          <div class="card h-100">
            <div class="card-header">
              <h5 class="mb-0">
                <i class="bi bi-list-ul me-2"></i>Tables
              </h5>
            </div>
            <div class="card-body p-0">
              @if (loadingTables()) {
                <div class="text-center py-4">
                  <div class="spinner-border spinner-border-sm text-primary" role="status"></div>
                </div>
              } @else {
                <div class="list-group list-group-flush table-list">
                  @for (table of tables(); track table.tableName) {
                    <button
                      type="button"
                      class="list-group-item list-group-item-action d-flex justify-content-between align-items-center"
                      (click)="selectTable(table.tableName)">
                      <span class="text-truncate">{{ table.tableName }}</span>
                      <span class="badge bg-secondary">{{ table.rowCount }}</span>
                    </button>
                  }
                </div>
              }
            </div>
          </div>
        </div>

        <!-- Query Editor & Results -->
        <div class="col-md-9 mb-4">
          <div class="card">
            <div class="card-header">
              <h5 class="mb-0">
                <i class="bi bi-code-slash me-2"></i>Query Editor
              </h5>
            </div>
            <div class="card-body">
              <!-- Danger Alert -->
              <div class="alert alert-warning d-flex align-items-start mb-3">
                <i class="bi bi-exclamation-triangle-fill me-2 mt-1"></i>
                <div>
                  <strong>Full SQL access enabled.</strong> SELECT, INSERT, UPDATE, ALTER and CREATE run directly against the production database.
                  <br><small>Destructive operations (anything that writes) are recorded in the audit log.</small>
                </div>
              </div>

              <!-- Destructive-ops safety switch. OFF by default; must be flipped
                   ON before DELETE / DROP / TRUNCATE will be sent. Sticky for
                   this session — auto-resets on page reload. -->
              <div class="destructive-gate"
                   [class.armed]="destructiveAllowed()"
                   role="group"
                   aria-label="Destructive operations gate">
                <label class="d-flex align-items-center gap-2 mb-0">
                  <input
                    type="checkbox"
                    class="form-check-input"
                    [checked]="destructiveAllowed()"
                    (change)="toggleDestructive($event)" />
                  <span class="fw-semibold">
                    <i class="bi" [class.bi-shield-lock-fill]="!destructiveAllowed()"
                                  [class.bi-unlock-fill]="destructiveAllowed()"></i>
                    Allow DELETE / DROP / TRUNCATE
                  </span>
                </label>
                <small class="d-block mt-1">
                  @if (destructiveAllowed()) {
                    Armed. The next DELETE, DROP, or TRUNCATE will be sent (after a confirmation prompt). Turn this OFF when you're done.
                  } @else {
                    Off. DELETE, DROP, and TRUNCATE statements will be blocked client-side. Flip this on to enable them for the rest of this session.
                  }
                </small>
              </div>

              <!-- Query Input -->
              <div class="mb-3">
                <textarea
                  class="form-control font-monospace"
                  rows="5"
                  [(ngModel)]="query"
                  placeholder="Enter your SQL query here...&#10;Example: SELECT * FROM users LIMIT 10"
                  [disabled]="executing()">
                </textarea>
              </div>

              <!-- Action Buttons -->
              <div class="d-flex gap-2 mb-4">
                <button
                  class="btn btn-primary"
                  (click)="executeQuery()"
                  [disabled]="executing() || !query.trim()">
                  @if (executing()) {
                    <span class="spinner-border spinner-border-sm me-2" role="status"></span>
                    Executing...
                  } @else {
                    <i class="bi bi-play-fill me-2"></i>Execute Query
                  }
                </button>
                <button class="btn btn-outline-secondary" (click)="clearQuery()" [disabled]="executing()">
                  <i class="bi bi-x-lg me-2"></i>Clear
                </button>
              </div>

              <!-- Query Results -->
              @if (queryResult()) {
                <div class="results-section">
                  <div class="d-flex justify-content-between align-items-center mb-3">
                    <h6 class="mb-0">
                      @if (queryResult()!.success) {
                        <i class="bi bi-check-circle text-success me-2"></i>
                      } @else {
                        <i class="bi bi-x-circle text-danger me-2"></i>
                      }
                      Query Results
                    </h6>
                    <small class="text-muted">
                      <i class="bi bi-clock me-1"></i>{{ queryResult()!.executionTimeMs }}ms
                      @if (isReadQuery(queryResult()!.queryType)) {
                        | <i class="bi bi-list-ol me-1"></i>{{ queryResult()!.rowsAffected }} rows
                      } @else {
                        | <i class="bi bi-pencil me-1"></i>{{ queryResult()!.rowsAffected }} affected
                      }
                    </small>
                  </div>

                  @if (!queryResult()!.success) {
                    <div class="alert alert-danger">
                      <i class="bi bi-exclamation-triangle me-2"></i>
                      {{ queryResult()!.message }}
                    </div>
                  } @else if (!isReadQuery(queryResult()!.queryType)) {
                    <div class="alert alert-success">
                      <i class="bi bi-check-circle me-2"></i>
                      {{ queryResult()!.message }}
                    </div>
                  } @else if (queryResult()!.columns.length > 0) {
                    <div class="table-responsive">
                      <table class="table table-sm table-striped table-hover mb-0">
                        <thead class="table-dark">
                          <tr>
                            @for (col of queryResult()!.columns; track col) {
                              <th>{{ col }}</th>
                            }
                          </tr>
                        </thead>
                        <tbody>
                          @for (row of queryResult()!.rows; track $index) {
                            <tr>
                              @for (col of queryResult()!.columns; track col) {
                                <td class="text-truncate" style="max-width: 200px;" [title]="formatValue(row[col])">
                                  {{ formatValue(row[col]) }}
                                </td>
                              }
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  } @else {
                    <div class="alert alert-warning">
                      <i class="bi bi-inbox me-2"></i>
                      No results found.
                    </div>
                  }
                </div>
              }
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .health-icon {
      width: 48px;
      height: 48px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.5rem;
    }

    .table-list {
      max-height: 500px;
      overflow-y: auto;
    }

    .font-monospace {
      font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
      font-size: 0.9rem;
    }

    .results-section {
      border-top: 1px solid var(--adm-line);
      padding-top: 1rem;
    }

    .table-responsive {
      max-height: 400px;
      overflow-y: auto;
    }

    .spin {
      animation: spin 1s linear infinite;
    }

    @keyframes spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }

    .destructive-gate {
      padding: 0.75rem 1rem;
      border-radius: 8px;
      background: var(--adm-surface-2);
      border: 1px solid var(--adm-line);
      margin-bottom: 1rem;
      transition: background 0.15s, border-color 0.15s;
    }
    .destructive-gate.armed {
      background: rgba(220, 53, 69, 0.08);
      border-color: rgba(220, 53, 69, 0.45);
    }
    .destructive-gate input[type="checkbox"] {
      width: 1.4rem; height: 1.4rem;
      cursor: pointer;
    }
    .destructive-gate.armed input[type="checkbox"] {
      accent-color: #dc3545;
    }
    .destructive-gate small {
      color: var(--adm-muted);
    }
    .destructive-gate.armed small {
      color: #842029;
    }

    textarea.form-control {
      resize: vertical;
    }
  `]
})
export class DatabaseMonitorComponent implements OnInit {
  private superAdminService = inject(SuperAdminService);
  private router = inject(Router);

  tables = signal<DatabaseTableInfo[]>([]);
  health = signal<DatabaseHealth | null>(null);
  queryResult = signal<DatabaseQueryResponse | null>(null);

  loadingTables = signal(false);
  loadingHealth = signal(false);
  executing = signal(false);

  // Safety gate for irreversible operations. Operator must explicitly arm this
  // before DELETE/DROP/TRUNCATE will be sent. Resets on page reload.
  destructiveAllowed = signal(false);

  query = '';

  ngOnInit(): void {
    this.loadTables();
    this.loadHealth();
  }

  loadTables(): void {
    this.loadingTables.set(true);
    this.superAdminService.getDatabaseTables().subscribe({
      next: (response) => {
        if (response.success) {
          this.tables.set(response.data);
        }
        this.loadingTables.set(false);
      },
      error: () => {
        this.loadingTables.set(false);
      }
    });
  }

  loadHealth(): void {
    this.loadingHealth.set(true);
    this.superAdminService.getDatabaseHealth().subscribe({
      next: (response) => {
        if (response.success) {
          this.health.set(response.data);
        }
        this.loadingHealth.set(false);
      },
      error: () => {
        this.loadingHealth.set(false);
      }
    });
  }

  selectTable(tableName: string): void {
    this.query = `SELECT * FROM "${tableName}" LIMIT 50`;
  }

  // Returns true when the query is read-only (renders a results table) rather
  // than a write (renders the "N rows affected" success card).
  isReadQuery(queryType: string | undefined): boolean {
    if (!queryType) return false;
    const t = queryType.toUpperCase();
    return t === 'SELECT' || t === 'WITH' || t === 'SHOW' || t === 'EXPLAIN';
  }

  private getLeadingKeyword(q: string): string {
    const m = q.trim().match(/^[A-Za-z]+/);
    return (m ? m[0] : '').toUpperCase();
  }

  private isDestructiveKeyword(kw: string): boolean {
    return ['DELETE', 'DROP', 'TRUNCATE', 'ALTER', 'CREATE', 'INSERT', 'UPDATE', 'GRANT', 'REVOKE']
      .includes(kw);
  }

  // The irreversible subset — these require the destructive-gate switch to be
  // armed before they can be sent. Other writes (INSERT/UPDATE/ALTER/CREATE)
  // are still confirmed, just not gated.
  private isIrreversibleKeyword(kw: string): boolean {
    return ['DELETE', 'DROP', 'TRUNCATE'].includes(kw);
  }

  toggleDestructive(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.destructiveAllowed.set(input.checked);
  }

  executeQuery(): void {
    if (!this.query.trim()) return;

    const kw = this.getLeadingKeyword(this.query);

    // Hard gate: irreversible operations require the safety toggle to be armed.
    if (this.isIrreversibleKeyword(kw) && !this.destructiveAllowed()) {
      this.queryResult.set({
        success: false,
        message: `${kw} is blocked. Flip the "Allow DELETE / DROP / TRUNCATE" toggle on first.`,
        queryType: kw,
        columns: [],
        rows: [],
        rowsAffected: 0,
        executionTimeMs: 0
      });
      return;
    }

    // Confirmation prompt for any write. Backend allows them unconditionally;
    // this is the "are you sure?" guard for the operator.
    if (this.isDestructiveKeyword(kw)) {
      const ok = window.confirm(
        `You are about to run a ${kw} statement directly against the database.\n\n` +
        `This is recorded in the audit log and CANNOT be undone.\n\n` +
        `Continue?`
      );
      if (!ok) return;
    }

    this.executing.set(true);
    this.queryResult.set(null);

    this.superAdminService.executeQuery(this.query).subscribe({
      next: (response) => {
        this.queryResult.set(response);
        this.executing.set(false);
        // Refresh the tables list after anything that could change row counts
        // or schema.
        if (response.success && !this.isReadQuery(response.queryType)) {
          this.loadTables();
        }
      },
      error: (error) => {
        this.queryResult.set({
          success: false,
          message: error.message || 'Failed to execute query',
          queryType: 'UNKNOWN',
          columns: [],
          rows: [],
          rowsAffected: 0,
          executionTimeMs: 0
        });
        this.executing.set(false);
      }
    });
  }

  clearQuery(): void {
    this.query = '';
    this.queryResult.set(null);
  }

  formatValue(value: any): string {
    if (value === null || value === undefined) {
      return 'NULL';
    }
    if (typeof value === 'object') {
      return JSON.stringify(value);
    }
    return String(value);
  }
}
