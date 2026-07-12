import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { OrderService } from '../../../core/services/order.service';
import { OrderDto, OrderStatus } from '../../../core/models';

@Component({
  selector: 'app-order-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink
  ],
  template: `
    <div class="container-fluid">
      <!-- Page Header -->
      <div class="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center mb-4">
        <div>
          <h1 class="h3 fw-bold text-dark mb-1">Orders</h1>
          <p class="text-muted mb-0">Manage customer orders</p>
        </div>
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
            <div class="col-md-6">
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
                      <td colspan="8" class="text-center py-5">
                        <i class="bi bi-cart-x fs-1 text-muted d-block mb-2"></i>
                        <p class="text-muted mb-0">No orders found</p>
                      </td>
                    </tr>
                  } @else {
                    @for (order of paginatedOrders(); track order.id) {
                      <tr>
                        <td>
                          <a [routerLink]="['/orders', order.id]" class="text-primary fw-medium text-decoration-none">
                            {{ order.orderNumber }}
                          </a>
                        </td>
                        <td>
                          <p class="fw-medium mb-0 d-flex align-items-center gap-2">
                            {{ order.customerName || 'Guest' }}
                            @if (order.isGuest) {
                              <span class="badge bg-warning-subtle text-warning border border-warning-subtle"><i class="bi bi-person-dash me-1"></i>Guest</span>
                            } @else {
                              <span class="badge bg-success-subtle text-success border border-success-subtle"><i class="bi bi-person-check me-1"></i>Member</span>
                            }
                          </p>
                          <small class="text-muted">{{ order.customerEmail }}</small>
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
                             class="btn btn-sm btn-outline-primary"
                             title="View Details">
                            <i class="bi bi-eye"></i>
                          </a>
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
                  @for (page of totalPagesArray; track page) {
                    <li class="page-item" [class.active]="currentPage === page">
                      <a class="page-link" href="javascript:void(0)" (click)="goToPage(page)">{{ page }}</a>
                    </li>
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
      color: #64748b;
    }

    .card.border-2 {
      border-color: #dee2e6 !important;
      transition: all 0.2s;
    }

    .card.border-2:hover {
      border-color: #1976d2 !important;
    }
  `]
})
export class OrderListComponent implements OnInit {
  private orderService = inject(OrderService);

  loading = signal(true);
  orders = signal<OrderDto[]>([]);
  filteredOrders = signal<OrderDto[]>([]);
  searchTerm = '';
  selectedStatus = '';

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

  get totalPagesArray(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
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
          this.filteredOrders.set(ordersData);
          this.updateStats(ordersData);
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
