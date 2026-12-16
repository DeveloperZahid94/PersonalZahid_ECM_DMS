import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { SuperAdminService } from '../../../core/services/super-admin.service';
import { AuditLogEntry } from '../../../core/models';

@Component({
  selector: 'app-audit-log',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  template: `
    <div class="audit-container">
      <header class="page-header">
        <div class="header-left">
          <button class="back-btn" routerLink="/super-admin/dashboard">
            <i class="bi bi-arrow-left"></i>
          </button>
          <div>
            <h1>Audit Log</h1>
            <p>Password resets and impersonation events performed by SuperAdmin.</p>
          </div>
        </div>
      </header>

      <main class="page-main">
        <div class="filter-bar">
          <label>
            Action
            <select [(ngModel)]="actionFilter" (change)="load(1)">
              <option value="">All</option>
              <option value="user.password.reset.generated">Password reset — generated</option>
              <option value="user.password.reset.manual">Password reset — manual</option>
              <option value="admin.password.reset.manual">Admin password reset (legacy)</option>
              <option value="user.impersonate.start">Impersonation started</option>
            </select>
          </label>
        </div>

        @if (loading()) {
          <div class="loading-state"><div class="spinner"></div></div>
        } @else if (entries().length === 0) {
          <div class="empty-state">
            <i class="bi bi-journal-text"></i>
            <h3>No audit entries yet</h3>
            <p>Password resets and impersonation events will show up here.</p>
          </div>
        } @else {
          <div class="table-container">
            <table>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Details</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                @for (e of entries(); track e.id) {
                  <tr>
                    <td>{{ formatWhen(e.createdAt) }}</td>
                    <td><span class="action-badge" [class]="badgeClass(e.action)">{{ prettyAction(e.action) }}</span></td>
                    <td>
                      <div class="target">
                        <span>{{ e.targetEmail || '—' }}</span>
                        @if (e.targetRole) {
                          <small>{{ e.targetRole }}</small>
                        }
                      </div>
                    </td>
                    <td>{{ e.details || '' }}</td>
                    <td><code>{{ e.ipAddress || '' }}</code></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          @if (totalPages() > 1) {
            <div class="pagination-bar">
              <button class="btn-secondary"
                      [disabled]="page() <= 1"
                      (click)="load(page() - 1)">
                <i class="bi bi-chevron-left"></i> Prev
              </button>
              <span>Page {{ page() }} of {{ totalPages() }}</span>
              <button class="btn-secondary"
                      [disabled]="page() >= totalPages()"
                      (click)="load(page() + 1)">
                Next <i class="bi bi-chevron-right"></i>
              </button>
            </div>
          }
        }
      </main>
    </div>
  `,
  styles: [`
    .audit-container { min-height: 100vh; background: var(--adm-night); }
    .page-header {
      display: flex; align-items: center;
      padding: 1.5rem 2rem;
      background: rgba(255, 255, 255, 0.02);
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    .header-left { display: flex; align-items: center; gap: 1rem; }
    .back-btn {
      width: 40px; height: 40px; border-radius: 8px;
      background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1);
      color: var(--adm-night-muted); cursor: pointer; display: flex; align-items: center; justify-content: center;
    }
    .back-btn:hover { background: rgba(255, 255, 255, 0.1); color: white; }
    .page-header h1 { color: white; font-size: 1.5rem; font-weight: 700; margin: 0; }
    .page-header p { color: var(--adm-night-muted); font-size: 0.875rem; margin: 0.25rem 0 0; }
    .page-main { padding: 2rem; }

    .filter-bar { display: flex; gap: 1rem; align-items: center; margin-bottom: 1rem; color: var(--adm-night-muted); font-size: 0.875rem; }
    .filter-bar select {
      padding: 0.5rem 0.75rem;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 6px; color: white; font-size: 0.875rem; margin-left: 0.5rem;
    }

    .loading-state, .empty-state { text-align: center; padding: 4rem 2rem; color: var(--adm-night-muted); }
    .empty-state i { font-size: 3rem; margin-bottom: 1rem; display: block; }
    .empty-state h3 { color: white; margin-bottom: 0.5rem; }
    .spinner {
      width: 48px; height: 48px;
      border: 3px solid rgba(255, 255, 255, 0.1);
      border-radius: 50%; border-top-color: var(--adm-accent);
      animation: spin 1s linear infinite; margin: 0 auto 1rem;
    }
    @keyframes spin { to { transform: rotate(360deg); } }

    .table-container {
      background: rgba(255, 255, 255, 0.02);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px; overflow: hidden;
    }
    table { width: 100%; border-collapse: collapse; }
    th {
      text-align: left; padding: 1rem 1.25rem;
      background: rgba(255, 255, 255, 0.02);
      color: var(--adm-night-muted); font-weight: 500; font-size: 0.875rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    td { padding: 1rem 1.25rem; color: #e2e8f0; border-bottom: 1px solid rgba(255, 255, 255, 0.05); }

    .target { display: flex; flex-direction: column; }
    .target small { color: var(--adm-night-muted); font-size: 0.75rem; }

    .action-badge {
      display: inline-block; padding: 0.25rem 0.7rem;
      border-radius: 999px; font-size: 0.75rem; font-weight: 500; letter-spacing: 0.02em;
    }
    .action-badge.reset { background: rgba(245, 158, 11, 0.18); color: #fbbf24; }
    .action-badge.impersonate { background: rgba(102, 126, 234, 0.18); color: #a5b4fc; }
    .action-badge.other { background: rgba(148, 163, 184, 0.18); color: #cbd5e1; }

    code { font-family: 'Courier New', monospace; color: var(--adm-night-muted); font-size: 0.8rem; }

    .pagination-bar {
      display: flex; align-items: center; justify-content: center; gap: 1rem;
      margin-top: 1rem; color: var(--adm-night-muted); font-size: 0.875rem;
    }
    .btn-secondary {
      display: inline-flex; align-items: center; gap: 0.4rem;
      padding: 0.5rem 1rem;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.15);
      border-radius: 6px; color: #e2e8f0; cursor: pointer;
    }
    .btn-secondary:disabled { opacity: 0.4; cursor: not-allowed; }
  `]
})
export class AuditLogComponent implements OnInit {
  private superAdminService = inject(SuperAdminService);
  private router = inject(Router);

  entries = signal<AuditLogEntry[]>([]);
  loading = signal(true);
  page = signal(1);
  totalPages = signal(1);
  actionFilter = '';

  ngOnInit(): void {
    if (!this.superAdminService.isAuthenticated()) {
      this.router.navigate(['/super-admin/login']);
      return;
    }
    this.load(1);
  }

  load(page: number): void {
    this.loading.set(true);
    this.page.set(page);
    this.superAdminService.getAuditLog({
      action: this.actionFilter || undefined,
      page,
      pageSize: 50
    }).subscribe({
      next: (resp) => {
        this.entries.set(resp.data || []);
        this.totalPages.set(resp.pagination?.totalPages || 1);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      }
    });
  }

  formatWhen(iso: string): string {
    const d = new Date(iso);
    return d.toLocaleString();
  }

  prettyAction(a: string): string {
    switch (a) {
      case 'user.password.reset.generated': return 'Password reset (generated)';
      case 'user.password.reset.manual':    return 'Password reset (manual)';
      case 'admin.password.reset.manual':   return 'Admin password reset (legacy)';
      case 'user.impersonate.start':        return 'Impersonation started';
      default:                              return a;
    }
  }

  badgeClass(a: string): string {
    if (a.includes('password.reset')) return 'reset';
    if (a.includes('impersonate'))    return 'impersonate';
    return 'other';
  }
}
