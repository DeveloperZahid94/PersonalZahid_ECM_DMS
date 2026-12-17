import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ReturnService } from '../../../core/services/return.service';
import { ReturnRequest, ReturnStatus, ReturnStatusUpdate } from '../../../core/models';

@Component({
  selector: 'app-return-list',
  standalone: true,
  imports: [CommonModule, FormsModule, MatSnackBarModule],
  template: `
    <div class="container-fluid">
      <!-- Header -->
      <div class="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center mb-4">
        <div>
          <h1 class="h3 fw-bold text-dark mb-1">Returns</h1>
          <p class="text-muted mb-0">Review and process customer return requests</p>
        </div>
        <div class="d-flex align-items-end gap-2 mt-3 mt-sm-0 flex-wrap">
          <div>
            <label class="form-label small text-muted mb-1">From</label>
            <input type="date" class="form-control form-control-sm" [value]="dateFrom()" (change)="dateFrom.set($any($event.target).value)">
          </div>
          <div>
            <label class="form-label small text-muted mb-1">To</label>
            <input type="date" class="form-control form-control-sm" [value]="dateTo()" (change)="dateTo.set($any($event.target).value)">
          </div>
          @if (dateFrom() || dateTo()) {
            <button class="btn btn-link btn-sm text-muted" (click)="clearDates()" title="Clear dates">Clear</button>
          }
          <button class="btn btn-outline-success btn-sm" [disabled]="visibleReturns().length === 0" (click)="exportCsv()">
            <i class="bi bi-download me-1"></i>Export CSV
          </button>
          <button class="btn btn-outline-primary btn-sm" (click)="loadReturns()">
            <i class="bi bi-arrow-clockwise me-1"></i>Refresh
          </button>
        </div>
      </div>

      <!-- Stats -->
      <div class="row g-3 mb-4">
        <div class="col-6 col-md-3">
          <div class="card border-0 shadow-sm text-center"><div class="card-body py-3">
            <p class="h3 fw-bold text-warning mb-1">{{ countByStatus('Requested') }}</p>
            <p class="text-muted small mb-0">Pending</p>
          </div></div>
        </div>
        <div class="col-6 col-md-3">
          <div class="card border-0 shadow-sm text-center"><div class="card-body py-3">
            <p class="h3 fw-bold text-primary mb-1">{{ countByStatus('Approved') }}</p>
            <p class="text-muted small mb-0">Approved</p>
          </div></div>
        </div>
        <div class="col-6 col-md-3">
          <div class="card border-0 shadow-sm text-center"><div class="card-body py-3">
            <p class="h3 fw-bold text-success mb-1">{{ countByStatus('Refunded') }}</p>
            <p class="text-muted small mb-0">Refunded</p>
          </div></div>
        </div>
        <div class="col-6 col-md-3">
          <div class="card border-0 shadow-sm text-center"><div class="card-body py-3">
            <p class="h3 fw-bold text-dark mb-1">{{ returns().length }}</p>
            <p class="text-muted small mb-0">Total</p>
          </div></div>
        </div>
      </div>

      <div class="card border-0 shadow-sm">
        <!-- Tabs -->
        <div class="card-header bg-white border-bottom">
          <ul class="nav nav-tabs card-header-tabs">
            <li class="nav-item">
              <a class="nav-link" [class.active]="activeTab() === 'pending'" href="javascript:void(0)" (click)="activeTab.set('pending')">
                Pending ({{ countByStatus('Requested') }})
              </a>
            </li>
            <li class="nav-item">
              <a class="nav-link" [class.active]="activeTab() === 'all'" href="javascript:void(0)" (click)="activeTab.set('all')">
                All Returns ({{ returns().length }})
              </a>
            </li>
          </ul>
        </div>

        <div class="card-body">
          @if (loading()) {
            <div class="d-flex justify-content-center py-5">
              <div class="spinner-border text-primary" role="status"><span class="visually-hidden">Loading...</span></div>
            </div>
          } @else if (visibleReturns().length === 0) {
            <div class="text-center py-5">
              <i class="bi bi-arrow-return-left fs-1 text-muted d-block mb-2"></i>
              <p class="text-muted mb-0">No returns to show</p>
            </div>
          } @else {
            <div class="d-flex flex-column gap-3">
              @for (ret of visibleReturns(); track ret.id) {
                <div class="border rounded p-4">
                  <div class="d-flex justify-content-between align-items-start flex-wrap gap-2">
                    <div>
                      <div class="d-flex align-items-center gap-2 mb-1 flex-wrap">
                        <span class="fw-semibold">{{ ret.returnNumber }}</span>
                        <span class="badge" [class]="badgeClass(ret.status)">{{ ret.status }}</span>
                        <small class="text-muted">{{ ret.createdAt | date:'MMM d, y, h:mm a' }}</small>
                      </div>
                      <div class="small text-muted">
                        <span><strong>Order:</strong> {{ ret.orderNumber }}</span>
                        <span class="ms-3"><strong>Customer:</strong> {{ ret.customerName || 'N/A' }}</span>
                        @if (ret.customerEmail) { <span class="ms-3">{{ ret.customerEmail }}</span> }
                      </div>
                    </div>
                    <div class="text-end d-flex align-items-start gap-2">
                      <div>
                        <div class="fw-bold text-dark">₹{{ ret.refundAmount.toFixed(2) }}</div>
                        <small class="text-muted">refund</small>
                      </div>
                      <button class="btn btn-sm btn-outline-secondary" title="View full detail" (click)="openDetail(ret)">
                        <i class="bi bi-eye"></i>
                      </button>
                    </div>
                  </div>

                  <!-- Items -->
                  <div class="mt-3 ps-1">
                    @for (item of ret.items; track item.id) {
                      <div class="d-flex justify-content-between small py-1 border-bottom">
                        <span>{{ item.productName }} <span class="text-muted">× {{ item.quantity }}</span>
                          @if (item.reason) { <span class="text-muted fst-italic">— {{ item.reason }}</span> }
                        </span>
                        <span class="text-muted">₹{{ item.lineTotal.toFixed(2) }}</span>
                      </div>
                    }
                  </div>

                  @if (ret.reason) {
                    <p class="small text-muted mt-2 mb-0"><strong>Customer reason:</strong> {{ ret.reason }}</p>
                  }
                  @if (ret.pickupScheduledDate) {
                    <p class="small text-info mt-1 mb-0"><i class="bi bi-truck me-1"></i>Pickup scheduled: {{ ret.pickupScheduledDate | date:'MMM d, y' }}</p>
                  }
                  @if (ret.adminNotes) {
                    <p class="small text-danger mt-1 mb-0"><i class="bi bi-info-circle me-1"></i>{{ ret.adminNotes }}</p>
                  }

                  <!-- Stage progress -->
                  <div class="d-flex align-items-center gap-1 mt-3 flex-wrap return-stages">
                    @for (stage of lifecycleStages; track stage) {
                      <span class="stage-chip"
                            [class.done]="stageIndex(ret.status) > lifecycleStages.indexOf(stage)"
                            [class.current]="ret.status === stage">
                        {{ stageLabel(stage) }}
                      </span>
                      @if (!$last) { <i class="bi bi-chevron-right stage-sep"></i> }
                    }
                    @if (ret.status === 'Rejected') {
                      <span class="stage-chip rejected current">Rejected</span>
                    }
                  </div>

                  <!-- Actions: the next step(s) the admin can take -->
                  <div class="d-flex gap-2 mt-3 flex-wrap">
                    @for (action of nextActions(ret.status); track action.status) {
                      <button class="btn btn-sm"
                              [class]="action.css"
                              [disabled]="processingId === ret.id"
                              (click)="doAction(ret, action.status)">
                        <i class="bi {{ action.icon }} me-1"></i>{{ action.label }}
                      </button>
                    }
                  </div>
                </div>
              }
            </div>
          }
        </div>
      </div>
    </div>

    <!-- Reject Modal -->
    @if (showReject) {
      <div class="modal d-block" tabindex="-1" style="background-color: rgba(0,0,0,0.5);">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">Reject Return</h5>
              <button type="button" class="btn-close" (click)="closeReject()"></button>
            </div>
            <div class="modal-body">
              <p class="text-muted mb-3">Optionally tell the customer why this return was rejected.</p>
              <textarea class="form-control" rows="3" [(ngModel)]="rejectNotes" placeholder="Reason for rejection..."></textarea>
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="closeReject()">Cancel</button>
              <button class="btn btn-danger" [disabled]="!!processingId" (click)="confirmReject()">Reject Return</button>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- Schedule Pickup Modal -->
    @if (showPickup) {
      <div class="modal d-block" tabindex="-1" style="background-color: rgba(0,0,0,0.5);">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">Schedule Pickup</h5>
              <button type="button" class="btn-close" (click)="closePickup()"></button>
            </div>
            <div class="modal-body">
              <label class="form-label">Pickup date</label>
              <input type="date" class="form-control" [(ngModel)]="pickupDate">
              <label class="form-label mt-3">Note (optional)</label>
              <textarea class="form-control" rows="2" [(ngModel)]="pickupNote" placeholder="e.g. courier name / time window"></textarea>
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="closePickup()">Cancel</button>
              <button class="btn btn-primary" [disabled]="!!processingId || !pickupDate" (click)="confirmPickup()">Schedule Pickup</button>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- Full Detail Modal -->
    @if (detailReturn(); as d) {
      <div class="modal d-block" tabindex="-1" style="background-color: rgba(0,0,0,0.5);">
        <div class="modal-dialog modal-dialog-centered adm-dialog" style="--w: 960px">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">Return {{ d.returnNumber }}</h5>
              <button type="button" class="btn-close" (click)="closeDetail()"></button>
            </div>
            <div class="modal-body">
              <div class="row g-3 mb-3">
                <div class="col-md-6">
                  <div class="text-muted small text-uppercase">Status</div>
                  <span class="badge" [class]="badgeClass(d.status)">{{ d.status }}</span>
                </div>
                <div class="col-md-6 text-md-end">
                  <div class="text-muted small text-uppercase">Refund Amount</div>
                  <div class="h5 fw-bold mb-0">₹{{ d.refundAmount.toFixed(2) }}</div>
                </div>
              </div>

              <dl class="row small mb-3">
                <dt class="col-sm-2 text-muted">Order</dt><dd class="col-sm-4">{{ d.orderNumber }}</dd>
                <dt class="col-sm-2 text-muted">Customer</dt><dd class="col-sm-4">{{ d.customerName || 'N/A' }}</dd>
                <dt class="col-sm-2 text-muted">Email</dt><dd class="col-sm-4">{{ d.customerEmail || '—' }}</dd>
                <dt class="col-sm-2 text-muted">Requested On</dt><dd class="col-sm-4">{{ d.createdAt | date:'MMM d, y, h:mm a' }}</dd>
                @if (d.pickupScheduledDate) {
                  <dt class="col-sm-2 text-muted">Pickup Scheduled</dt><dd class="col-sm-4">{{ d.pickupScheduledDate | date:'MMM d, y' }}</dd>
                }
                @if (d.processedAt) {
                  <dt class="col-sm-2 text-muted">Last Updated</dt><dd class="col-sm-4">{{ d.processedAt | date:'MMM d, y, h:mm a' }}</dd>
                }
              </dl>

              <!-- Stage progress -->
              <div class="d-flex align-items-center gap-1 mb-3 flex-wrap return-stages">
                @for (stage of lifecycleStages; track stage) {
                  <span class="stage-chip"
                        [class.done]="stageIndex(d.status) > lifecycleStages.indexOf(stage)"
                        [class.current]="d.status === stage">{{ stageLabel(stage) }}</span>
                  @if (!$last) { <i class="bi bi-chevron-right stage-sep"></i> }
                }
                @if (d.status === 'Rejected') { <span class="stage-chip rejected current">Rejected</span> }
              </div>

              <div class="text-muted small text-uppercase mb-1">Items</div>
              <table class="table table-sm align-middle">
                <thead><tr><th>Product</th><th class="text-center">Qty</th><th class="text-end">Unit</th><th class="text-end">Line Total</th><th>Reason</th></tr></thead>
                <tbody>
                  @for (item of d.items; track item.id) {
                    <tr>
                      <td>{{ item.productName }}</td>
                      <td class="text-center">{{ item.quantity }}</td>
                      <td class="text-end">₹{{ item.unitPrice.toFixed(2) }}</td>
                      <td class="text-end">₹{{ item.lineTotal.toFixed(2) }}</td>
                      <td class="small text-muted">{{ item.reason || '—' }}</td>
                    </tr>
                  }
                </tbody>
              </table>

              @if (d.reason) {
                <p class="small mb-1"><strong>Customer reason:</strong> {{ d.reason }}</p>
              }
              @if (d.adminNotes) {
                <p class="small text-danger mb-0"><i class="bi bi-info-circle me-1"></i><strong>Admin note:</strong> {{ d.adminNotes }}</p>
              }
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" (click)="closeDetail()">Close</button>
            </div>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .nav-tabs .nav-link { border: none; color: var(--adm-muted); font-weight: 500; }
    .nav-tabs .nav-link.active { color: var(--adm-accent); border-bottom: 2px solid var(--adm-accent); }
    .return-stages { font-size: 0.75rem; }
    .stage-chip { padding: 0.15rem 0.55rem; border-radius: 999px; background: #f1f5f9; color: var(--adm-faint); font-weight: 600; white-space: nowrap; }
    .stage-chip.done { background: #dcfce7; color: #166534; }
    .stage-chip.current { background: #2563eb; color: #fff; }
    .stage-chip.rejected.current { background: #dc2626; }
    .stage-sep { color: #cbd5e1; font-size: 0.7rem; }
  `]
})
export class ReturnListComponent implements OnInit {
  private returnService = inject(ReturnService);
  private snackBar = inject(MatSnackBar);

  loading = signal(true);
  returns = signal<ReturnRequest[]>([]);
  activeTab = signal<'pending' | 'all'>('pending');
  dateFrom = signal('');
  dateTo = signal('');
  processingId: string | null = null;

  showReject = false;
  rejectNotes = '';
  returnToReject: ReturnRequest | null = null;

  showPickup = false;
  pickupDate = '';
  pickupNote = '';
  returnToPickup: ReturnRequest | null = null;

  // Full-detail view (eye icon)
  detailReturn = signal<ReturnRequest | null>(null);

  // The happy-path lifecycle (Rejected is a side branch handled separately).
  lifecycleStages = ['Requested', 'Approved', 'PickupScheduled', 'PickedUp', 'Received', 'Refunded'];

  visibleReturns = computed(() => {
    const tab = this.activeTab();
    const from = this.dateFrom();
    const to = this.dateTo();
    let list = tab === 'pending'
      ? this.returns().filter(r => r.status === 'Requested')
      : this.returns();

    // Date range filter on createdAt (inclusive). `to` covers the whole day.
    if (from) {
      const fromTime = new Date(from + 'T00:00:00').getTime();
      list = list.filter(r => new Date(r.createdAt).getTime() >= fromTime);
    }
    if (to) {
      const toTime = new Date(to + 'T23:59:59.999').getTime();
      list = list.filter(r => new Date(r.createdAt).getTime() <= toTime);
    }
    return list;
  });

  clearDates(): void {
    this.dateFrom.set('');
    this.dateTo.set('');
  }

  exportCsv(): void {
    const rows = this.visibleReturns();
    if (rows.length === 0) return;

    const headers = ['Return #', 'Order #', 'Customer', 'Email', 'Status', 'Items', 'Qty', 'Refund Amount', 'Reason', 'Admin Notes', 'Created'];
    const esc = (v: any) => {
      const s = (v ?? '').toString().replace(/"/g, '""');
      return /[",\n]/.test(s) ? `"${s}"` : s;
    };

    const lines = rows.map(r => [
      r.returnNumber,
      r.orderNumber,
      r.customerName || '',
      r.customerEmail || '',
      r.status,
      r.items.map(i => `${i.productName} x${i.quantity}`).join('; '),
      r.items.reduce((s, i) => s + i.quantity, 0),
      r.refundAmount.toFixed(2),
      r.reason || '',
      r.adminNotes || '',
      new Date(r.createdAt).toLocaleString()
    ].map(esc).join(','));

    const csv = [headers.join(','), ...lines].join('\r\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const stamp = new Date().toISOString().slice(0, 10);
    a.download = `returns_${stamp}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  ngOnInit(): void {
    this.loadReturns();
  }

  loadReturns(): void {
    this.loading.set(true);
    this.returnService.getAll().subscribe({
      next: (data) => { this.returns.set(data); this.loading.set(false); },
      error: () => {
        this.returns.set([]);
        this.loading.set(false);
        this.toast('Failed to load returns');
      }
    });
  }

  countByStatus(status: ReturnStatus): number {
    return this.returns().filter(r => r.status === status).length;
  }

  badgeClass(status: ReturnStatus): string {
    switch (status) {
      case 'Requested': return 'bg-warning text-dark';
      case 'Approved': return 'bg-primary';
      case 'PickupScheduled': return 'bg-info text-dark';
      case 'PickedUp': return 'bg-info';
      case 'Received': return 'bg-primary';
      case 'Refunded': return 'bg-success';
      case 'Rejected': return 'bg-danger';
      default: return 'bg-secondary';
    }
  }

  // ---- Lifecycle helpers ----
  stageIndex(status: ReturnStatus): number {
    const i = this.lifecycleStages.indexOf(status);
    return i === -1 ? -1 : i; // Rejected -> -1 (no progress chips lit)
  }

  stageLabel(stage: string): string {
    const labels: Record<string, string> = {
      Requested: 'Requested',
      Approved: 'Approved',
      PickupScheduled: 'Pickup Scheduled',
      PickedUp: 'Picked Up',
      Received: 'Received',
      Refunded: 'Refunded'
    };
    return labels[stage] || stage;
  }

  /** The action button(s) available from the current status. */
  nextActions(status: ReturnStatus): { status: ReturnStatusUpdate['status']; label: string; icon: string; css: string }[] {
    switch (status) {
      case 'Requested':
        return [
          { status: 'Approved', label: 'Approve', icon: 'bi-check-lg', css: 'btn-primary' },
          { status: 'Rejected', label: 'Reject', icon: 'bi-x-lg', css: 'btn-outline-danger' }
        ];
      case 'Approved':
        return [
          { status: 'PickupScheduled', label: 'Schedule Pickup', icon: 'bi-calendar-event', css: 'btn-info text-white' },
          { status: 'Rejected', label: 'Reject', icon: 'bi-x-lg', css: 'btn-outline-danger' }
        ];
      case 'PickupScheduled':
        return [
          { status: 'PickedUp', label: 'Mark Picked Up', icon: 'bi-box-seam', css: 'btn-info text-white' },
          { status: 'Rejected', label: 'Reject', icon: 'bi-x-lg', css: 'btn-outline-danger' }
        ];
      case 'PickedUp':
        return [{ status: 'Received', label: 'Mark Item Received', icon: 'bi-inboxes', css: 'btn-primary' }];
      case 'Received':
        return [{ status: 'Refunded', label: 'Mark Refunded', icon: 'bi-cash-coin', css: 'btn-success' }];
      default:
        return [];
    }
  }

  /** Route an action to the right handler (reject + pickup open modals). */
  doAction(ret: ReturnRequest, status: ReturnStatusUpdate['status']): void {
    if (status === 'Rejected') { this.openReject(ret); return; }
    if (status === 'PickupScheduled') { this.openPickup(ret); return; }
    this.updateStatus(ret, status);
  }

  updateStatus(ret: ReturnRequest, status: ReturnStatusUpdate['status'], extra?: { adminNotes?: string; pickupDate?: string }): void {
    this.processingId = ret.id;
    this.returnService.updateStatus(ret.id, { status, ...extra }).subscribe({
      next: (res) => {
        this.processingId = null;
        if (res.success) {
          this.toast('Return updated');
          this.loadReturns();
        } else {
          this.toast(res.message || 'Could not update return');
        }
      },
      error: (err) => {
        this.processingId = null;
        this.toast(err?.error?.message || 'Could not update return');
      }
    });
  }

  // ---- Full detail (eye icon) ----
  openDetail(ret: ReturnRequest): void {
    this.detailReturn.set(ret);
  }

  closeDetail(): void {
    this.detailReturn.set(null);
  }

  // ---- Pickup scheduling ----
  openPickup(ret: ReturnRequest): void {
    this.returnToPickup = ret;
    this.pickupDate = '';
    this.pickupNote = '';
    this.showPickup = true;
  }

  closePickup(): void {
    this.showPickup = false;
    this.returnToPickup = null;
  }

  confirmPickup(): void {
    if (!this.returnToPickup || !this.pickupDate) return;
    const ret = this.returnToPickup;
    this.showPickup = false;
    this.updateStatus(ret, 'PickupScheduled', { pickupDate: this.pickupDate, adminNotes: this.pickupNote || undefined });
    this.returnToPickup = null;
  }

  openReject(ret: ReturnRequest): void {
    this.returnToReject = ret;
    this.rejectNotes = '';
    this.showReject = true;
  }

  closeReject(): void {
    this.showReject = false;
    this.returnToReject = null;
  }

  confirmReject(): void {
    if (!this.returnToReject) return;
    const ret = this.returnToReject;
    this.showReject = false;
    this.updateStatus(ret, 'Rejected', { adminNotes: this.rejectNotes || undefined });
    this.returnToReject = null;
  }

  private toast(message: string): void {
    this.snackBar.open(message, 'Close', { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' });
  }
}
