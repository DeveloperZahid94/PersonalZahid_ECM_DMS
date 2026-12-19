import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration, ChartData } from 'chart.js';
import { AdminSkinService } from '../../core/services/admin-skin.service';
import { ReportService } from '../../core/services/report.service';
import { ProductService } from '../../core/services/product.service';
import { OrdersReportComponent } from './orders-report/orders-report.component';
import { RefundsReportComponent } from './refunds-report/refunds-report.component';
import { ExpenseReportComponent } from '../expenses/expense-report.component';
import { ProfitPageComponent } from '../profit/profit-page.component';
import { ActivatedRoute } from '@angular/router';
import {
  MonthlyRevenueReport,
  ProductSalesReport,
  CategorySalesReport,
  CustomerReport,
  OrderStatusDistribution,
  StockLevelReport,
  PaymentMethodReport,
  ProductSizeDto
} from '../../core/models';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatPaginatorModule,
    BaseChartDirective,
    OrdersReportComponent,
    RefundsReportComponent,
    ExpenseReportComponent,
    ProfitPageComponent
  ],
  template: `
    <div class="container-fluid">
      <!-- Page Header -->
      <div class="mb-4">
        <h1 class="h3 fw-bold text-dark mb-1">Reports & Analytics</h1>
        <p class="text-muted mb-0">Comprehensive insights into your store performance</p>
      </div>

      <!-- Tabs -->
      <div class="card border-0 shadow-sm">
        <div class="card-header bg-white border-bottom p-0">
          <ul class="nav nav-tabs border-0">
            <li class="nav-item">
              <a class="nav-link" [class.active]="activeTab === 'revenue'" href="javascript:void(0)" (click)="activeTab = 'revenue'">
                <i class="bi bi-currency-rupee me-2"></i>Revenue
              </a>
            </li>
            <li class="nav-item">
              <a class="nav-link" [class.active]="activeTab === 'profit'" href="javascript:void(0)" (click)="activeTab = 'profit'">
                <i class="bi bi-graph-up-arrow me-2"></i>Profit
              </a>
            </li>
            <li class="nav-item">
              <a class="nav-link" [class.active]="activeTab === 'products'" href="javascript:void(0)" (click)="activeTab = 'products'">
                <i class="bi bi-box-seam me-2"></i>Product Sales
              </a>
            </li>
            <li class="nav-item">
              <a class="nav-link" [class.active]="activeTab === 'categories'" href="javascript:void(0)" (click)="activeTab = 'categories'">
                <i class="bi bi-grid me-2"></i>Category Sales
              </a>
            </li>
            <li class="nav-item">
              <a class="nav-link" [class.active]="activeTab === 'orders'" href="javascript:void(0)" (click)="activeTab = 'orders'">
                <i class="bi bi-cart3 me-2"></i>Order Status
              </a>
            </li>
            <li class="nav-item">
              <a class="nav-link" [class.active]="activeTab === 'inventory'" href="javascript:void(0)" (click)="activeTab = 'inventory'">
                <i class="bi bi-boxes me-2"></i>Inventory
              </a>
            </li>
            <li class="nav-item">
              <a class="nav-link" [class.active]="activeTab === 'ordersReport'" href="javascript:void(0)" (click)="activeTab = 'ordersReport'">
                <i class="bi bi-receipt me-2"></i>Orders Report
              </a>
            </li>
            <li class="nav-item">
              <a class="nav-link" [class.active]="activeTab === 'refunds'" href="javascript:void(0)" (click)="activeTab = 'refunds'">
                <i class="bi bi-cash-stack me-2"></i>Refund Report
              </a>
            </li>
            <li class="nav-item">
              <a class="nav-link" [class.active]="activeTab === 'expenses'" href="javascript:void(0)" (click)="activeTab = 'expenses'">
                <i class="bi bi-wallet2 me-2"></i>Expenses
              </a>
            </li>
          </ul>
        </div>

        <div class="card-body p-4">
          <!-- Revenue Tab -->
          @if (activeTab === 'revenue') {
            <div class="d-flex justify-content-between align-items-center mb-4">
              <h5 class="fw-semibold mb-0">Monthly Revenue</h5>
              <select class="form-select" style="width: 120px;" [(ngModel)]="selectedYear" (change)="loadMonthlyRevenue()">
                @for (year of years; track year) {
                  <option [value]="year">{{ year }}</option>
                }
              </select>
            </div>

            @if (revenueLoading()) {
              <div class="d-flex justify-content-center py-5">
                <div class="spinner-border text-primary" role="status">
                  <span class="visually-hidden">Loading...</span>
                </div>
              </div>
            } @else {
              <!-- Revenue Chart -->
              <div class="card border mb-4">
                <div class="card-body">
                  @if (revenueChartData()) {
                    <div style="height: 400px;">
                      <canvas baseChart
                        [data]="revenueChartData()!"
                        [options]="revenueChartOptions"
                        type="bar">
                      </canvas>
                    </div>
                  }
                </div>
              </div>

              <!-- Revenue Table -->
              <div class="table-responsive">
                <table class="table table-hover align-middle mb-0">
                  <thead class="bg-light">
                    <tr>
                      <th class="border-0 sortable" (click)="sortRevenueBy('month')">
                        Month
                        @if (revenueSortColumn === 'month') {
                          <i class="bi ms-1" [class]="revenueSortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                        }
                      </th>
                      <th class="border-0 sortable" (click)="sortRevenueBy('totalOrders')">
                        Orders
                        @if (revenueSortColumn === 'totalOrders') {
                          <i class="bi ms-1" [class]="revenueSortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                        }
                      </th>
                      <th class="border-0 sortable" (click)="sortRevenueBy('totalRevenue')">
                        Revenue
                        @if (revenueSortColumn === 'totalRevenue') {
                          <i class="bi ms-1" [class]="revenueSortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                        }
                      </th>
                      <th class="border-0 sortable" (click)="sortRevenueBy('averageOrderValue')">
                        Avg. Order
                        @if (revenueSortColumn === 'averageOrderValue') {
                          <i class="bi ms-1" [class]="revenueSortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                        }
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (row of paginatedRevenue(); track row.month) {
                      <tr>
                        <td>{{ row.monthName }} {{ row.year }}</td>
                        <td>{{ row.orderCount ?? row.totalOrders }}</td>
                        <td class="fw-medium text-success">{{ (row.revenue ?? row.totalRevenue) | currency:'INR' }}</td>
                        <td>{{ row.averageOrderValue | currency:'INR' }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <!-- Pagination -->
              @if (sortedRevenue().length > 0) {
                <div class="mt-4 pt-3 border-top">
                  <mat-paginator
                    [length]="sortedRevenue().length"
                    [pageSize]="revenuePageSize"
                    [pageSizeOptions]="[5, 10, 25]"
                    [pageIndex]="revenueCurrentPage - 1"
                    (page)="onRevenuePageChange($event)"
                    showFirstLastButtons
                    class="border-0">
                  </mat-paginator>
                </div>
              }
            }
          }

          <!-- Product Sales Tab -->
          @if (activeTab === 'products') {
            <h5 class="fw-semibold mb-4">Top Selling Products</h5>

            @if (productSalesLoading()) {
              <div class="d-flex justify-content-center py-5">
                <div class="spinner-border text-primary" role="status">
                  <span class="visually-hidden">Loading...</span>
                </div>
              </div>
            } @else {
              <div class="table-responsive">
                <table class="table table-hover align-middle mb-0">
                  <thead class="bg-light">
                    <tr>
                      <th class="border-0">#</th>
                      <th class="border-0 sortable" (click)="sortProductSalesBy('productName')">
                        Product
                        @if (productSortColumn === 'productName') {
                          <i class="bi ms-1" [class]="productSortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                        }
                      </th>
                      <th class="border-0 sortable" (click)="sortProductSalesBy('categoryName')">
                        Category
                        @if (productSortColumn === 'categoryName') {
                          <i class="bi ms-1" [class]="productSortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                        }
                      </th>
                      <th class="border-0 sortable" (click)="sortProductSalesBy('totalQuantitySold')">
                        Units Sold
                        @if (productSortColumn === 'totalQuantitySold') {
                          <i class="bi ms-1" [class]="productSortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                        }
                      </th>
                      <th class="border-0 sortable" (click)="sortProductSalesBy('totalRevenue')">
                        Revenue
                        @if (productSortColumn === 'totalRevenue') {
                          <i class="bi ms-1" [class]="productSortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                        }
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (row of paginatedProductSales(); track row.productId; let i = $index) {
                      <tr>
                        <td class="fw-medium">{{ (productCurrentPage - 1) * productPageSize + i + 1 }}</td>
                        <td>
                          <p class="fw-medium mb-0">{{ row.productName }}</p>
                          <small class="text-muted">{{ row.sku }}</small>
                        </td>
                        <td>{{ row.categoryName }}</td>
                        <td>{{ row.totalQuantitySold }}</td>
                        <td class="fw-medium text-success">{{ row.totalRevenue | currency:'INR' }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <!-- Pagination -->
              @if (sortedProductSales().length > 0) {
                <div class="mt-4 pt-3 border-top">
                  <mat-paginator
                    [length]="sortedProductSales().length"
                    [pageSize]="productPageSize"
                    [pageSizeOptions]="[5, 10, 25, 50]"
                    [pageIndex]="productCurrentPage - 1"
                    (page)="onProductPageChange($event)"
                    showFirstLastButtons
                    class="border-0">
                  </mat-paginator>
                </div>
              }
            }
          }

          <!-- Category Sales Tab -->
          @if (activeTab === 'categories') {
            <h5 class="fw-semibold mb-4">Sales by Category</h5>

            @if (categorySalesLoading()) {
              <div class="d-flex justify-content-center py-5">
                <div class="spinner-border text-primary" role="status">
                  <span class="visually-hidden">Loading...</span>
                </div>
              </div>
            } @else {
              <div class="row g-4">
                <div class="col-lg-6">
                  <div class="card border">
                    <div class="card-body">
                      @if (categoryChartData()) {
                        <div style="height: 300px;">
                          <canvas baseChart
                            [data]="categoryChartData()!"
                            [options]="categoryChartOptions"
                            type="pie">
                          </canvas>
                        </div>
                      }
                    </div>
                  </div>
                </div>
                <div class="col-lg-6">
                  <div class="table-responsive">
                    <table class="table table-hover align-middle mb-0">
                      <thead class="bg-light">
                        <tr>
                          <th class="border-0 sortable" (click)="sortCategorySalesBy('categoryName')">
                            Category
                            @if (categorySortColumn === 'categoryName') {
                              <i class="bi ms-1" [class]="categorySortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                            }
                          </th>
                          <th class="border-0 sortable" (click)="sortCategorySalesBy('totalProducts')">
                            Products
                            @if (categorySortColumn === 'totalProducts') {
                              <i class="bi ms-1" [class]="categorySortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                            }
                          </th>
                          <th class="border-0 sortable" (click)="sortCategorySalesBy('totalQuantitySold')">
                            Sold
                            @if (categorySortColumn === 'totalQuantitySold') {
                              <i class="bi ms-1" [class]="categorySortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                            }
                          </th>
                          <th class="border-0 sortable" (click)="sortCategorySalesBy('totalRevenue')">
                            Revenue
                            @if (categorySortColumn === 'totalRevenue') {
                              <i class="bi ms-1" [class]="categorySortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                            }
                          </th>
                          <th class="border-0 sortable" (click)="sortCategorySalesBy('percentageOfTotal')">
                            Share
                            @if (categorySortColumn === 'percentageOfTotal') {
                              <i class="bi ms-1" [class]="categorySortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                            }
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (row of paginatedCategorySales(); track row.categoryId) {
                          <tr>
                            <td class="fw-medium">{{ row.categoryName }}</td>
                            <td>{{ row.totalProducts }}</td>
                            <td>{{ row.totalQuantitySold }}</td>
                            <td class="fw-medium text-success">{{ row.totalRevenue | currency:'INR' }}</td>
                            <td>{{ row.percentageOfTotal | number:'1.1-1' }}%</td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>

                  <!-- Pagination -->
                  @if (sortedCategorySales().length > 0) {
                    <div class="mt-4 pt-3 border-top">
                      <mat-paginator
                        [length]="sortedCategorySales().length"
                        [pageSize]="categoryPageSize"
                        [pageSizeOptions]="[5, 10, 25]"
                        [pageIndex]="categoryCurrentPage - 1"
                        (page)="onCategoryPageChange($event)"
                        showFirstLastButtons
                        class="border-0">
                      </mat-paginator>
                    </div>
                  }
                </div>
              </div>
            }
          }

          <!-- Order Status Tab -->
          @if (activeTab === 'orders') {
            <h5 class="fw-semibold mb-4">Order Status Distribution</h5>

            @if (orderStatusLoading()) {
              <div class="d-flex justify-content-center py-5">
                <div class="spinner-border text-primary" role="status">
                  <span class="visually-hidden">Loading...</span>
                </div>
              </div>
            } @else {
              <div class="row g-4">
                <div class="col-lg-6">
                  <div class="card border">
                    <div class="card-body">
                      @if (orderStatusChartData()) {
                        <div style="height: 300px;">
                          <canvas baseChart
                            [data]="orderStatusChartData()!"
                            [options]="orderStatusChartOptions"
                            type="doughnut">
                          </canvas>
                        </div>
                      }
                    </div>
                  </div>
                </div>
                <div class="col-lg-6">
                  <div class="card border">
                    <div class="card-body">
                      <div class="d-flex flex-column gap-3">
                        @for (status of orderStatusDistribution(); track (status.orderStatus || status.status)) {
                          <div class="d-flex align-items-center justify-content-between">
                            <div class="d-flex align-items-center gap-3">
                              <div class="rounded" style="width: 16px; height: 16px;" [style.background-color]="getStatusColor(status.orderStatus || status.status || '')"></div>
                              <span class="fw-medium">{{ status.orderStatus || status.status }}</span>
                            </div>
                            <div class="text-end">
                              <span class="fw-bold">{{ status.count }}</span>
                              <span class="text-muted ms-2">({{ status.percentage | number:'1.1-1' }}%)</span>
                            </div>
                          </div>
                        }
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            }
          }

          <!-- Inventory Tab -->
          @if (activeTab === 'inventory') {
            <h5 class="fw-semibold mb-4">Stock Level Report</h5>

            @if (stockLoading()) {
              <div class="d-flex justify-content-center py-5">
                <div class="spinner-border text-primary" role="status">
                  <span class="visually-hidden">Loading...</span>
                </div>
              </div>
            } @else {
              <!-- Summary Cards -->
              <div class="row g-3 mb-4">
                <div class="col-md-4">
                  <div class="card border-0 bg-success bg-opacity-10 text-center">
                    <div class="card-body py-4">
                      <p class="h2 fw-bold text-success mb-1">{{ inStockCount() }}</p>
                      <p class="text-muted mb-0">In Stock</p>
                    </div>
                  </div>
                </div>
                <div class="col-md-4">
                  <div class="card border-0 bg-warning bg-opacity-10 text-center">
                    <div class="card-body py-4">
                      <p class="h2 fw-bold text-warning mb-1">{{ lowStockCount() }}</p>
                      <p class="text-muted mb-0">Low Stock</p>
                    </div>
                  </div>
                </div>
                <div class="col-md-4">
                  <div class="card border-0 bg-danger bg-opacity-10 text-center">
                    <div class="card-body py-4">
                      <p class="h2 fw-bold text-danger mb-1">{{ outOfStockCount() }}</p>
                      <p class="text-muted mb-0">Out of Stock</p>
                    </div>
                  </div>
                </div>
              </div>

              <div class="table-responsive">
                <table class="table table-hover align-middle mb-0">
                  <thead class="bg-light">
                    <tr>
                      <th class="border-0 sortable" (click)="sortStockBy('productName')">
                        Product
                        @if (stockSortColumn === 'productName') {
                          <i class="bi ms-1" [class]="stockSortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                        }
                      </th>
                      <th class="border-0 sortable" (click)="sortStockBy('categoryName')">
                        Category
                        @if (stockSortColumn === 'categoryName') {
                          <i class="bi ms-1" [class]="stockSortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                        }
                      </th>
                      <th class="border-0 sortable" (click)="sortStockBy('stockQuantity')">
                        Stock
                        @if (stockSortColumn === 'stockQuantity') {
                          <i class="bi ms-1" [class]="stockSortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                        }
                      </th>
                      <th class="border-0 sortable" (click)="sortStockBy('lowStockThreshold')">
                        Threshold
                        @if (stockSortColumn === 'lowStockThreshold') {
                          <i class="bi ms-1" [class]="stockSortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                        }
                      </th>
                      <th class="border-0 sortable" (click)="sortStockBy('stockStatus')">
                        Status
                        @if (stockSortColumn === 'stockStatus') {
                          <i class="bi ms-1" [class]="stockSortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                        }
                      </th>
                      <th class="border-0 sortable" (click)="sortStockBy('stockValue')">
                        Stock Value
                        @if (stockSortColumn === 'stockValue') {
                          <i class="bi ms-1" [class]="stockSortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                        }
                      </th>
                      <th class="border-0 text-center">By Size</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (row of paginatedStock(); track row.productId) {
                      <tr>
                        <td>
                          <p class="fw-medium mb-0">{{ row.productName }}</p>
                          <small class="text-muted">{{ row.sku }}</small>
                        </td>
                        <td>{{ row.categoryName }}</td>
                        <td>{{ row.stockQuantity }}</td>
                        <td>{{ row.lowStockThreshold }}</td>
                        <td>
                          <span class="badge" [class]="getStockStatusClass(row.stockStatus)">
                            {{ row.stockStatus }}
                          </span>
                        </td>
                        <td class="fw-medium">{{ row.stockValue | currency:'INR' }}</td>
                        <td class="text-center">
                          <button class="btn btn-sm btn-outline-primary" (click)="openSizeView(row)">
                            <i class="bi bi-eye me-1"></i>View
                          </button>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <!-- Pagination -->
              @if (sortedStock().length > 0) {
                <div class="mt-4 pt-3 border-top">
                  <mat-paginator
                    [length]="sortedStock().length"
                    [pageSize]="stockPageSize"
                    [pageSizeOptions]="[5, 10, 25, 50]"
                    [pageIndex]="stockCurrentPage - 1"
                    (page)="onStockPageChange($event)"
                    showFirstLastButtons
                    class="border-0">
                  </mat-paginator>
                </div>
              }
            }
          }

          <!-- Orders Report Tab -->
          @if (activeTab === 'ordersReport') {
            <app-orders-report></app-orders-report>
          }

          @if (activeTab === 'refunds') {
            <app-refunds-report></app-refunds-report>
          }

          @if (activeTab === 'expenses') {
            <app-expense-report></app-expense-report>
          }

          @if (activeTab === 'profit') {
            <app-profit-page></app-profit-page>
          }
        </div>
      </div>

      <!-- Inventory-by-size modal -->
      @if (sizeViewOpen()) {
        <div class="size-view-backdrop" (click)="closeSizeView()">
          <div class="size-view-modal" (click)="$event.stopPropagation()">
            <div class="size-view-header">
              <div>
                <h5 class="mb-0 fw-semibold">Stock by Size</h5>
                <small class="text-muted">{{ sizeViewProduct()?.productName }} · {{ sizeViewProduct()?.sku }}</small>
              </div>
              <button class="btn-close" (click)="closeSizeView()"></button>
            </div>

            <div class="size-view-body">
              @if (sizeViewLoading()) {
                <div class="d-flex justify-content-center py-4">
                  <div class="spinner-border text-primary" role="status"><span class="visually-hidden">Loading...</span></div>
                </div>
              } @else if (sizeViewSizes().length === 0) {
                <div class="text-center text-muted py-4">
                  <i class="bi bi-rulers fs-3 d-block mb-2"></i>
                  This product has no sizes configured. Total stock: <strong>{{ sizeViewProduct()?.stockQuantity }}</strong>
                </div>
              } @else {
                <table class="table table-sm align-middle mb-0">
                  <thead class="bg-light">
                    <tr>
                      <th class="border-0">Size</th>
                      <th class="border-0 text-center">In Stock</th>
                      <th class="border-0 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (s of sizeViewSizes(); track s.id) {
                      <tr>
                        <td class="fw-medium">{{ s.name }}</td>
                        <td class="text-center">{{ s.stock }}</td>
                        <td class="text-center">
                          @if (s.stock === 0) {
                            <span class="badge bg-danger">Out of Stock</span>
                          } @else if (s.stock <= sizeViewLowThreshold()) {
                            <span class="badge bg-warning text-dark">Low</span>
                          } @else {
                            <span class="badge bg-success">In Stock</span>
                          }
                        </td>
                      </tr>
                    }
                  </tbody>
                  <tfoot>
                    <tr class="border-top">
                      <td class="fw-semibold">Total</td>
                      <td class="text-center fw-semibold">{{ sizeViewTotal() }}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              }
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .nav-tabs {
      border-bottom: none;
    }

    .nav-tabs .nav-link {
      border: none;
      color: var(--adm-muted);
      padding: 1rem 1.25rem;
      font-weight: 500;
    }

    .nav-tabs .nav-link:hover {
      border: none;
      color: var(--adm-accent);
    }

    .nav-tabs .nav-link.active {
      color: var(--adm-accent);
      border-bottom: 2px solid var(--adm-accent);
      background: transparent;
    }

    .table th {
      font-weight: 600;
      font-size: 0.875rem;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: var(--adm-muted);
    }

    .table th.sortable {
      cursor: pointer;
      user-select: none;
      transition: all 0.2s ease;
    }

    .table th.sortable:hover {
      background-color: var(--adm-line);
      color: var(--adm-ink-2);
    }

    .table th.sortable i {
      font-size: 0.75rem;
      color: var(--adm-accent);
    }

    ::ng-deep .mat-mdc-paginator {
      background: transparent !important;
    }

    ::ng-deep .mat-mdc-paginator-container {
      padding: 0 !important;
      min-height: 56px !important;
    }

    /* Inventory-by-size modal */
    .size-view-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1080;
      padding: 1rem;
    }

    .size-view-modal {
      background: #fff;
      border-radius: 12px;
      width: 100%;
      max-width: 460px;
      max-height: 85vh;
      overflow-y: auto;
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.25);
    }

    .size-view-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      padding: 1.25rem;
      border-bottom: 1px solid var(--adm-line);
    }

    .size-view-body {
      padding: 1rem 1.25rem 1.25rem;
    }
  `]
})
export class ReportsComponent implements OnInit {
  private skin = inject(AdminSkinService);
  private reportService = inject(ReportService);
  private productService = inject(ProductService);

  // ?tab=profit (or any tab) opens that tab.
  activeTab = inject(ActivatedRoute).snapshot.queryParamMap.get('tab') || 'revenue';

  // Inventory by-size modal
  sizeViewOpen = signal(false);
  sizeViewLoading = signal(false);
  sizeViewProduct = signal<StockLevelReport | null>(null);
  sizeViewSizes = signal<ProductSizeDto[]>([]);
  sizeViewTotal = computed(() => this.sizeViewSizes().reduce((s, x) => s + (x.stock || 0), 0));
  sizeViewLowThreshold = computed(() => this.sizeViewProduct()?.lowStockThreshold ?? 5);

  // Loading states
  revenueLoading = signal(true);
  productSalesLoading = signal(true);
  categorySalesLoading = signal(true);
  orderStatusLoading = signal(true);
  stockLoading = signal(true);

  // Data
  monthlyRevenue = signal<MonthlyRevenueReport[]>([]);
  productSales = signal<ProductSalesReport[]>([]);
  categorySales = signal<CategorySalesReport[]>([]);
  orderStatusDistribution = signal<OrderStatusDistribution[]>([]);
  stockLevels = signal<StockLevelReport[]>([]);

  // Charts
  revenueChartData = signal<ChartData<'bar'> | null>(null);
  categoryChartData = signal<ChartData<'pie'> | null>(null);
  orderStatusChartData = signal<ChartData<'doughnut'> | null>(null);

  // Filters
  selectedYear = new Date().getFullYear();
  years = [2024, 2025, 2026];

  // Stock counts
  inStockCount = signal(0);
  lowStockCount = signal(0);
  outOfStockCount = signal(0);

  // Revenue sorting and pagination
  revenueSortColumn: 'month' | 'totalOrders' | 'totalRevenue' | 'averageOrderValue' = 'month';
  revenueSortDirection: 'asc' | 'desc' = 'asc';
  revenueCurrentPage = 1;
  revenuePageSize = 10;

  // Product Sales sorting and pagination
  productSortColumn: 'productName' | 'categoryName' | 'totalQuantitySold' | 'totalRevenue' = 'totalRevenue';
  productSortDirection: 'asc' | 'desc' = 'desc';
  productCurrentPage = 1;
  productPageSize = 10;

  // Category Sales sorting and pagination
  categorySortColumn: 'categoryName' | 'totalProducts' | 'totalQuantitySold' | 'totalRevenue' | 'percentageOfTotal' = 'totalRevenue';
  categorySortDirection: 'asc' | 'desc' = 'desc';
  categoryCurrentPage = 1;
  categoryPageSize = 10;

  // Stock sorting and pagination
  stockSortColumn: 'productName' | 'categoryName' | 'stockQuantity' | 'lowStockThreshold' | 'stockStatus' | 'stockValue' = 'stockQuantity';
  stockSortDirection: 'asc' | 'desc' = 'asc';
  stockCurrentPage = 1;
  stockPageSize = 10;

  // Sorted data signals
  sortedRevenue = computed(() => this.sortRevenueData(this.monthlyRevenue()));
  sortedProductSales = computed(() => this.sortProductSalesData(this.productSales()));
  sortedCategorySales = computed(() => this.sortCategorySalesData(this.categorySales()));
  sortedStock = computed(() => this.sortStockData(this.stockLevels()));

  revenueChartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      y: {
        beginAtZero: true,
        ticks: { callback: (value) => '₹' + Number(value).toLocaleString('en-IN') }
      }
    }
  };

  categoryChartOptions: ChartConfiguration<'pie'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'right' } }
  };

  orderStatusChartOptions: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'right' } }
  };

  ngOnInit(): void {
    this.loadMonthlyRevenue();
    this.loadProductSales();
    this.loadCategorySales();
    this.loadOrderStatus();
    this.loadStockLevels();
  }

  loadMonthlyRevenue(): void {
    this.revenueLoading.set(true);
    this.reportService.getMonthlyRevenue(this.selectedYear).subscribe({
      next: (response) => {
        if (response.success) {
          this.monthlyRevenue.set(response.data);
          this.buildRevenueChart(response.data);
        }
        this.revenueLoading.set(false);
      },
      error: () => {
        const mockData: MonthlyRevenueReport[] = [
          { month: 1, year: this.selectedYear, monthName: 'Jan', totalOrders: 45, totalRevenue: 12500, averageOrderValue: 278 },
          { month: 2, year: this.selectedYear, monthName: 'Feb', totalOrders: 52, totalRevenue: 15200, averageOrderValue: 292 },
          { month: 3, year: this.selectedYear, monthName: 'Mar', totalOrders: 61, totalRevenue: 18900, averageOrderValue: 310 },
          { month: 4, year: this.selectedYear, monthName: 'Apr', totalOrders: 48, totalRevenue: 14100, averageOrderValue: 294 },
          { month: 5, year: this.selectedYear, monthName: 'May', totalOrders: 55, totalRevenue: 16800, averageOrderValue: 305 },
          { month: 6, year: this.selectedYear, monthName: 'Jun', totalOrders: 68, totalRevenue: 21500, averageOrderValue: 316 },
          { month: 7, year: this.selectedYear, monthName: 'Jul', totalOrders: 72, totalRevenue: 23400, averageOrderValue: 325 },
          { month: 8, year: this.selectedYear, monthName: 'Aug', totalOrders: 65, totalRevenue: 19800, averageOrderValue: 305 },
          { month: 9, year: this.selectedYear, monthName: 'Sep', totalOrders: 58, totalRevenue: 17600, averageOrderValue: 303 },
          { month: 10, year: this.selectedYear, monthName: 'Oct', totalOrders: 63, totalRevenue: 19200, averageOrderValue: 305 },
          { month: 11, year: this.selectedYear, monthName: 'Nov', totalOrders: 85, totalRevenue: 28500, averageOrderValue: 335 },
          { month: 12, year: this.selectedYear, monthName: 'Dec', totalOrders: 95, totalRevenue: 35000, averageOrderValue: 368 }
        ];
        this.monthlyRevenue.set(mockData);
        this.buildRevenueChart(mockData);
        this.revenueLoading.set(false);
      }
    });
  }

  loadProductSales(): void {
    this.productSalesLoading.set(true);
    this.reportService.getProductSales().subscribe({
      next: (response) => {
        if (response.success) {
          this.productSales.set(response.data);
        }
        this.productSalesLoading.set(false);
      },
      error: () => {
        const mockData: ProductSalesReport[] = [
          { productId: '1', productName: 'Premium Cotton T-Shirt', sku: 'TSH-PRE-001', categoryName: 'T-Shirts', totalQuantitySold: 245, totalRevenue: 7350, averagePrice: 30 },
          { productId: '2', productName: 'Slim Fit Jeans', sku: 'JNS-SLM-001', categoryName: 'Jeans', totalQuantitySold: 189, totalRevenue: 11340, averagePrice: 60 },
          { productId: '3', productName: 'Winter Jacket', sku: 'JKT-WIN-001', categoryName: 'Jackets', totalQuantitySold: 156, totalRevenue: 18720, averagePrice: 120 },
          { productId: '4', productName: 'Sport Sneakers', sku: 'SNK-SPT-001', categoryName: 'Shoes', totalQuantitySold: 134, totalRevenue: 10720, averagePrice: 80 },
          { productId: '5', productName: 'Casual Polo Shirt', sku: 'POL-CAS-001', categoryName: 'Polo Shirts', totalQuantitySold: 98, totalRevenue: 3920, averagePrice: 40 }
        ];
        this.productSales.set(mockData);
        this.productSalesLoading.set(false);
      }
    });
  }

  loadCategorySales(): void {
    this.categorySalesLoading.set(true);
    this.reportService.getCategorySales().subscribe({
      next: (response) => {
        if (response.success) {
          this.categorySales.set(response.data);
          this.buildCategoryChart(response.data);
        }
        this.categorySalesLoading.set(false);
      },
      error: () => {
        const mockData: CategorySalesReport[] = [
          { categoryId: '1', categoryName: 'T-Shirts', totalProducts: 45, totalQuantitySold: 520, totalRevenue: 15600, percentageOfTotal: 28.5 },
          { categoryId: '2', categoryName: 'Jeans', totalProducts: 32, totalQuantitySold: 380, totalRevenue: 22800, percentageOfTotal: 41.6 },
          { categoryId: '3', categoryName: 'Jackets', totalProducts: 18, totalQuantitySold: 95, totalRevenue: 11400, percentageOfTotal: 20.8 },
          { categoryId: '4', categoryName: 'Accessories', totalProducts: 25, totalQuantitySold: 150, totalRevenue: 5000, percentageOfTotal: 9.1 }
        ];
        this.categorySales.set(mockData);
        this.buildCategoryChart(mockData);
        this.categorySalesLoading.set(false);
      }
    });
  }

  loadOrderStatus(): void {
    this.orderStatusLoading.set(true);
    this.reportService.getOrderStatusDistribution().subscribe({
      next: (response) => {
        if (response.success) {
          this.orderStatusDistribution.set(response.data);
          this.buildOrderStatusChart(response.data);
        }
        this.orderStatusLoading.set(false);
      },
      error: () => {
        const mockData: OrderStatusDistribution[] = [
          { status: 'Pending', count: 18, percentage: 15 },
          { status: 'Confirmed', count: 25, percentage: 21 },
          { status: 'Shipped', count: 32, percentage: 27 },
          { status: 'Delivered', count: 38, percentage: 32 },
          { status: 'Cancelled', count: 6, percentage: 5 }
        ];
        this.orderStatusDistribution.set(mockData);
        this.buildOrderStatusChart(mockData);
        this.orderStatusLoading.set(false);
      }
    });
  }

  loadStockLevels(): void {
    this.stockLoading.set(true);
    this.reportService.getStockLevels().subscribe({
      next: (response) => {
        if (response.success) {
          this.stockLevels.set(response.data);
          this.calculateStockCounts(response.data);
        }
        this.stockLoading.set(false);
      },
      error: () => {
        const mockData: StockLevelReport[] = [
          { productId: '1', productName: 'Classic White T-Shirt', sku: 'TSH-001', categoryName: 'T-Shirts', stockQuantity: 45, lowStockThreshold: 10, stockStatus: 'InStock' as any, stockValue: 1350 },
          { productId: '2', productName: 'Slim Fit Blue Jeans', sku: 'JNS-001', categoryName: 'Jeans', stockQuantity: 8, lowStockThreshold: 10, stockStatus: 'LowStock' as any, stockValue: 480 },
          { productId: '3', productName: 'Winter Bomber Jacket', sku: 'JKT-001', categoryName: 'Jackets', stockQuantity: 0, lowStockThreshold: 5, stockStatus: 'OutOfStock' as any, stockValue: 0 },
          { productId: '4', productName: 'Graphic Print Tee', sku: 'TSH-002', categoryName: 'T-Shirts', stockQuantity: 62, lowStockThreshold: 10, stockStatus: 'InStock' as any, stockValue: 2170 },
          { productId: '5', productName: 'Black Skinny Jeans', sku: 'JNS-002', categoryName: 'Jeans', stockQuantity: 23, lowStockThreshold: 10, stockStatus: 'InStock' as any, stockValue: 1495 }
        ];
        this.stockLevels.set(mockData);
        this.calculateStockCounts(mockData);
        this.stockLoading.set(false);
      }
    });
  }

  private buildRevenueChart(data: MonthlyRevenueReport[]): void {
    this.revenueChartData.set({
      labels: data.map(d => d.monthName?.trim() || `Month ${d.month}`),
      datasets: [{
        data: data.map(d => d.revenue ?? d.totalRevenue ?? 0),
        backgroundColor: this.skin.palette().accent,
        borderRadius: 4
      }]
    });
  }

  private buildCategoryChart(data: CategorySalesReport[]): void {
    const colors = [this.skin.palette().accent, '#d98e04', '#7d9b36', '#a5612f', '#d9a45b', '#6d2f3c'];
    this.categoryChartData.set({
      labels: data.map(d => d.categoryName),
      datasets: [{
        data: data.map(d => d.totalRevenue),
        backgroundColor: colors.slice(0, data.length)
      }]
    });
  }

  private buildOrderStatusChart(data: OrderStatusDistribution[]): void {
    const colors: Record<string, string> = {
      'Pending': '#d98e04',
      'Confirmed': '#d9a45b',
      'Shipped': '#7d9b36',
      'Delivered': '#2f7a3e',
      'Cancelled': '#c3262c'
    };

    this.orderStatusChartData.set({
      labels: data.map(d => d.orderStatus || d.status || 'Unknown'),
      datasets: [{
        data: data.map(d => d.count),
        backgroundColor: data.map(d => colors[d.orderStatus || d.status || ''] || '#9E9E9E')
      }]
    });
  }

  private calculateStockCounts(data: StockLevelReport[]): void {
    this.inStockCount.set(data.filter(d => d.stockStatus === 'InStock').length);
    this.lowStockCount.set(data.filter(d => d.stockStatus === 'LowStock').length);
    this.outOfStockCount.set(data.filter(d => d.stockStatus === 'OutOfStock').length);
  }

  getStatusColor(status: string): string {
    const colors: Record<string, string> = {
      'Pending': '#d98e04',
      'Confirmed': '#d9a45b',
      'Shipped': '#7d9b36',
      'Delivered': '#2f7a3e',
      'Cancelled': '#c3262c'
    };
    return colors[status] || '#9E9E9E';
  }

  getStockStatusClass(status: string): string {
    const classes: Record<string, string> = {
      'InStock': 'bg-success',
      'LowStock': 'bg-warning text-dark',
      'OutOfStock': 'bg-danger'
    };
    return classes[status] || 'bg-secondary';
  }

  openSizeView(row: StockLevelReport): void {
    this.sizeViewProduct.set(row);
    this.sizeViewSizes.set([]);
    this.sizeViewOpen.set(true);
    this.sizeViewLoading.set(true);
    this.productService.getById(row.productId).subscribe({
      next: (resp) => {
        this.sizeViewSizes.set(resp?.data?.sizes ?? []);
        this.sizeViewLoading.set(false);
      },
      error: () => {
        this.sizeViewSizes.set([]);
        this.sizeViewLoading.set(false);
      }
    });
  }

  closeSizeView(): void {
    this.sizeViewOpen.set(false);
  }

  // Paginated data methods
  paginatedRevenue(): MonthlyRevenueReport[] {
    const startIndex = (this.revenueCurrentPage - 1) * this.revenuePageSize;
    const endIndex = startIndex + this.revenuePageSize;
    return this.sortedRevenue().slice(startIndex, endIndex);
  }

  paginatedProductSales(): ProductSalesReport[] {
    const startIndex = (this.productCurrentPage - 1) * this.productPageSize;
    const endIndex = startIndex + this.productPageSize;
    return this.sortedProductSales().slice(startIndex, endIndex);
  }

  paginatedCategorySales(): CategorySalesReport[] {
    const startIndex = (this.categoryCurrentPage - 1) * this.categoryPageSize;
    const endIndex = startIndex + this.categoryPageSize;
    return this.sortedCategorySales().slice(startIndex, endIndex);
  }

  paginatedStock(): StockLevelReport[] {
    const startIndex = (this.stockCurrentPage - 1) * this.stockPageSize;
    const endIndex = startIndex + this.stockPageSize;
    return this.sortedStock().slice(startIndex, endIndex);
  }

  // Page change handlers
  onRevenuePageChange(event: PageEvent): void {
    this.revenuePageSize = event.pageSize;
    this.revenueCurrentPage = event.pageIndex + 1;
  }

  onProductPageChange(event: PageEvent): void {
    this.productPageSize = event.pageSize;
    this.productCurrentPage = event.pageIndex + 1;
  }

  onCategoryPageChange(event: PageEvent): void {
    this.categoryPageSize = event.pageSize;
    this.categoryCurrentPage = event.pageIndex + 1;
  }

  onStockPageChange(event: PageEvent): void {
    this.stockPageSize = event.pageSize;
    this.stockCurrentPage = event.pageIndex + 1;
  }

  // Sort methods
  sortRevenueBy(column: 'month' | 'totalOrders' | 'totalRevenue' | 'averageOrderValue'): void {
    if (this.revenueSortColumn === column) {
      this.revenueSortDirection = this.revenueSortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.revenueSortColumn = column;
      this.revenueSortDirection = 'asc';
    }
    this.revenueCurrentPage = 1;
    // Trigger reactivity by updating the signal
    this.monthlyRevenue.set([...this.monthlyRevenue()]);
  }

  sortProductSalesBy(column: 'productName' | 'categoryName' | 'totalQuantitySold' | 'totalRevenue'): void {
    if (this.productSortColumn === column) {
      this.productSortDirection = this.productSortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.productSortColumn = column;
      this.productSortDirection = 'asc';
    }
    this.productCurrentPage = 1;
    this.productSales.set([...this.productSales()]);
  }

  sortCategorySalesBy(column: 'categoryName' | 'totalProducts' | 'totalQuantitySold' | 'totalRevenue' | 'percentageOfTotal'): void {
    if (this.categorySortColumn === column) {
      this.categorySortDirection = this.categorySortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.categorySortColumn = column;
      this.categorySortDirection = 'asc';
    }
    this.categoryCurrentPage = 1;
    this.categorySales.set([...this.categorySales()]);
  }

  sortStockBy(column: 'productName' | 'categoryName' | 'stockQuantity' | 'lowStockThreshold' | 'stockStatus' | 'stockValue'): void {
    if (this.stockSortColumn === column) {
      this.stockSortDirection = this.stockSortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.stockSortColumn = column;
      this.stockSortDirection = 'asc';
    }
    this.stockCurrentPage = 1;
    this.stockLevels.set([...this.stockLevels()]);
  }

  // Sort data methods
  private sortRevenueData(data: MonthlyRevenueReport[]): MonthlyRevenueReport[] {
    return [...data].sort((a, b) => {
      let comparison = 0;
      switch (this.revenueSortColumn) {
        case 'month':
          comparison = a.month - b.month;
          break;
        case 'totalOrders':
          comparison = (a.orderCount ?? a.totalOrders ?? 0) - (b.orderCount ?? b.totalOrders ?? 0);
          break;
        case 'totalRevenue':
          comparison = (a.revenue ?? a.totalRevenue ?? 0) - (b.revenue ?? b.totalRevenue ?? 0);
          break;
        case 'averageOrderValue':
          comparison = a.averageOrderValue - b.averageOrderValue;
          break;
      }
      return this.revenueSortDirection === 'asc' ? comparison : -comparison;
    });
  }

  private sortProductSalesData(data: ProductSalesReport[]): ProductSalesReport[] {
    return [...data].sort((a, b) => {
      let comparison = 0;
      switch (this.productSortColumn) {
        case 'productName':
          comparison = a.productName.localeCompare(b.productName);
          break;
        case 'categoryName':
          comparison = a.categoryName.localeCompare(b.categoryName);
          break;
        case 'totalQuantitySold':
          comparison = a.totalQuantitySold - b.totalQuantitySold;
          break;
        case 'totalRevenue':
          comparison = a.totalRevenue - b.totalRevenue;
          break;
      }
      return this.productSortDirection === 'asc' ? comparison : -comparison;
    });
  }

  private sortCategorySalesData(data: CategorySalesReport[]): CategorySalesReport[] {
    return [...data].sort((a, b) => {
      let comparison = 0;
      switch (this.categorySortColumn) {
        case 'categoryName':
          comparison = a.categoryName.localeCompare(b.categoryName);
          break;
        case 'totalProducts':
          comparison = a.totalProducts - b.totalProducts;
          break;
        case 'totalQuantitySold':
          comparison = a.totalQuantitySold - b.totalQuantitySold;
          break;
        case 'totalRevenue':
          comparison = a.totalRevenue - b.totalRevenue;
          break;
        case 'percentageOfTotal':
          comparison = a.percentageOfTotal - b.percentageOfTotal;
          break;
      }
      return this.categorySortDirection === 'asc' ? comparison : -comparison;
    });
  }

  private sortStockData(data: StockLevelReport[]): StockLevelReport[] {
    return [...data].sort((a, b) => {
      let comparison = 0;
      switch (this.stockSortColumn) {
        case 'productName':
          comparison = a.productName.localeCompare(b.productName);
          break;
        case 'categoryName':
          comparison = a.categoryName.localeCompare(b.categoryName);
          break;
        case 'stockQuantity':
          comparison = a.stockQuantity - b.stockQuantity;
          break;
        case 'lowStockThreshold':
          comparison = a.lowStockThreshold - b.lowStockThreshold;
          break;
        case 'stockStatus':
          comparison = String(a.stockStatus).localeCompare(String(b.stockStatus));
          break;
        case 'stockValue':
          comparison = a.stockValue - b.stockValue;
          break;
      }
      return this.stockSortDirection === 'asc' ? comparison : -comparison;
    });
  }
}
