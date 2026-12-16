import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ReturnService } from '../../../core/services/return.service';
import { ReturnRequest } from '../../../core/models';

@Component({
  selector: 'app-refunds-report',
  standalone: true,
  imports: [CommonModule, FormsModule, MatPaginatorModule],
  template: `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
      <h5 class="fw-semibold mb-0">Refund Report</h5>
      <div class="d-flex gap-2">
        <button class="btn btn-outline-success btn-sm" (click)="exportExcel()" [disabled]="!filtered().length">
          <i class="bi bi-file-earmark-excel me-1"></i> Export Excel
        </button>
        <button class="btn btn-outline-danger btn-sm" (click)="exportPdf()" [disabled]="!filtered().length">
          <i class="bi bi-file-earmark-pdf me-1"></i> Export PDF
        </button>
      </div>
    </div>

    <!-- Filters -->
    <div class="row g-3 mb-4">
      <div class="col-md-4">
        <label class="form-label small text-muted mb-1">From Date</label>
        <input type="date" class="form-control" [ngModel]="startDate()" (ngModelChange)="startDate.set($event); currentPage.set(1)">
      </div>
      <div class="col-md-4">
        <label class="form-label small text-muted mb-1">To Date</label>
        <input type="date" class="form-control" [ngModel]="endDate()" (ngModelChange)="endDate.set($event); currentPage.set(1)">
      </div>
      <div class="col-md-4 d-flex align-items-end">
        <button class="btn btn-light border w-100" (click)="resetFilters()">
          <i class="bi bi-arrow-counterclockwise me-1"></i> Reset
        </button>
      </div>
    </div>

    @if (loading()) {
      <div class="d-flex justify-content-center py-5">
        <div class="spinner-border text-primary" role="status"><span class="visually-hidden">Loading...</span></div>
      </div>
    } @else {
      <!-- Summary -->
      <div class="row g-3 mb-4">
        <div class="col-md-6">
          <div class="card border-0 bg-primary bg-opacity-10 text-center">
            <div class="card-body py-3">
              <p class="h3 fw-bold text-primary mb-1">{{ filtered().length }}</p>
              <p class="text-muted mb-0">Refunds</p>
            </div>
          </div>
        </div>
        <div class="col-md-6">
          <div class="card border-0 bg-success bg-opacity-10 text-center">
            <div class="card-body py-3">
              <p class="h3 fw-bold text-success mb-1">{{ totalRefunded() | currency:'INR' }}</p>
              <p class="text-muted mb-0">Total Refunded</p>
            </div>
          </div>
        </div>
      </div>

      @if (filtered().length === 0) {
        <div class="text-center text-muted py-5">
          <i class="bi bi-cash-stack fs-1 d-block mb-2"></i>
          No refunds match the selected filters.
        </div>
      } @else {
        <div class="table-responsive">
          <table class="table table-hover align-middle mb-0">
            <thead class="bg-light">
              <tr>
                <th class="border-0">Return #</th>
                <th class="border-0">Order #</th>
                <th class="border-0">Customer</th>
                <th class="border-0">Items</th>
                <th class="border-0 text-end">Refund</th>
                <th class="border-0">Refunded On</th>
              </tr>
            </thead>
            <tbody>
              @for (r of paginated(); track r.id) {
                <tr>
                  <td class="fw-medium">{{ r.returnNumber }}</td>
                  <td>{{ r.orderNumber }}</td>
                  <td>
                    <p class="mb-0">{{ r.customerName || '—' }}</p>
                    <small class="text-muted">{{ r.customerEmail }}</small>
                  </td>
                  <td class="small">{{ itemsSummary(r) }}</td>
                  <td class="text-end fw-medium text-success">{{ r.refundAmount | currency:'INR' }}</td>
                  <td>{{ (r.processedAt || r.updatedAt) | date:'dd MMM yyyy, hh:mm a' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <div class="mt-4 pt-3 border-top">
          <mat-paginator
            [length]="filtered().length"
            [pageSize]="pageSize()"
            [pageSizeOptions]="[10, 25, 50, 100]"
            [pageIndex]="currentPage() - 1"
            (page)="onPageChange($event)"
            showFirstLastButtons
            class="border-0">
          </mat-paginator>
        </div>
      }
    }
  `,
  styles: [`
    .table th { font-weight: 600; font-size: 0.875rem; text-transform: uppercase; letter-spacing: 0.5px; color: var(--adm-muted); }
  `]
})
export class RefundsReportComponent implements OnInit {
  private returnService = inject(ReturnService);

  loading = signal(true);
  refunds = signal<ReturnRequest[]>([]);

  startDate = signal<string>('');
  endDate = signal<string>('');

  currentPage = signal(1);
  pageSize = signal(25);

  /** Date used for filtering/reporting = when the refund was processed. */
  private refundDate(r: ReturnRequest): string {
    return r.processedAt || r.updatedAt || r.createdAt;
  }

  filtered = computed(() => {
    const start = this.startDate();
    const end = this.endDate();
    const startTime = start ? new Date(start + 'T00:00:00').getTime() : null;
    const endTime = end ? new Date(end + 'T23:59:59').getTime() : null;

    return this.refunds().filter(r => {
      if (startTime !== null || endTime !== null) {
        const t = new Date(this.refundDate(r)).getTime();
        if (startTime !== null && t < startTime) return false;
        if (endTime !== null && t > endTime) return false;
      }
      return true;
    });
  });

  totalRefunded = computed(() => this.filtered().reduce((sum, r) => sum + (r.refundAmount || 0), 0));

  paginated = computed(() => {
    const startIndex = (this.currentPage() - 1) * this.pageSize();
    return this.filtered().slice(startIndex, startIndex + this.pageSize());
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.returnService.getAll('Refunded').subscribe({
      next: (data) => { this.refunds.set(data || []); this.loading.set(false); },
      error: () => { this.refunds.set([]); this.loading.set(false); }
    });
  }

  resetFilters(): void {
    this.startDate.set('');
    this.endDate.set('');
    this.currentPage.set(1);
  }

  onPageChange(event: PageEvent): void {
    this.pageSize.set(event.pageSize);
    this.currentPage.set(event.pageIndex + 1);
  }

  itemsSummary(r: ReturnRequest): string {
    return (r.items || []).map(i => `${i.productName} x${i.quantity}`).join(', ');
  }

  // ---- Exports ----
  private headers = ['Return #', 'Order #', 'Customer', 'Email', 'Items', 'Refund (INR)', 'Refunded On'];

  private formatDate(iso?: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  private buildRows(): (string | number)[][] {
    return this.filtered().map(r => [
      r.returnNumber,
      r.orderNumber,
      r.customerName || '',
      r.customerEmail || '',
      this.itemsSummary(r),
      Number((r.refundAmount || 0).toFixed(2)),
      this.formatDate(this.refundDate(r))
    ]);
  }

  private fileBaseName(): string {
    const parts = ['refund-report'];
    if (this.startDate()) parts.push('from-' + this.startDate());
    if (this.endDate()) parts.push('to-' + this.endDate());
    return parts.join('_');
  }

  exportExcel(): void {
    const aoa = [this.headers, ...this.buildRows()];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{ wch: 22 }, { wch: 20 }, { wch: 22 }, { wch: 26 }, { wch: 40 }, { wch: 14 }, { wch: 22 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Refunds');
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([buf], { type: 'application/octet-stream' }), `${this.fileBaseName()}.xlsx`);
  }

  exportPdf(): void {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    doc.setFontSize(16);
    doc.text('Refund Report', 40, 40);
    doc.setFontSize(10);
    doc.setTextColor(110);
    const parts: string[] = [];
    if (this.startDate() || this.endDate()) parts.push(`Date: ${this.startDate() || 'start'} to ${this.endDate() || 'today'}`);
    parts.push(`Refunds: ${this.filtered().length}`);
    parts.push(`Total: INR ${this.totalRefunded().toLocaleString('en-IN')}`);
    doc.text(parts.join('   |   '), 40, 58);

    autoTable(doc, {
      head: [this.headers],
      body: this.buildRows().map(r => r.map(c => String(c))),
      startY: 72,
      styles: { fontSize: 8, cellPadding: 3, overflow: 'linebreak' },
      headStyles: { fillColor: [25, 118, 210] },
      alternateRowStyles: { fillColor: [245, 247, 250] },
      columnStyles: { 4: { cellWidth: 220 }, 5: { halign: 'right' } }
    });

    doc.save(`${this.fileBaseName()}.pdf`);
  }
}
