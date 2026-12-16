import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { DeliveryService } from '../../../core/services/delivery.service';
import { DeliveryAssignment, DeliveryStatusHistory } from '../../../core/models/delivery.model';
import { BreadcrumbComponent, BreadcrumbItem } from '../../../shared/components/breadcrumb/breadcrumb.component';

@Component({
  selector: 'app-all-assignments',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatPaginatorModule, BreadcrumbComponent],
  template: `
    <div class="container-fluid pb-4">
      <!-- Breadcrumb -->
      <app-breadcrumb [items]="breadcrumbItems"></app-breadcrumb>

      <!-- Header -->
      <div class="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 class="h3 fw-bold mb-1">All Delivery Assignments</h1>
          <p class="text-muted mb-0">View and track all delivery orders</p>
        </div>
        <button class="btn btn-outline-primary" (click)="loadAssignments()">
          <i class="bi bi-arrow-clockwise me-2"></i>Refresh
        </button>
      </div>

      <!-- Filters -->
      <div class="card border-0 shadow-sm mb-4">
        <div class="card-body">
          <div class="row g-3">
            <div class="col-md-4">
              <div class="input-group">
                <span class="input-group-text bg-white">
                  <i class="bi bi-search"></i>
                </span>
                <input type="text" class="form-control" placeholder="Search order #, customer..."
                       [(ngModel)]="searchTerm" (ngModelChange)="currentPage = 0">
              </div>
            </div>
            <div class="col-md-3">
              <select class="form-select" [(ngModel)]="statusFilter" (ngModelChange)="currentPage = 0">
                <option value="">All Statuses</option>
                <option value="Assigned">Assigned</option>
                <option value="Accepted">Accepted</option>
                <option value="PickedUp">Picked Up</option>
                <option value="InTransit">In Transit</option>
                <option value="OutForDelivery">Out for Delivery</option>
                <option value="Delivered">Delivered</option>
                <option value="FailedAttempt">Failed</option>
                <option value="Returned">Returned</option>
              </select>
            </div>
            <div class="col-md-3">
              <select class="form-select" [(ngModel)]="dateFilter" (ngModelChange)="currentPage = 0">
                <option value="">All Time</option>
                <option value="today">Today</option>
                <option value="week">This Week</option>
                <option value="month">This Month</option>
              </select>
            </div>
            <div class="col-md-2">
              <button class="btn btn-outline-secondary w-100" (click)="clearFilters()">
                <i class="bi bi-x-lg me-1"></i>Clear
              </button>
            </div>
          </div>
        </div>
      </div>

      @if (loading()) {
        <div class="d-flex justify-content-center py-5">
          <div class="spinner-border text-primary"></div>
        </div>
      } @else if (error()) {
        <div class="alert alert-danger">
          <i class="bi bi-exclamation-triangle me-2"></i>{{ error() }}
          <button class="btn btn-sm btn-outline-danger ms-2" (click)="loadAssignments()">Retry</button>
        </div>
      } @else {
        <!-- Assignments Table -->
        <div class="card border-0 shadow-sm">
          <div class="card-body p-0">
            @if (filteredAssignments().length === 0) {
              <div class="text-center py-5">
                <i class="bi bi-inbox fs-1 text-muted d-block mb-3"></i>
                <p class="text-muted">No assignments found</p>
              </div>
            } @else {
              <div class="table-responsive">
                <table class="table table-hover align-middle mb-0">
                  <thead class="bg-light">
                    <tr>
                      <th class="border-0">Order</th>
                      <th class="border-0">Customer</th>
                      <th class="border-0">Agent</th>
                      <th class="border-0 text-center">Status</th>
                      <th class="border-0 text-center">Payment</th>
                      <th class="border-0">Timeline</th>
                      <th class="border-0 text-end">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (assignment of paginatedAssignments(); track assignment.id) {
                      <tr>
                        <td>
                          <a [routerLink]="['/delivery-management/assignments', assignment.id]"
                             class="fw-bold text-primary text-decoration-none">
                            {{ assignment.orderNumber }}
                          </a>
                          <small class="d-block text-muted">{{ assignment.orderDate | date:'MMM d, h:mm a' }}</small>
                        </td>
                        <td>
                          <span class="fw-medium">{{ assignment.customerName }}</span>
                          <small class="d-block text-muted">{{ assignment.customerPhone }}</small>
                        </td>
                        <td>
                          <span class="fw-medium">{{ assignment.deliveryAgentName }}</span>
                          <small class="d-block text-muted">{{ assignment.deliveryAgentPhone }}</small>
                        </td>
                        <td class="text-center">
                          <span class="badge rounded-pill" [ngClass]="getStatusBadgeClass(assignment.status)">
                            {{ assignment.status }}
                          </span>
                        </td>
                        <td class="text-center">
                          <span class="badge" [ngClass]="assignment.paymentStatus === 'Paid' ? 'bg-success' : 'bg-warning'">
                            {{ assignment.paymentStatus }}
                          </span>
                          @if (isCOD(assignment.paymentMethod)) {
                            <span class="badge bg-info d-block mt-1">COD</span>
                          }
                        </td>
                        <td>
                          <div class="timeline-mini">
                            <small class="d-block text-muted">
                              <i class="bi bi-clock me-1"></i>Assigned: {{ assignment.createdAt | date:'MMM d, h:mm a' }}
                            </small>
                            @if (assignment.actualDeliveryDate) {
                              <small class="d-block text-success">
                                <i class="bi bi-check-circle me-1"></i>Delivered: {{ assignment.actualDeliveryDate | date:'MMM d, h:mm a' }}
                              </small>
                            }
                          </div>
                        </td>
                        <td class="text-end">
                          <a [routerLink]="['/delivery-management/assignments', assignment.id]"
                             class="btn btn-sm btn-outline-primary">
                            <i class="bi bi-eye me-1"></i>View Details
                          </a>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <!-- Pagination -->
              <div class="border-top">
                <mat-paginator
                  [length]="filteredAssignments().length"
                  [pageSize]="pageSize"
                  [pageSizeOptions]="[10, 25, 50, 100]"
                  [pageIndex]="currentPage"
                  (page)="onPageChange($event)"
                  showFirstLastButtons>
                </mat-paginator>
              </div>
            }
          </div>
        </div>

        <!-- Summary Stats -->
        <div class="row g-3 mt-3">
          <div class="col-md-2">
            <div class="card border-0 bg-primary bg-opacity-10 text-center py-3">
              <h4 class="fw-bold text-primary mb-0">{{ getStatusCount('Assigned') + getStatusCount('Accepted') }}</h4>
              <small class="text-muted">Pending Pickup</small>
            </div>
          </div>
          <div class="col-md-2">
            <div class="card border-0 bg-warning bg-opacity-10 text-center py-3">
              <h4 class="fw-bold text-warning mb-0">{{ getStatusCount('InTransit') + getStatusCount('OutForDelivery') }}</h4>
              <small class="text-muted">In Transit</small>
            </div>
          </div>
          <div class="col-md-2">
            <div class="card border-0 bg-success bg-opacity-10 text-center py-3">
              <h4 class="fw-bold text-success mb-0">{{ getStatusCount('Delivered') }}</h4>
              <small class="text-muted">Delivered</small>
            </div>
          </div>
          <div class="col-md-2">
            <div class="card border-0 bg-danger bg-opacity-10 text-center py-3">
              <h4 class="fw-bold text-danger mb-0">{{ getStatusCount('FailedAttempt') }}</h4>
              <small class="text-muted">Failed</small>
            </div>
          </div>
          <div class="col-md-2">
            <div class="card border-0 bg-secondary bg-opacity-10 text-center py-3">
              <h4 class="fw-bold text-secondary mb-0">{{ getStatusCount('Returned') }}</h4>
              <small class="text-muted">Returned</small>
            </div>
          </div>
          <div class="col-md-2">
            <div class="card border-0 bg-dark bg-opacity-10 text-center py-3">
              <h4 class="fw-bold mb-0">{{ assignments().length }}</h4>
              <small class="text-muted">Total</small>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .table th {
      font-weight: 600;
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: var(--adm-muted);
      padding: 1rem;
    }
    .table td {
      padding: 1rem;
      vertical-align: middle;
    }
    .timeline-mini {
      line-height: 1.6;
    }
    .bg-purple { background-color: #8b5cf6 !important; }
    .bg-orange { background-color: #f97316 !important; }
    ::ng-deep .mat-mdc-paginator {
      background: transparent !important;
    }
  `]
})
export class AllAssignmentsComponent implements OnInit {
  private deliveryService = inject(DeliveryService);

  breadcrumbItems: BreadcrumbItem[] = [
    { label: 'Dashboard', route: '/dashboard', icon: 'house' },
    { label: 'Delivery', route: '/delivery-management', icon: 'truck' },
    { label: 'Assignments', icon: 'list-check' }
  ];

  loading = signal(true);
  error = signal<string | null>(null);
  assignments = signal<DeliveryAssignment[]>([]);

  searchTerm = '';
  statusFilter = '';
  dateFilter = '';
  currentPage = 0;
  pageSize = 25;

  filteredAssignments = computed(() => {
    let list = [...this.assignments()];

    // Search filter
    if (this.searchTerm) {
      const search = this.searchTerm.toLowerCase();
      list = list.filter(a =>
        a.orderNumber.toLowerCase().includes(search) ||
        a.customerName.toLowerCase().includes(search) ||
        a.deliveryAgentName?.toLowerCase().includes(search)
      );
    }

    // Status filter
    if (this.statusFilter) {
      list = list.filter(a => a.status === this.statusFilter);
    }

    // Date filter
    if (this.dateFilter) {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      list = list.filter(a => {
        const assignedDate = new Date(a.createdAt);
        switch (this.dateFilter) {
          case 'today':
            return assignedDate >= today;
          case 'week':
            const weekAgo = new Date(today);
            weekAgo.setDate(weekAgo.getDate() - 7);
            return assignedDate >= weekAgo;
          case 'month':
            const monthAgo = new Date(today);
            monthAgo.setMonth(monthAgo.getMonth() - 1);
            return assignedDate >= monthAgo;
          default:
            return true;
        }
      });
    }

    return list;
  });

  paginatedAssignments(): DeliveryAssignment[] {
    const start = this.currentPage * this.pageSize;
    return this.filteredAssignments().slice(start, start + this.pageSize);
  }

  ngOnInit(): void {
    this.loadAssignments();
  }

  loadAssignments(): void {
    this.loading.set(true);
    this.error.set(null);

    this.deliveryService.getAllAssignments().subscribe({
      next: (response) => {
        if (response.success) {
          this.assignments.set(response.data || []);
        } else {
          this.error.set('Failed to load assignments');
        }
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err.error?.message || 'Failed to load assignments');
        this.loading.set(false);
      }
    });
  }

  onPageChange(event: PageEvent): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.statusFilter = '';
    this.dateFilter = '';
    this.currentPage = 0;
  }

  getStatusCount(status: string): number {
    return this.assignments().filter(a => a.status === status).length;
  }

  getStatusBadgeClass(status: string): string {
    const classes: Record<string, string> = {
      'Assigned': 'bg-primary',
      'Accepted': 'bg-info',
      'PickedUp': 'bg-purple text-white',
      'InTransit': 'bg-warning text-dark',
      'OutForDelivery': 'bg-orange text-white',
      'Delivered': 'bg-success',
      'FailedAttempt': 'bg-danger',
      'Returned': 'bg-secondary'
    };
    return classes[status] || 'bg-secondary';
  }

  isCOD(paymentMethod: string): boolean {
    const method = paymentMethod?.toLowerCase();
    return method === 'cashondelivery' || method === 'cod' || method === 'cash on delivery';
  }
}
