import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { OrderService } from '../../../core/services/order.service';
import { ThemeService } from '../../../core/services/theme.service';
import { OrderDto } from '../../../core/models';

import { CounterSaleService } from '../../../core/services/counter-sale.service';
import { payLabel } from '../../../shared/bill/bill-html';

@Component({
  selector: 'app-orders-report',
  standalone: true,
  imports: [CommonModule, FormsModule, MatPaginatorModule],
  template: `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
      <h5 class="fw-semibold mb-0">Orders Report</h5>
      <div class="d-flex gap-2">
        <button class="btn btn-outline-success btn-sm" (click)="exportExcel()" [disabled]="!filteredOrders().length">
          <i class="bi bi-file-earmark-excel me-1"></i> Export Excel
        </button>
        <button class="btn btn-outline-danger btn-sm" (click)="exportPdf()" [disabled]="!filteredOrders().length">
          <i class="bi bi-file-earmark-pdf me-1"></i> Export PDF
        </button>
      </div>
    </div>

    <!-- Filters -->
    <div class="row g-3 mb-4">
      <div class="col-md-2">
        <label class="form-label small text-muted mb-1">From Date</label>
        <input type="date" class="form-control" [ngModel]="startDate()" (ngModelChange)="startDate.set($event); currentPage.set(1)">
      </div>
      <div class="col-md-2">
        <label class="form-label small text-muted mb-1">To Date</label>
        <input type="date" class="form-control" [ngModel]="endDate()" (ngModelChange)="endDate.set($event); currentPage.set(1)">
      </div>
      <div [class]="counterSales.usable() ? 'col-md-3' : 'col-md-6'">
        <label class="form-label small text-muted mb-1">Status</label>
        <select class="form-select" [ngModel]="selectedStatus()" (ngModelChange)="selectedStatus.set($event); currentPage.set(1)">
          <option value="">All Statuses</option>
          @for (status of orderStatuses; track status) {
            <option [value]="status">{{ status }}</option>
          }
        </select>
      </div>
      <!-- Only for admins who bill at the counter (Menu Access: Counter Sale). -->
      @if (counterSales.usable()) {
      <div class="col-md-3">
        <label class="form-label small text-muted mb-1">Where from</label>
        <select class="form-select" [ngModel]="selectedSource()" (ngModelChange)="selectedSource.set($event); currentPage.set(1)">
          <option value="">Online and store</option>
          <option value="Online">Online orders</option>
          <option value="Store">Store sales (counter)</option>
        </select>
      </div>
      }
      <div class="col-md-2 d-flex align-items-end">
        <button class="btn btn-light border w-100" (click)="resetFilters()">
          <i class="bi bi-arrow-counterclockwise me-1"></i> Reset
        </button>
      </div>
    </div>

    @if (loading()) {
      <div class="d-flex justify-content-center py-5">
        <div class="spinner-border text-primary" role="status">
          <span class="visually-hidden">Loading...</span>
        </div>
      </div>
    } @else {
      <!-- Summary cards -->
      <div class="row g-3 mb-4">
        <div [class]="counterSales.usable() ? 'col-6 col-md-3' : 'col-6 col-md-4'">
          <div class="card border-0 bg-primary bg-opacity-10 text-center">
            <div class="card-body py-3">
              <p class="h3 fw-bold text-primary mb-1">{{ filteredOrders().length }}</p>
              <p class="text-muted mb-0">Orders</p>
            </div>
          </div>
        </div>
        <div [class]="counterSales.usable() ? 'col-6 col-md-3' : 'col-6 col-md-4'">
          <div class="card border-0 bg-success bg-opacity-10 text-center">
            <div class="card-body py-3">
              <p class="h3 fw-bold text-success mb-1">{{ totalRevenue() | currency:'INR' }}</p>
              <p class="text-muted mb-0">Total Revenue</p>
            </div>
          </div>
        </div>
        <div [class]="counterSales.usable() ? 'col-6 col-md-3' : 'col-12 col-md-4'">
          <div class="card border-0 bg-info bg-opacity-10 text-center">
            <div class="card-body py-3">
              <p class="h3 fw-bold text-info mb-1">{{ totalItems() }}</p>
              <p class="text-muted mb-0">Items Sold</p>
            </div>
          </div>
        </div>
        @if (counterSales.usable()) {
        <div class="col-6 col-md-3">
          <div class="card border-0 bg-warning bg-opacity-10 text-center">
            <div class="card-body py-3">
              <p class="fw-bold mb-1"><i class="bi bi-globe2 me-1"></i>{{ channel().online | currency:'INR' }} <small class="text-muted fw-normal">({{ channel().onlineCount }})</small></p>
              <p class="fw-bold mb-1"><i class="bi bi-shop-window me-1"></i>{{ channel().store | currency:'INR' }} <small class="text-muted fw-normal">({{ channel().storeCount }})</small></p>
              <p class="text-muted mb-0">Online · Store</p>
            </div>
          </div>
        </div>
        }
      </div>

      @if (filteredOrders().length === 0) {
        <div class="text-center text-muted py-5">
          <i class="bi bi-inbox fs-1 d-block mb-2"></i>
          No orders match the selected filters.
        </div>
      } @else {
        <div class="table-responsive">
          <table class="table table-hover align-middle mb-0">
            <thead class="bg-light">
              <tr>
                <th class="border-0">Order #</th>
                <th class="border-0">Date</th>
                <th class="border-0">Customer</th>
                <th class="border-0">Ship To</th>
                <th class="border-0">Status</th>
                <th class="border-0">Payment</th>
                <th class="border-0 text-center">Items</th>
                <th class="border-0 text-end">Total</th>
                <th class="border-0 text-center">Label</th>
              </tr>
            </thead>
            <tbody>
              @for (o of paginatedOrders(); track o.id) {
                <tr>
                  <td class="fw-medium">{{ o.orderNumber }}</td>
                  <td>{{ o.createdAt | date:'dd MMM yyyy, hh:mm a' }}</td>
                  <td>
                    <p class="mb-0">{{ o.customerName || '—' }}
                      @if (o.source === 'Store') { <span class="badge bg-info-subtle text-info-emphasis border border-info-subtle ms-1"><i class="bi bi-shop-window me-1"></i>Store</span> }
                      @else if (counterSales.usable()) { <span class="badge bg-light text-secondary border ms-1">Online</span> }</p>
                    <small class="text-muted">{{ o.customerEmail }}</small>
                  </td>
                  <td style="max-width: 240px;">
                    @if (o.source === 'Store') {
                      <span class="text-muted small">Bought at the store</span>
                    } @else if (o.shippingAddress) {
                      <p class="mb-0 small">{{ o.shippingAddress.fullName }}</p>
                      <small class="text-muted d-block">{{ addressLine(o) }}</small>
                      @if (o.shippingAddress.phone) {
                        <small class="text-muted"><i class="bi bi-telephone me-1"></i>{{ o.shippingAddress.phone }}</small>
                      }
                    } @else {
                      <span class="text-muted">—</span>
                    }
                  </td>
                  <td>
                    <span class="badge" [style.background-color]="getStatusColor(o.status)">{{ o.status }}</span>
                  </td>
                  <td>
                    <span class="d-block">{{ payLabel(o.paymentMethod) }}</span>
                    <small class="text-muted">{{ o.paymentStatus }}</small>
                  </td>
                  <td class="text-center">{{ countItems(o) }}</td>
                  <td class="text-end fw-medium text-success">{{ o.totalAmount | currency:'INR' }}</td>
                  <td class="text-center">
                    <button class="btn btn-sm btn-outline-secondary" title="Print shipping label" (click)="printLabel(o)">
                      <i class="bi bi-printer"></i>
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <div class="mt-4 pt-3 border-top">
          <mat-paginator
            [length]="filteredOrders().length"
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
    .table th {
      font-weight: 600;
      font-size: 0.875rem;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: var(--adm-muted);
    }
    .badge { color: #fff; font-weight: 500; }
  `]
})
export class OrdersReportComponent implements OnInit {
  private orderService = inject(OrderService);
  private themeService = inject(ThemeService);
  /** The Online / Store filter and split show only to admins who bill at the counter. */
  readonly counterSales = inject(CounterSaleService);

  orderStatuses = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Refunded'];

  loading = signal(true);
  orders = signal<OrderDto[]>([]);

  // Filters
  startDate = signal<string>('');
  endDate = signal<string>('');
  selectedStatus = signal<string>('');
  /** Online orders, store (counter) sales, or both. */
  selectedSource = signal<string>('');
  payLabel = payLabel;

  // Pagination
  currentPage = signal(1);
  pageSize = signal(25);

  filteredOrders = computed(() => {
    const start = this.startDate();
    const end = this.endDate();
    const status = this.selectedStatus();
    const startTime = start ? new Date(start + 'T00:00:00').getTime() : null;
    const endTime = end ? new Date(end + 'T23:59:59').getTime() : null;

    return this.orders().filter(o => {
      if (status && o.status !== status) return false;
      if (this.selectedSource() && this.counterSales.usable() && (o.source ?? 'Online') !== this.selectedSource()) return false;
      if (startTime !== null || endTime !== null) {
        const t = new Date(o.createdAt).getTime();
        if (startTime !== null && t < startTime) return false;
        if (endTime !== null && t > endTime) return false;
      }
      return true;
    });
  });

  channel = computed(() => {
    const list = this.filteredOrders();
    const store = list.filter(o => o.source === 'Store');
    const online = list.filter(o => o.source !== 'Store');
    const sum = (l: typeof list) => l.reduce((t, o) => t + (o.totalAmount || 0), 0);
    return { online: sum(online), store: sum(store), onlineCount: online.length, storeCount: store.length };
  });

  totalRevenue = computed(() => this.filteredOrders().reduce((sum, o) => sum + (o.totalAmount || 0), 0));
  totalItems = computed(() => this.filteredOrders().reduce((sum, o) => sum + this.countItems(o), 0));

  paginatedOrders = computed(() => {
    const startIndex = (this.currentPage() - 1) * this.pageSize();
    return this.filteredOrders().slice(startIndex, startIndex + this.pageSize());
  });

  ngOnInit(): void {
    this.loadOrders();
    // Populate store info (logo/brand/from-address) for the shipping label.
    this.themeService.getStoreInfo().subscribe();
  }

  /** Single-line composed shipping address (line1, line2, city, state, pincode, country). */
  addressLine(o: OrderDto): string {
    const a = o.shippingAddress;
    if (!a) return '';
    return [a.addressLine1, a.addressLine2, a.city, a.state, a.postalCode, a.country]
      .filter(v => !!v && v.trim())
      .join(', ');
  }

  loadOrders(): void {
    this.loading.set(true);
    this.orderService.getAll().subscribe({
      next: (response) => {
        this.orders.set(response?.data?.orders ?? []);
        this.loading.set(false);
      },
      error: () => {
        this.orders.set([]);
        this.loading.set(false);
      }
    });
  }

  resetFilters(): void {
    this.startDate.set('');
    this.endDate.set('');
    this.selectedStatus.set('');
    this.selectedSource.set('');
    this.currentPage.set(1);
  }

  onPageChange(event: PageEvent): void {
    this.pageSize.set(event.pageSize);
    this.currentPage.set(event.pageIndex + 1);
  }

  countItems(o: OrderDto): number {
    return (o.items ?? []).reduce((sum, i) => sum + (i.quantity || 0), 0);
  }

  getStatusColor(status: string): string {
    const colors: Record<string, string> = {
      'Pending': '#FFA726',
      'Confirmed': '#42A5F5',
      'Processing': '#26C6DA',
      'Shipped': '#AB47BC',
      'Delivered': '#66BB6A',
      'Cancelled': '#EF5350',
      'Refunded': '#8D6E63'
    };
    return colors[status] || '#9E9E9E';
  }

  // ---- Exports ----

  private buildRows(): (string | number)[][] {
    return this.filteredOrders().map(o => [
      o.orderNumber,
      this.formatDate(o.createdAt),
      o.source === 'Store' ? 'Store' : 'Online',
      o.customerName || '',
      o.customerEmail || '',
      o.shippingAddress?.fullName || '',
      o.shippingAddress?.phone || '',
      this.addressLine(o),
      o.status,
      payLabel(o.paymentMethod),
      o.paymentStatus || '',
      this.countItems(o),
      Number((o.totalAmount || 0).toFixed(2))
    ]);
  }

  private headers = ['Order #', 'Date', 'Source', 'Customer', 'Email', 'Ship To', 'Phone', 'Shipping Address', 'Status', 'Payment Method', 'Payment Status', 'Items', 'Total (INR)'];

  private fileBaseName(): string {
    const parts = ['orders-report'];
    if (this.startDate()) parts.push('from-' + this.startDate());
    if (this.endDate()) parts.push('to-' + this.endDate());
    if (this.selectedStatus()) parts.push(this.selectedStatus().toLowerCase());
    if (this.selectedSource()) parts.push(this.selectedSource().toLowerCase());
    return parts.join('_');
  }

  private formatDate(iso: string): string {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  exportExcel(): void {
    const aoa = [this.headers, ...this.buildRows()];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [
      { wch: 16 }, { wch: 20 }, { wch: 22 }, { wch: 26 }, { wch: 22 }, { wch: 14 },
      { wch: 45 }, { wch: 12 }, { wch: 16 }, { wch: 14 }, { wch: 8 }, { wch: 14 }
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Orders');
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([buf], { type: 'application/octet-stream' }), `${this.fileBaseName()}.xlsx`);
  }

  exportPdf(): void {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

    doc.setFontSize(16);
    doc.text('Orders Report', 40, 40);

    doc.setFontSize(10);
    doc.setTextColor(110);
    const rangeParts: string[] = [];
    if (this.startDate() || this.endDate()) {
      rangeParts.push(`Date: ${this.startDate() || 'start'} to ${this.endDate() || 'today'}`);
    }
    rangeParts.push(`Status: ${this.selectedStatus() || 'All'}`);
    rangeParts.push(`Orders: ${this.filteredOrders().length}`);
    rangeParts.push(`Revenue: INR ${this.totalRevenue().toLocaleString('en-IN')}`);
    doc.text(rangeParts.join('   |   '), 40, 58);

    autoTable(doc, {
      head: [this.headers],
      body: this.buildRows().map(r => r.map(c => String(c))),
      startY: 72,
      styles: { fontSize: 7, cellPadding: 3, overflow: 'linebreak' },
      headStyles: { fillColor: [25, 118, 210] },
      alternateRowStyles: { fillColor: [245, 247, 250] },
      columnStyles: { 7: { cellWidth: 150 }, 11: { halign: 'center' }, 12: { halign: 'right' } }
    });

    doc.save(`${this.fileBaseName()}.pdf`);
  }

  // ---- Per-order shipping label (sticker) ----

  private esc(v: unknown): string {
    return String(v ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /** Open a print window with a 4x6 shipping-label sticker for a single order. */
  printLabel(o: OrderDto): void {
    const theme = this.themeService.theme();
    const store = this.themeService.storeInfo();
    const brandName = theme?.brandName || store?.brandName || 'ARN-ME';
    const logoUrl = theme?.logoUrl || store?.logoUrl || '';
    const a = o.shippingAddress;

    const isCOD = (o.paymentMethod || '').toUpperCase().includes('COD');
    const amount = (o.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const itemRows = (o.items ?? []).map(i => {
      const variant = [i.size, i.color].filter(Boolean).join(' / ');
      return `<tr>
        <td>${this.esc(i.productName)}${variant ? ` <span class="muted">(${this.esc(variant)})</span>` : ''}</td>
        <td class="qty">x${this.esc(i.quantity)}</td>
      </tr>`;
    }).join('');

    const fromBits = [store?.storeAddress, store?.supportPhone ? 'Ph: ' + store.supportPhone : '']
      .filter(Boolean).map(b => this.esc(b)).join(' &middot; ');

    const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>Label ${this.esc(o.orderNumber)}</title>
<style>
  @page { size: 100mm 150mm; margin: 4mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; margin: 0; color: #111; }
  .label { width: 92mm; padding: 4mm; border: 2px solid #111; border-radius: 4px; }
  .brand { display: flex; align-items: center; gap: 8px; border-bottom: 2px solid #111; padding-bottom: 6px; margin-bottom: 6px; }
  .brand img { max-height: 42px; max-width: 120px; object-fit: contain; }
  .brand .name { font-size: 20px; font-weight: 800; letter-spacing: 1px; }
  .row { display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 4px; }
  .section-title { font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: #555; margin: 6px 0 2px; }
  .ship-to { font-size: 13px; line-height: 1.35; }
  .ship-to .who { font-weight: 700; font-size: 14px; }
  .cod { display: inline-block; margin-top: 4px; padding: 3px 8px; border: 2px solid #111; border-radius: 4px; font-weight: 800; font-size: 13px; }
  .prepaid { display: inline-block; margin-top: 4px; padding: 3px 8px; border: 1px dashed #555; border-radius: 4px; font-weight: 600; font-size: 12px; color: #555; }
  table.items { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 2px; }
  table.items td { border-bottom: 1px dotted #bbb; padding: 2px 0; vertical-align: top; }
  table.items td.qty { text-align: right; white-space: nowrap; width: 36px; font-weight: 700; }
  .muted { color: #777; }
  .from { border-top: 1px solid #999; margin-top: 8px; padding-top: 4px; font-size: 9px; color: #555; }
  .meta { border-top: 1px dashed #999; margin-top: 6px; padding-top: 4px; }
</style></head>
<body>
  <div class="label">
    <div class="brand">
      ${logoUrl ? `<img src="${this.esc(logoUrl)}" alt="logo">` : ''}
      <span class="name">${this.esc(brandName)}</span>
    </div>

    <div class="row">
      <span><strong>Order:</strong> ${this.esc(o.orderNumber)}</span>
      <span>${this.esc(this.formatDate(o.createdAt))}</span>
    </div>

    <div class="section-title">Ship To</div>
    <div class="ship-to">
      <div class="who">${this.esc(a?.fullName || o.customerName || '')}</div>
      <div>${this.esc(this.addressLine(o))}</div>
      ${a?.phone ? `<div><strong>Ph:</strong> ${this.esc(a.phone)}</div>` : ''}
    </div>

    ${isCOD
      ? `<div class="cod">COD: collect ₹${this.esc(amount)}</div>`
      : `<div class="prepaid">PREPAID &middot; ₹${this.esc(amount)}</div>`}

    <div class="meta">
      <div class="section-title">Contents (${this.esc(this.countItems(o))} item${this.countItems(o) === 1 ? '' : 's'})</div>
      <table class="items">${itemRows || '<tr><td class="muted">No item details</td><td></td></tr>'}</table>
    </div>

    ${fromBits ? `<div class="from"><strong>From:</strong> ${fromBits}</div>` : ''}
  </div>
  <script>
    window.onload = function () { window.focus(); window.print(); };
    window.onafterprint = function () { window.close(); };
  </script>
</body></html>`;

    const w = window.open('', '_blank', 'width=420,height=640');
    if (!w) {
      alert('Please allow pop-ups to print the shipping label.');
      return;
    }
    w.document.open();
    w.document.write(html);
    w.document.close();
  }
}
