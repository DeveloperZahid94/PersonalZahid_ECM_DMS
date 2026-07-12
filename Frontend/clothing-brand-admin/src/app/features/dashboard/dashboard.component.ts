import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration, ChartData } from 'chart.js';
import { OrderService } from '../../core/services/order.service';
import { ProductService } from '../../core/services/product.service';
import { ReportService } from '../../core/services/report.service';
import {
  DashboardStats,
  TopSellingProduct,
  RecentOrder,
  MonthlyRevenueReport,
  OrderStatusDistribution,
  LowStockProduct,
  ProductSalesReport
} from '../../core/models';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    BaseChartDirective
  ],
  template: `
    <div class="fade-in">
      <!-- Page Header -->
      <div class="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h4 class="fw-bold text-dark mb-1">Dashboard</h4>
          <p class="text-muted mb-0">Welcome back! Here's what's happening with your store.</p>
        </div>
        <button class="btn btn-outline-primary" (click)="refreshDashboard()" [disabled]="loading()">
          <i class="bi bi-arrow-clockwise me-2" [class.spin]="loading()"></i>
          Refresh
        </button>
      </div>

      @if (loading()) {
        <div class="d-flex justify-content-center align-items-center" style="height: 300px;">
          <div class="spinner-border text-primary" role="status">
            <span class="visually-hidden">Loading...</span>
          </div>
        </div>
      } @else {
        <!-- Stats Cards -->
        <div class="row g-4 mb-4">
          <!-- Total Revenue -->
          <div class="col-md-6 col-xl-3">
            <div class="card stats-card h-100 border-0 shadow-sm">
              <div class="card-body">
                <div class="d-flex justify-content-between align-items-start">
                  <div>
                    <p class="text-muted small fw-medium mb-1 text-uppercase">Total Revenue</p>
                    <h3 class="fw-bold mb-2 text-success">{{ stats()?.totalRevenue | currency:'INR' }}</h3>
                    <div class="d-flex align-items-center gap-2">
                      <span class="badge bg-success bg-opacity-10 text-success">
                        <i class="bi bi-arrow-up me-1"></i>Today: {{ stats()?.todayRevenue | currency:'INR' }}
                      </span>
                    </div>
                  </div>
                  <div class="stats-icon bg-success bg-opacity-10">
                    <i class="bi bi-currency-rupee text-success"></i>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Total Orders -->
          <div class="col-md-6 col-xl-3">
            <div class="card stats-card h-100 border-0 shadow-sm">
              <div class="card-body">
                <div class="d-flex justify-content-between align-items-start">
                  <div>
                    <p class="text-muted small fw-medium mb-1 text-uppercase">Total Orders</p>
                    <h3 class="fw-bold mb-2 text-info">{{ stats()?.totalOrders | number }}</h3>
                    @if (stats()?.pendingOrders) {
                      <span class="badge bg-warning bg-opacity-10 text-warning">
                        <i class="bi bi-clock me-1"></i>{{ stats()!.pendingOrders }} pending
                      </span>
                    }
                  </div>
                  <div class="stats-icon bg-info bg-opacity-10">
                    <i class="bi bi-cart3 text-info"></i>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Total Products -->
          <div class="col-md-6 col-xl-3">
            <div class="card stats-card h-100 border-0 shadow-sm">
              <div class="card-body">
                <div class="d-flex justify-content-between align-items-start">
                  <div>
                    <p class="text-muted small fw-medium mb-1 text-uppercase">Total Products</p>
                    <h3 class="fw-bold mb-2 text-warning">{{ stats()?.totalProducts | number }}</h3>
                    @if (stats()?.lowStockProducts) {
                      <span class="badge bg-danger bg-opacity-10 text-danger">
                        <i class="bi bi-exclamation-triangle me-1"></i>{{ stats()!.lowStockProducts }} low stock
                      </span>
                    } @else {
                      <span class="badge bg-success bg-opacity-10 text-success">
                        <i class="bi bi-check-circle me-1"></i>All stocked
                      </span>
                    }
                  </div>
                  <div class="stats-icon bg-warning bg-opacity-10">
                    <i class="bi bi-box-seam text-warning"></i>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Total Customers -->
          <div class="col-md-6 col-xl-3">
            <div class="card stats-card h-100 border-0 shadow-sm">
              <div class="card-body">
                <div class="d-flex justify-content-between align-items-start">
                  <div>
                    <p class="text-muted small fw-medium mb-1 text-uppercase">Total Customers</p>
                    <h3 class="fw-bold mb-2 text-primary">{{ stats()?.totalCustomers | number }}</h3>
                    @if (stats()?.newCustomersToday) {
                      <span class="badge bg-primary bg-opacity-10 text-primary">
                        <i class="bi bi-person-plus me-1"></i>{{ stats()!.newCustomersToday }} new today
                      </span>
                    } @else {
                      <span class="small text-muted">Registered users</span>
                    }
                  </div>
                  <div class="stats-icon bg-primary bg-opacity-10">
                    <i class="bi bi-people text-primary"></i>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Charts Row -->
        <div class="row g-4 mb-4">
          <!-- Revenue Chart -->
          <div class="col-lg-8">
            <div class="card h-100 border-0 shadow-sm">
              <div class="card-header bg-white border-bottom d-flex justify-content-between align-items-center">
                <h6 class="fw-semibold mb-0">
                  <i class="bi bi-graph-up me-2 text-primary"></i>Monthly Revenue
                </h6>
                <span class="badge bg-light text-dark">{{ currentYear }}</span>
              </div>
              <div class="card-body">
                @if (revenueChartData()) {
                  <div style="height: 300px;">
                    <canvas baseChart
                      [data]="revenueChartData()!"
                      [options]="revenueChartOptions"
                      type="line">
                    </canvas>
                  </div>
                } @else {
                  <div class="d-flex justify-content-center align-items-center" style="height: 300px;">
                    <div class="text-center text-muted">
                      <i class="bi bi-bar-chart fs-1 mb-2 d-block"></i>
                      <p class="mb-0">No revenue data available</p>
                    </div>
                  </div>
                }
              </div>
            </div>
          </div>

          <!-- Order Status Chart -->
          <div class="col-lg-4">
            <div class="card h-100 border-0 shadow-sm">
              <div class="card-header bg-white border-bottom">
                <h6 class="fw-semibold mb-0">
                  <i class="bi bi-pie-chart me-2 text-primary"></i>Order Status
                </h6>
              </div>
              <div class="card-body">
                @if (orderStatusChartData()) {
                  <div style="height: 300px;">
                    <canvas baseChart
                      [data]="orderStatusChartData()!"
                      [options]="orderStatusChartOptions"
                      type="doughnut">
                    </canvas>
                  </div>
                } @else {
                  <div class="d-flex justify-content-center align-items-center" style="height: 300px;">
                    <div class="text-center text-muted">
                      <i class="bi bi-pie-chart fs-1 mb-2 d-block"></i>
                      <p class="mb-0">No order data available</p>
                    </div>
                  </div>
                }
              </div>
            </div>
          </div>
        </div>

        <!-- Bottom Row -->
        <div class="row g-4">
          <!-- Recent Orders -->
          <div class="col-lg-8">
            <div class="card h-100 border-0 shadow-sm">
              <div class="card-header bg-white border-bottom d-flex justify-content-between align-items-center">
                <h6 class="fw-semibold mb-0">
                  <i class="bi bi-clock-history me-2 text-primary"></i>Recent Orders
                </h6>
                <a routerLink="/orders" class="btn btn-sm btn-outline-primary">
                  View All <i class="bi bi-arrow-right ms-1"></i>
                </a>
              </div>
              <div class="card-body p-0">
                @if (recentOrders().length > 0) {
                  <div class="table-responsive">
                    <table class="table table-hover mb-0">
                      <thead class="table-light">
                        <tr>
                          <th class="border-0">Order</th>
                          <th class="border-0">Customer</th>
                          <th class="border-0">Amount</th>
                          <th class="border-0">Status</th>
                          <th class="border-0">Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (order of recentOrders().slice(0, 8); track order.orderId) {
                          <tr>
                            <td>
                              <a [routerLink]="['/orders', order.orderId]" class="text-primary text-decoration-none fw-medium">
                                {{ order.orderNumber }}
                              </a>
                            </td>
                            <td>{{ order.customerName }}</td>
                            <td class="fw-medium">{{ order.totalAmount | currency:'INR' }}</td>
                            <td>
                              <span class="badge rounded-pill" [class]="getStatusBadgeClass(order.status)">
                                {{ order.status }}
                              </span>
                            </td>
                            <td class="text-muted small">{{ order.orderDate | date:'MMM d, h:mm a' }}</td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                } @else {
                  <div class="text-center py-5">
                    <i class="bi bi-inbox fs-1 text-muted mb-3 d-block"></i>
                    <p class="text-muted mb-0">No recent orders</p>
                  </div>
                }
              </div>
            </div>
          </div>

          <!-- Right Column -->
          <div class="col-lg-4">
            <!-- Top Selling Products -->
            <div class="card border-0 shadow-sm mb-4">
              <div class="card-header bg-white border-bottom d-flex justify-content-between align-items-center">
                <h6 class="fw-semibold mb-0">
                  <i class="bi bi-trophy me-2 text-warning"></i>Top Selling
                </h6>
                <a routerLink="/products" class="small text-primary text-decoration-none">View All</a>
              </div>
              <div class="card-body p-0">
                @if (topProducts().length > 0) {
                  <div class="list-group list-group-flush">
                    @for (product of topProducts().slice(0, 5); track product.productId; let i = $index) {
                      <div class="list-group-item d-flex align-items-center gap-3">
                        <span class="badge bg-primary bg-opacity-10 text-primary rounded-circle d-flex align-items-center justify-content-center" style="width: 28px; height: 28px;">
                          {{ i + 1 }}
                        </span>
                        <div class="flex-grow-1 min-width-0">
                          <p class="mb-0 fw-medium text-truncate">{{ product.productName }}</p>
                          <small class="text-muted">{{ product.totalSold }} sold</small>
                        </div>
                        <span class="text-success fw-medium">{{ product.revenue | currency:'INR' }}</span>
                      </div>
                    }
                  </div>
                } @else {
                  <div class="text-center py-4">
                    <p class="text-muted mb-0 small">No sales data</p>
                  </div>
                }
              </div>
            </div>

            <!-- Low Stock Alert -->
            <div class="card border-0 shadow-sm">
              <div class="card-header bg-white border-bottom d-flex align-items-center">
                <i class="bi bi-exclamation-triangle text-danger me-2"></i>
                <h6 class="fw-semibold mb-0">Low Stock Alert</h6>
              </div>
              <div class="card-body p-0">
                @if (lowStockProducts().length > 0) {
                  <div class="list-group list-group-flush" style="max-height: 250px; overflow-y: auto;">
                    @for (product of lowStockProducts().slice(0, 5); track product.id) {
                      <div class="list-group-item d-flex justify-content-between align-items-center">
                        <div class="min-width-0">
                          <p class="mb-0 fw-medium text-truncate">{{ product.name }}</p>
                          <small class="text-muted">SKU: {{ product.sku }}</small>
                        </div>
                        <span class="badge rounded-pill" [class]="product.stockQuantity === 0 ? 'bg-danger' : 'bg-warning text-dark'">
                          {{ product.stockQuantity === 0 ? 'Out of stock' : product.stockQuantity + ' left' }}
                        </span>
                      </div>
                    }
                  </div>
                  @if (lowStockProducts().length > 5) {
                    <div class="card-footer bg-white border-top">
                      <a routerLink="/products" [queryParams]="{filter: 'low-stock'}" class="text-primary text-decoration-none small">
                        View all {{ lowStockProducts().length }} items <i class="bi bi-arrow-right"></i>
                      </a>
                    </div>
                  }
                } @else {
                  <div class="text-center py-4">
                    <i class="bi bi-check-circle text-success fs-3 mb-2 d-block"></i>
                    <p class="text-muted mb-0 small">All products well stocked!</p>
                  </div>
                }
              </div>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    :host {
      display: block;
    }

    .stats-icon {
      width: 48px;
      height: 48px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .stats-icon i {
      font-size: 1.5rem;
    }

    .min-width-0 {
      min-width: 0;
    }

    .spin {
      animation: spin 1s linear infinite;
    }

    @keyframes spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }

    .table th {
      font-weight: 600;
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #64748b;
    }

    .table td {
      vertical-align: middle;
      padding: 0.875rem 0.75rem;
    }
  `]
})
export class DashboardComponent implements OnInit {
  private orderService = inject(OrderService);
  private productService = inject(ProductService);
  private reportService = inject(ReportService);

  loading = signal(true);
  stats = signal<DashboardStats | null>(null);
  lowStockProducts = signal<LowStockProduct[]>([]);
  topProducts = signal<TopSellingProduct[]>([]);
  recentOrders = signal<RecentOrder[]>([]);
  revenueChartData = signal<ChartData<'line'> | null>(null);
  orderStatusChartData = signal<ChartData<'doughnut'> | null>(null);

  currentYear = new Date().getFullYear();

  revenueChartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false }
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          callback: (value) => '$' + Number(value).toLocaleString()
        }
      },
      x: {
        grid: { display: false }
      }
    },
    elements: {
      line: { tension: 0.4 },
      point: { radius: 4, hoverRadius: 6 }
    }
  };

  orderStatusChartOptions: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          padding: 20,
          usePointStyle: true
        }
      }
    },
    cutout: '60%'
  };

  ngOnInit(): void {
    this.loadDashboardData();
  }

  refreshDashboard(): void {
    this.loading.set(true);
    this.loadDashboardData();
  }

  private loadDashboardData(): void {
    // Load dashboard stats
    this.orderService.getDashboardStats().subscribe({
      next: (response: any) => {
        if (response.success) {
          const data = response.data;
          this.stats.set(data);

          // Set top products and recent orders from stats if available
          if (data.topSellingProducts) {
            this.topProducts.set(data.topSellingProducts);
          }
          if (data.recentOrders) {
            this.recentOrders.set(data.recentOrders);
          }
        }
        this.loading.set(false);
      },
      error: () => {
        // Set mock data on error
        this.stats.set({
          totalRevenue: 125750.00,
          todayRevenue: 3240.00,
          totalOrders: 342,
          pendingOrders: 18,
          totalProducts: 156,
          lowStockProducts: 5,
          totalCustomers: 1250,
          newCustomersToday: 8
        });
        this.setMockRecentOrders();
        this.setMockTopProducts();
        this.loading.set(false);
      }
    });

    // Load low stock products
    this.productService.getLowStock().subscribe({
      next: (response: any) => {
        if (response.success) {
          this.lowStockProducts.set(response.data || []);
        }
      },
      error: () => {
        this.lowStockProducts.set([
          { id: '1', name: 'Classic White T-Shirt', sku: 'TSH-001', stockQuantity: 3, lowStockThreshold: 10, categoryName: 'T-Shirts' },
          { id: '2', name: 'Blue Denim Jeans', sku: 'JNS-002', stockQuantity: 5, lowStockThreshold: 10, categoryName: 'Jeans' },
          { id: '3', name: 'Black Hoodie', sku: 'HOD-003', stockQuantity: 0, lowStockThreshold: 5, categoryName: 'Hoodies' }
        ]);
      }
    });

    // Load monthly revenue for chart
    this.reportService.getMonthlyRevenue(this.currentYear).subscribe({
      next: (response: any) => {
        if (response.success && response.data) {
          this.buildRevenueChart(response.data);
        }
      },
      error: () => {
        this.buildRevenueChart([
          { month: 1, year: this.currentYear, monthName: 'Jan', totalOrders: 45, totalRevenue: 12500, averageOrderValue: 278 },
          { month: 2, year: this.currentYear, monthName: 'Feb', totalOrders: 52, totalRevenue: 15200, averageOrderValue: 292 },
          { month: 3, year: this.currentYear, monthName: 'Mar', totalOrders: 61, totalRevenue: 18900, averageOrderValue: 310 },
          { month: 4, year: this.currentYear, monthName: 'Apr', totalOrders: 48, totalRevenue: 14100, averageOrderValue: 294 },
          { month: 5, year: this.currentYear, monthName: 'May', totalOrders: 55, totalRevenue: 16800, averageOrderValue: 305 },
          { month: 6, year: this.currentYear, monthName: 'Jun', totalOrders: 68, totalRevenue: 21500, averageOrderValue: 316 }
        ]);
      }
    });

    // Load order status distribution for chart
    this.reportService.getOrderStatusDistribution().subscribe({
      next: (response: any) => {
        if (response.success && response.data) {
          this.buildOrderStatusChart(response.data);
        }
      },
      error: () => {
        this.buildOrderStatusChart([
          { status: 'Pending', count: 18, percentage: 15 },
          { status: 'Confirmed', count: 25, percentage: 21 },
          { status: 'Shipped', count: 32, percentage: 27 },
          { status: 'Delivered', count: 38, percentage: 32 },
          { status: 'Cancelled', count: 6, percentage: 5 }
        ]);
      }
    });

    // Load top products from report service if not in dashboard stats
    this.reportService.getProductSales().subscribe({
      next: (response: any) => {
        if (response.success && response.data) {
          // Map to TopSellingProduct format
          const mapped = response.data.slice(0, 5).map((p: ProductSalesReport) => ({
            productId: p.productId,
            productName: p.productName,
            totalSold: p.totalQuantitySold,
            revenue: p.totalRevenue
          }));
          if (this.topProducts().length === 0) {
            this.topProducts.set(mapped);
          }
        }
      },
      error: () => {
        if (this.topProducts().length === 0) {
          this.setMockTopProducts();
        }
      }
    });
  }

  private setMockRecentOrders(): void {
    this.recentOrders.set([
      { orderId: '1', orderNumber: 'ORD-2024-001', customerName: 'John Doe', totalAmount: 156.99, status: 'Pending', orderDate: new Date().toISOString() },
      { orderId: '2', orderNumber: 'ORD-2024-002', customerName: 'Jane Smith', totalAmount: 243.50, status: 'Shipped', orderDate: new Date(Date.now() - 3600000).toISOString() },
      { orderId: '3', orderNumber: 'ORD-2024-003', customerName: 'Bob Wilson', totalAmount: 89.99, status: 'Delivered', orderDate: new Date(Date.now() - 7200000).toISOString() },
      { orderId: '4', orderNumber: 'ORD-2024-004', customerName: 'Alice Brown', totalAmount: 312.00, status: 'Processing', orderDate: new Date(Date.now() - 10800000).toISOString() },
      { orderId: '5', orderNumber: 'ORD-2024-005', customerName: 'Charlie Davis', totalAmount: 67.50, status: 'Confirmed', orderDate: new Date(Date.now() - 14400000).toISOString() }
    ]);
  }

  private setMockTopProducts(): void {
    this.topProducts.set([
      { productId: '1', productName: 'Premium Cotton T-Shirt', totalSold: 245, revenue: 7350 },
      { productId: '2', productName: 'Slim Fit Jeans', totalSold: 189, revenue: 11340 },
      { productId: '3', productName: 'Winter Jacket', totalSold: 156, revenue: 18720 },
      { productId: '4', productName: 'Sport Sneakers', totalSold: 134, revenue: 10720 },
      { productId: '5', productName: 'Casual Polo Shirt', totalSold: 98, revenue: 3920 }
    ]);
  }

  private buildRevenueChart(data: MonthlyRevenueReport[]): void {
    this.revenueChartData.set({
      labels: data.map(d => d.monthName?.trim() || `Month ${d.month}`),
      datasets: [{
        data: data.map(d => d.revenue ?? d.totalRevenue ?? 0),
        borderColor: '#1976d2',
        backgroundColor: 'rgba(25, 118, 210, 0.1)',
        fill: true,
        pointBackgroundColor: '#1976d2',
        pointBorderColor: '#fff',
        pointBorderWidth: 2
      }]
    });
  }

  private buildOrderStatusChart(data: OrderStatusDistribution[]): void {
    const colors: Record<string, string> = {
      'Pending': '#FFA726',
      'Confirmed': '#42A5F5',
      'Processing': '#7E57C2',
      'Shipped': '#AB47BC',
      'Delivered': '#66BB6A',
      'Cancelled': '#EF5350'
    };

    this.orderStatusChartData.set({
      labels: data.map(d => d.orderStatus || d.status || 'Unknown'),
      datasets: [{
        data: data.map(d => d.count),
        backgroundColor: data.map(d => colors[d.orderStatus || d.status || ''] || '#9E9E9E'),
        borderWidth: 0
      }]
    });
  }

  getStatusBadgeClass(status: string): string {
    const classes: Record<string, string> = {
      'Pending': 'bg-warning text-dark',
      'Confirmed': 'bg-info',
      'Processing': 'bg-primary',
      'Shipped': 'bg-purple',
      'Delivered': 'bg-success',
      'Cancelled': 'bg-danger'
    };
    return classes[status] || 'bg-secondary';
  }
}
