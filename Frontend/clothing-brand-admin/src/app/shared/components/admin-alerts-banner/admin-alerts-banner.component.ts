import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AdminAlertService } from '../../../core/services/admin-alert.service';
import { AdminAlert } from '../../../core/models';

const DISMISS_KEY = 'dismissed_admin_alerts';

/**
 * Shows SuperAdmin-authored alert banners (e.g. payment reminders) to admins.
 * Each alert can carry an action button; admins may dismiss for the session,
 * but it returns on next login until the SuperAdmin turns it off.
 */
@Component({
  selector: 'app-admin-alerts-banner',
  standalone: true,
  imports: [CommonModule],
  template: `
    @for (a of visible(); track a.id) {
      <div class="admin-alert" [class]="'lvl-' + a.level">
        <div class="alert-main">
          <span class="alert-tag">
            <i class="bi" [class.bi-exclamation-octagon-fill]="a.level === 'payment'"
                          [class.bi-exclamation-triangle-fill]="a.level === 'warning'"
                          [class.bi-info-circle-fill]="a.level === 'info'"></i>
            Alert
          </span>
          <span class="alert-msg">{{ a.message }}</span>
        </div>
        <div class="alert-actions">
          @if (a.actionUrl && a.actionLabel) {
            <a class="alert-btn" [href]="a.actionUrl" target="_blank" rel="noopener">{{ a.actionLabel }}</a>
          } @else if (a.actionLabel) {
            <button class="alert-btn" (click)="dismiss(a)">{{ a.actionLabel }}</button>
          }
          <button class="alert-dismiss" (click)="dismiss(a)" title="Dismiss"><i class="bi bi-x-lg"></i></button>
        </div>
      </div>
    }
  `,
  styles: [`
    .admin-alert {
      display: flex; align-items: center; justify-content: space-between; gap: 1rem;
      padding: 0.7rem 1.25rem; font-size: 0.9rem; border-bottom: 1px solid rgba(0,0,0,.08);
    }
    .alert-main { display: flex; align-items: center; gap: 0.75rem; min-width: 0; }
    .alert-tag {
      display: inline-flex; align-items: center; gap: 0.35rem; flex: 0 0 auto;
      font-size: 0.7rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em;
      padding: 0.2rem 0.55rem; border-radius: 4px;
    }
    .alert-msg { font-weight: 500; }
    .alert-actions { display: flex; align-items: center; gap: 0.5rem; flex: 0 0 auto; }
    .alert-btn {
      font-size: 0.8rem; font-weight: 700; text-decoration: none; padding: 0.4rem 0.9rem;
      border-radius: 6px; border: none; cursor: pointer; white-space: nowrap;
    }
    .alert-dismiss { border: none; background: transparent; cursor: pointer; opacity: 0.6; padding: 0.25rem; }
    .alert-dismiss:hover { opacity: 1; }

    /* Levels */
    .lvl-info    { background: #eff6ff; color: #1e40af; }
    .lvl-info .alert-tag { background: #1e40af; color: #fff; }
    .lvl-info .alert-btn { background: #1e40af; color: #fff; }

    .lvl-warning { background: #fffbeb; color: #92400e; }
    .lvl-warning .alert-tag { background: #d97706; color: #fff; }
    .lvl-warning .alert-btn { background: #d97706; color: #fff; }

    .lvl-payment { background: #fef2f2; color: #991b1b; }
    .lvl-payment .alert-tag { background: #dc2626; color: #fff; }
    .lvl-payment .alert-btn { background: #dc2626; color: #fff; }
  `]
})
export class AdminAlertsBannerComponent implements OnInit {
  private alertService = inject(AdminAlertService);

  private alerts = signal<AdminAlert[]>([]);
  private dismissed = signal<string[]>(this.loadDismissed());

  /** Active alerts the admin hasn't dismissed this session. */
  visible = signal<AdminAlert[]>([]);

  ngOnInit(): void {
    this.alertService.getAll(false).subscribe({
      next: res => { if (res.success) { this.alerts.set(res.data); this.recompute(); } },
      error: () => this.alerts.set([])
    });
  }

  private key(a: AdminAlert): string { return `${a.id}:${a.updatedAt}`; }

  private recompute(): void {
    const d = this.dismissed();
    this.visible.set(this.alerts().filter(a => !d.includes(this.key(a))));
  }

  dismiss(a: AdminAlert): void {
    const next = [...this.dismissed(), this.key(a)];
    this.dismissed.set(next);
    try { sessionStorage.setItem(DISMISS_KEY, JSON.stringify(next)); } catch {}
    this.recompute();
  }

  private loadDismissed(): string[] {
    try { return JSON.parse(sessionStorage.getItem(DISMISS_KEY) || '[]'); } catch { return []; }
  }
}
