import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { OrderService } from '../../../core/services/order.service';
import { CounterSaleService } from '../../../core/services/counter-sale.service';
import { OrderDto, OrderStatus } from '../../../core/models';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { LabelPreviewComponent } from '../../../shared/label/label-preview.component';
import { OrderBill } from '../../../core/models/counter-sale.model';

@Component({
  selector: 'app-order-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    MatDialogModule,
    MatSnackBarModule,
    LabelPreviewComponent
  ],
  template: `
    <div class="container-fluid">
      <!-- Page Header -->
      <div class="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center mb-4">
        <div>
          <h1 class="h3 fw-bold text-dark mb-1">Orders</h1>
          <p class="text-muted mb-0">Manage customer orders</p>
        </div>
        @if (counterSales.usable()) {
          <a class="btn btn-primary mt-3 mt-sm-0" routerLink="/counter-sale"><i class="bi bi-shop-window me-1"></i>Counter sale</a>
        }
      </div>

      <!-- Stats Cards -->
      <div class="row g-3 mb-4">
        @for (stat of orderStats; track stat.status) {
          <div class="col-6 col-md">
            <button class="card border-2 h-100 w-100 text-start"
                    [class.border-primary]="selectedStatus === stat.status"
                    [class.bg-primary]="selectedStatus === stat.status"
                    [class.bg-opacity-10]="selectedStatus === stat.status"
                    (click)="filterByStatus(stat.status)">
              <div class="card-body py-3">
                <p class="h4 fw-bold mb-1" [style.color]="stat.color">{{ stat.count }}</p>
                <p class="text-muted mb-0 small">{{ stat.label }}</p>
              </div>
            </button>
          </div>
        }
      </div>

      <!-- Content Card -->
      <div class="card border-0 shadow-sm">
        <div class="card-body">
          <!-- Search & Filters -->
          <div class="row g-3 mb-4">
            <div [class]="counterSales.usable() ? 'col-md-5' : 'col-md-9'">
              <div class="input-group">
                <span class="input-group-text bg-white">
                  <i class="bi bi-search text-muted"></i>
                </span>
                <input type="text"
                       class="form-control border-start-0"
                       [(ngModel)]="searchTerm"
                       (input)="applyFilter()"
                       placeholder="Search by order #, customer...">
              </div>
            </div>

            <!-- Only for admins who bill at the counter (Menu Access: Counter Sale). -->
            @if (counterSales.usable()) {
            <div class="col-md-4">
              <div class="btn-group w-100" role="group" aria-label="Where the order came from">
                @for (s of sources; track s.code) {
                  <button type="button" class="btn" [class.btn-primary]="selectedSource === s.code" [class.btn-outline-secondary]="selectedSource !== s.code"
                          [attr.aria-pressed]="selectedSource === s.code" (click)="selectedSource = s.code; applyFilter()">
                    <i class="bi bi-{{ s.icon }} me-1"></i>{{ s.label }}</button>
                }
              </div>
            </div>
            }

            <div class="col-md-3">
              <select class="form-select"
                      [(ngModel)]="selectedStatus"
                      (change)="applyFilter()">
                <option value="">All Statuses</option>
                @for (status of orderStatuses; track status) {
                  <option [value]="status">{{ status }}</option>
                }
              </select>
            </div>
          </div>

          <!-- Bulk actions bar -->
          @if (selectedIds().size > 0) {
            <div class="d-flex flex-wrap gap-2 align-items-center justify-content-between bg-light border rounded px-3 py-2 mb-3">
              <span class="fw-medium">
                <i class="bi bi-check2-square me-1"></i>{{ selectedIds().size }} selected
              </span>
              <div class="d-flex flex-wrap gap-2">
                <button class="btn btn-sm btn-outline-secondary" (click)="clearSelection()" [disabled]="deleting()">Clear</button>
                <button class="btn btn-sm btn-primary" (click)="printLabels()" [disabled]="deleting() || labelBusy() || !sendable().length"
                        [title]="sendable().length ? 'Courier labels for the selected orders' : 'Store sales and cancelled orders do not need a courier label'">
                  @if (labelBusy()) { <span class="spinner-border spinner-border-sm me-1"></span> }
                  <i class="bi bi-tag me-1"></i>Print {{ sendable().length }} label{{ sendable().length === 1 ? '' : 's' }}
                </button>
                <button class="btn btn-sm btn-danger" (click)="bulkDelete()" [disabled]="deleting()">
                  @if (deleting()) { <span class="spinner-border spinner-border-sm me-1"></span> }
                  <i class="bi bi-trash me-1"></i>Delete selected
                </button>
              </div>
            </div>
          }

          @if (loading()) {
            <div class="d-flex justify-content-center align-items-center py-5">
              <div class="spinner-border text-primary" role="status">
                <span class="visually-hidden">Loading...</span>
              </div>
            </div>
          } @else {
            <!-- Table -->
            <div class="table-responsive">
              <table class="table table-hover align-middle mb-0">
                <thead class="bg-light">
                  <tr>
                    <th scope="col" class="border-0" style="width: 40px;">
                      <input type="checkbox" class="form-check-input"
                             [checked]="allVisibleSelected()"
                             (change)="toggleSelectAll()"
                             title="Select all on this page">
                    </th>
                    <th scope="col" class="border-0">Order #</th>
                    <th scope="col" class="border-0">Customer</th>
                    <th scope="col" class="border-0">Date</th>
                    <th scope="col" class="border-0 text-center">Items</th>
                    <th scope="col" class="border-0">Total</th>
                    <th scope="col" class="border-0 text-center">Payment</th>
                    <th scope="col" class="border-0 text-center">Status</th>
                    <th scope="col" class="border-0 text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @if (paginatedOrders().length === 0) {
                    <tr>
                      <td colspan="9" class="text-center py-5">
                        <i class="bi bi-cart-x fs-1 text-muted d-block mb-2"></i>
                        <p class="text-muted mb-0">No orders found</p>
                      </td>
                    </tr>
                  } @else {
                    @for (order of paginatedOrders(); track order.id) {
                      <tr [class.table-active]="isSelected(order.id)">
                        <td>
                          <input type="checkbox" class="form-check-input"
                                 [checked]="isSelected(order.id)"
                                 (change)="toggleSelect(order.id)">
                        </td>
                        <td>
                          <a [routerLink]="['/orders', order.id]" class="text-primary fw-medium text-decoration-none">
                            {{ order.orderNumber }}
                          </a>
                        </td>
                        <td>
                          <p class="fw-medium mb-0 d-flex align-items-center gap-2">
                            {{ order.customerName || 'Guest' }}
                            @if (order.source === 'Store') {
                              <span class="badge bg-info-subtle text-info-emphasis border border-info-subtle" title="Billed at the store"><i class="bi bi-shop-window me-1"></i>Store</span>
                            } @else if (order.isGuest) {
                              <span class="badge bg-warning-subtle text-warning border border-warning-subtle"><i class="bi bi-person-dash me-1"></i>Guest</span>
                            } @else {
                              <span class="badge bg-success-subtle text-success border border-success-subtle"><i class="bi bi-person-check me-1"></i>Member</span>
                            }
                          </p>
                          <small class="text-muted">@if (order.source === 'Store') { Store sale@if (order.customerEmail) { · } } @else if (counterSales.usable()) { Online@if (order.customerEmail) { · } }{{ order.customerEmail }}</small>
                        </td>
                        <td>
                          {{ order.createdAt | date:'MMM d, y h:mm a' }}
                        </td>
                        <td class="text-center">
                          <span class="badge bg-secondary bg-opacity-10 text-secondary">
                            {{ order.items?.length || 0 }} items
                          </span>
                        </td>
                        <td class="fw-medium">
                          {{ order.totalAmount | currency:'INR' }}
                        </td>
                        <td class="text-center">
                          <span class="status-badge" [class]="getPaymentStatusClass(order.paymentStatus)">
                            {{ order.paymentStatus }}
                          </span>
                        </td>
                        <td class="text-center">
                          <span class="status-badge" [class]="getStatusClass(order.status)">
                            {{ order.status }}
                          </span>
                        </td>
                        <td class="text-end">
                          <a [routerLink]="['/orders', order.id]"
                             class="btn btn-sm btn-outline-primary me-2"
                             title="View Details">
                            <i class="bi bi-eye"></i>
                          </a>
                          @if (needsLabel(order)) {
                            <button type="button" class="btn btn-sm btn-outline-secondary me-2" (click)="printLabels([order.id])" [disabled]="labelBusy()"
                                    title="Print courier label" [attr.aria-label]="'Print courier label for ' + order.orderNumber">
                              <i class="bi bi-tag"></i>
                            </button>
                          }
                          <button class="btn btn-sm btn-outline-danger"
                                  (click)="deleteOrder(order)"
                                  [disabled]="deleting()"
                                  title="Delete Order">
                            <i class="bi bi-trash"></i>
                          </button>
                        </td>
                      </tr>
                    }
                  }
                </tbody>
              </table>
            </div>

            <!-- Pagination -->
            @if (filteredOrders().length > pageSize) {
              <nav class="d-flex justify-content-between align-items-center mt-4 pt-3 border-top">
                <p class="text-muted mb-0 small">
                  Showing {{ startIndex + 1 }} to {{ endIndex }} of {{ filteredOrders().length }} entries
                </p>
                <ul class="pagination pagination-sm mb-0">
                  <li class="page-item" [class.disabled]="currentPage === 1">
                    <a class="page-link" href="javascript:void(0)" (click)="goToPage(currentPage - 1)">
                      <i class="bi bi-chevron-left"></i>
                    </a>
                  </li>
                  @for (page of pages; track $index) {
                    @if (page) {
                      <li class="page-item" [class.active]="currentPage === page">
                        <a class="page-link" href="javascript:void(0)" (click)="goToPage(page)">{{ page }}</a>
                      </li>
                    } @else { <li class="page-item disabled"><span class="page-link">…</span></li> }
                  }
                  <li class="page-item" [class.disabled]="currentPage === totalPages">
                    <a class="page-link" href="javascript:void(0)" (click)="goToPage(currentPage + 1)">
                      <i class="bi bi-chevron-right"></i>
                    </a>
                  </li>
                </ul>
              </nav>
            }
          }
        </div>
      </div>
    </div>
    @if (labels(); as l) { <app-label-preview [bills]="l" (closed)="labels.set(null)" /> }
  `,
  styles: [`
    .table > :not(caption) > * > * {
      padding: 1rem 0.75rem;
    }

    .table th {
      font-weight: 600;
      font-size: 0.875rem;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: var(--adm-muted);
    }

    .card.border-2 {
      border-color: var(--adm-line) !important;
      transition: all 0.2s;
    }

    .card.border-2:hover {
      border-color: var(--adm-accent) !important;
    }
  `]
})
export class OrderListComponent implements OnInit {
  private orderService = inject(OrderService);
  private route = inject(ActivatedRoute);
  readonly counterSales = inject(CounterSaleService);

  /** Where the order came from: the website, or billed at the store. */
  readonly sources = [
    { code: '', label: 'All', icon: 'collection' },
    { code: 'Online', label: 'Online', icon: 'globe2' },
    { code: 'Store', label: 'Store', icon: 'shop-window' },
  ];
  selectedSource = '';
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  loading = signal(true);
  orders = signal<OrderDto[]>([]);
  filteredOrders = signal<OrderDto[]>([]);
  searchTerm = '';
  selectedStatus = '';

  // Bulk-selection of orders for deletion.
  selectedIds = signal<Set<string>>(new Set<string>());
  deleting = signal(false);

  isSelected(id: string): boolean { return this.selectedIds().has(id); }

  toggleSelect(id: string): void {
    const next = new Set(this.selectedIds());
    next.has(id) ? next.delete(id) : next.add(id);
    this.selectedIds.set(next);
  }

  /** Are all rows on the current page selected? */
  allVisibleSelected(): boolean {
    const rows = this.paginatedOrders();
    return rows.length > 0 && rows.every(o => this.selectedIds().has(o.id));
  }

  toggleSelectAll(): void {
    const rows = this.paginatedOrders();
    const next = new Set(this.selectedIds());
    if (this.allVisibleSelected()) {
      rows.forEach(o => next.delete(o.id));
    } else {
      rows.forEach(o => next.add(o.id));
    }
    this.selectedIds.set(next);
  }

  clearSelection(): void { this.selectedIds.set(new Set<string>()); }

  // ---- Courier labels ----
  readonly labels = signal<OrderBill[] | null>(null);
  readonly labelBusy = signal(false);

  /** A store sale is handed over, and a cancelled order is not sent: neither needs a courier label. */
  needsLabel(o: OrderDto): boolean {
    return o.source !== 'Store' && o.status !== 'Cancelled';
  }

  /** The selected orders that are sent by courier, oldest first (the order they are usually packed in). */
  sendable(): string[] {
    const ids = this.selectedIds();
    return this.orders().filter(o => ids.has(o.id) && this.needsLabel(o))
      .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt))).map(o => o.id);
  }

  printLabels(ids = this.sendable()): void {
    if (!ids.length || this.labelBusy()) return;
    if (ids.length > 100) {
      this.snackBar.open('Print up to 100 labels at a time.', 'Close', { duration: 5000 });
      return;
    }
    this.labelBusy.set(true);
    this.counterSales.labels(ids).subscribe({
      next: bills => { this.labelBusy.set(false); this.labels.set(bills); },
      error: e => {
        this.labelBusy.set(false);
        this.snackBar.open(e?.error?.message || e?.message || 'Could not prepare the labels.', 'Close', { duration: 5000 });
      }
    });
  }

  /** Delete a single order (with confirmation). */
  deleteOrder(order: OrderDto): void {
    this.confirmAndDelete(
      [order.id],
      'Delete order',
      `Permanently delete order ${order.orderNumber}? This cannot be undone.`
    );
  }

  /** Delete all currently-selected orders (with confirmation). */
  bulkDelete(): void {
    const ids = Array.from(this.selectedIds());
    if (ids.length === 0) return;
    this.confirmAndDelete(
      ids,
      `Delete ${ids.length} order${ids.length === 1 ? '' : 's'}`,
      `Permanently delete ${ids.length} selected order${ids.length === 1 ? '' : 's'}? This cannot be undone.`
    );
  }

  private confirmAndDelete(ids: string[], title: string, message: string): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      width: '450px', maxWidth: '90vw', panelClass: 'custom-dialog-container',
      data: { title, message, confirmText: 'Delete', cancelText: 'Cancel', confirmColor: 'warn' }
    });
    ref.afterClosed().subscribe(confirmed => {
      if (!confirmed) return;
      this.deleting.set(true);
      const req = ids.length === 1
        ? this.orderService.delete(ids[0])
        : this.orderService.bulkDelete(ids);
      req.subscribe({
        next: (res: any) => {
          this.deleting.set(false);
          this.snackBar.open(res?.message || 'Order(s) deleted', 'Close',
            { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' });
          this.clearSelection();
          this.loadOrders();
        },
        error: (err) => {
          this.deleting.set(false);
          this.snackBar.open(err.error?.message || 'Failed to delete order(s)', 'Close',
            { duration: 5000, horizontalPosition: 'end', verticalPosition: 'top' });
        }
      });
    });
  }

  orderStatuses = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

  orderStats = [
    { status: '', label: 'All Orders', count: 0, color: '#1976d2' },
    { status: 'Pending', label: 'Pending', count: 0, color: '#FFA726' },
    { status: 'Confirmed', label: 'Confirmed', count: 0, color: '#42A5F5' },
    { status: 'Shipped', label: 'Shipped', count: 0, color: '#AB47BC' },
    { status: 'Delivered', label: 'Delivered', count: 0, color: '#66BB6A' }
  ];

  // Pagination
  currentPage = 1;
  pageSize = 10;

  get totalPages(): number {
    return Math.ceil(this.filteredOrders().length / this.pageSize);
  }

  /** First, last and the pages around the current one; null is a gap. */
  get pages(): (number | null)[] {
    const last = this.totalPages;
    const near = [...new Set([1, this.currentPage - 1, this.currentPage, this.currentPage + 1, last])].filter((p) => p >= 1 && p <= last);
    return near.flatMap((p, i) => (i && p - near[i - 1] === 2 ? [p - 1, p] : i && p - near[i - 1] > 2 ? [null, p] : [p]));
  }

  get startIndex(): number {
    return (this.currentPage - 1) * this.pageSize;
  }

  get endIndex(): number {
    return Math.min(this.startIndex + this.pageSize, this.filteredOrders().length);
  }

  paginatedOrders(): OrderDto[] {
    return this.filteredOrders().slice(this.startIndex, this.endIndex);
  }

  ngOnInit(): void {
    const source = this.route.snapshot.queryParamMap.get('source');
    if (source === 'Online' || source === 'Store') this.selectedSource = source;
    this.loadOrders();
  }

  loadOrders(): void {
    this.loading.set(true);
    this.orderService.getAll().subscribe({
      next: (response: any) => {
        if (response.success) {
          // Handle both response formats: response.data.orders or response.data (if array)
          const ordersData = response.data?.orders || (Array.isArray(response.data) ? response.data : []);
          this.orders.set(ordersData);
          this.updateStats(ordersData);
          // Keeps the search, status and source chosen before a reload (or arriving from ?source=Store).
          const page = this.currentPage;
          this.applyFilter();
          this.currentPage = page;
        }
        this.loading.set(false);
      },
      error: () => {
        // Mock data
        const mockOrders: OrderDto[] = [
          {
            id: '1', orderNumber: 'ORD-2024-001', userId: 'u1', customerName: 'John Doe', customerEmail: 'john@example.com',
            status: 'Pending', subtotal: 89.97, taxAmount: 7.20, shippingAmount: 5.99, discountAmount: 0, totalAmount: 103.16,
            paymentMethod: 'Credit Card', paymentStatus: 'Paid', shippingAddress: {} as any, items: [{} as any, {} as any],
            createdAt: new Date().toISOString()
          },
          {
            id: '2', orderNumber: 'ORD-2024-002', userId: 'u2', customerName: 'Jane Smith', customerEmail: 'jane@example.com',
            status: 'Shipped', subtotal: 159.99, taxAmount: 12.80, shippingAmount: 0, discountAmount: 15.99, totalAmount: 156.80,
            paymentMethod: 'PayPal', paymentStatus: 'Paid', shippingAddress: {} as any, items: [{} as any],
            createdAt: new Date(Date.now() - 86400000).toISOString()
          },
          {
            id: '3', orderNumber: 'ORD-2024-003', userId: 'u3', customerName: 'Bob Wilson', customerEmail: 'bob@example.com',
            status: 'Delivered', subtotal: 249.99, taxAmount: 20.00, shippingAmount: 9.99, discountAmount: 0, totalAmount: 279.98,
            paymentMethod: 'Credit Card', paymentStatus: 'Paid', shippingAddress: {} as any, items: [{} as any, {} as any, {} as any],
            createdAt: new Date(Date.now() - 172800000).toISOString()
          },
          {
            id: '4', orderNumber: 'ORD-2024-004', userId: 'u4', customerName: 'Alice Brown', customerEmail: 'alice@example.com',
            status: 'Confirmed', subtotal: 74.99, taxAmount: 6.00, shippingAmount: 5.99, discountAmount: 0, totalAmount: 86.98,
            paymentMethod: 'Credit Card', paymentStatus: 'Pending', shippingAddress: {} as any, items: [{} as any],
            createdAt: new Date(Date.now() - 3600000).toISOString()
          },
          {
            id: '5', orderNumber: 'ORD-2024-005', userId: 'u5', customerName: 'Charlie Davis', customerEmail: 'charlie@example.com',
            status: 'Cancelled', subtotal: 199.99, taxAmount: 16.00, shippingAmount: 0, discountAmount: 20.00, totalAmount: 195.99,
            paymentMethod: 'PayPal', paymentStatus: 'Refunded', shippingAddress: {} as any, items: [{} as any, {} as any],
            createdAt: new Date(Date.now() - 259200000).toISOString()
          }
        ];
        this.orders.set(mockOrders);
        this.filteredOrders.set(mockOrders);
        this.updateStats(mockOrders);
        this.loading.set(false);
      }
    });
  }

  updateStats(orders: OrderDto[]): void {
    const safeOrders = orders || [];
    this.orderStats[0].count = safeOrders.length;
    this.orderStats[1].count = safeOrders.filter(o => o.status === 'Pending').length;
    this.orderStats[2].count = safeOrders.filter(o => o.status === 'Confirmed').length;
    this.orderStats[3].count = safeOrders.filter(o => o.status === 'Shipped').length;
    this.orderStats[4].count = safeOrders.filter(o => o.status === 'Delivered').length;
  }

  applyFilter(): void {
    let filteredData = this.orders();

    if (this.searchTerm) {
      const search = this.searchTerm.toLowerCase();
      filteredData = filteredData.filter(o =>
        o.orderNumber.toLowerCase().includes(search) ||
        o.customerName?.toLowerCase().includes(search) ||
        o.customerEmail?.toLowerCase().includes(search)
      );
    }

    if (this.selectedStatus) {
      filteredData = filteredData.filter(o => o.status === this.selectedStatus);
    }

    if (this.selectedSource && this.counterSales.usable()) {
      filteredData = filteredData.filter(o => (o.source ?? 'Online') === this.selectedSource);
    }

    this.filteredOrders.set(filteredData);
    this.currentPage = 1;
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
    }
  }

  filterByStatus(status: string): void {
    this.selectedStatus = status;
    this.applyFilter();
  }

  getStatusClass(status: string): string {
    const classes: Record<string, string> = {
      'Pending': 'status-pending',
      'Confirmed': 'status-confirmed',
      'Processing': 'status-confirmed',
      'Shipped': 'status-shipped',
      'Delivered': 'status-delivered',
      'Cancelled': 'status-cancelled',
      'Refunded': 'status-cancelled'
    };
    return classes[status] || 'status-pending';
  }

  getPaymentStatusClass(status: string): string {
    const classes: Record<string, string> = {
      'Paid': 'status-delivered',
      'Pending': 'status-pending',
      'Failed': 'status-cancelled',
      'Refunded': 'status-shipped',
      'Partially Refunded': 'status-shipped'
    };
    return classes[status] || 'status-pending';
  }
}
