import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DeliveryService } from '../../../core/services/delivery.service';
import {
  DeliveryAssignment,
  DeliveryStatusHistory,
  UpdateDeliveryStatusDto
} from '../../../core/models/delivery.model';
import { AuthService } from '../../../core/services/auth.service';
import { UserRole } from '../../../core/models';
import { BreadcrumbComponent, BreadcrumbItem } from '../../../shared/components/breadcrumb/breadcrumb.component';

@Component({
  selector: 'app-assignment-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, BreadcrumbComponent],
  template: `
    <div class="container-fluid pb-4">
      <!-- Breadcrumb -->
      <app-breadcrumb [items]="breadcrumbItems()"></app-breadcrumb>

      @if (loading()) {
        <div class="d-flex justify-content-center py-5">
          <div class="spinner-border text-primary"></div>
        </div>
      } @else if (assignment()) {
        <div class="row g-4">
          <!-- Left Column - Order Info -->
          <div class="col-lg-8">
            <!-- Order Header -->
            <div class="card border-0 shadow-sm mb-4">
              <div class="card-body">
                <div class="d-flex justify-content-between align-items-start mb-3">
                  <div>
                    <h4 class="fw-bold mb-1">Order {{ assignment()?.orderNumber }}</h4>
                    <p class="text-muted mb-0">
                      Assigned {{ assignment()?.createdAt | date:'MMM d, y h:mm a' }}
                    </p>
                  </div>
                  <div class="text-end">
                    <span class="badge fs-6 rounded-pill" [ngClass]="getStatusBadgeClass(assignment()?.status || '')">
                      {{ assignment()?.status }}
                    </span>
                    <span class="badge ms-2" [ngClass]="getPriorityBadgeClass(assignment()?.priority || '')">
                      {{ assignment()?.priority }}
                    </span>
                  </div>
                </div>

                @if (assignment()?.status === 'Delivered' && assignment()?.actualDeliveryDate) {
                  <div class="alert alert-success mb-3">
                    <i class="bi bi-check-circle-fill me-2"></i>
                    <strong>Delivered Successfully</strong> on {{ assignment()?.actualDeliveryDate | date:'MMMM d, y' }}
                    at {{ assignment()?.actualDeliveryDate | date:'h:mm a' }}
                  </div>
                }

                @if (assignment()?.status === 'FailedAttempt') {
                  <div class="alert alert-danger mb-3">
                    <i class="bi bi-exclamation-triangle-fill me-2"></i>
                    <strong>Delivery Failed</strong> - Check timeline for details
                  </div>
                }

                @if (assignment()?.status === 'Returned') {
                  <div class="alert alert-secondary mb-3">
                    <i class="bi bi-arrow-return-left me-2"></i>
                    <strong>Order Returned</strong> - Package returned to warehouse
                  </div>
                }

                <div class="row g-3">
                  <div class="col-md-4">
                    <p class="text-muted mb-1 small">Order Amount</p>
                    <h5 class="fw-bold mb-0">Rs. {{ assignment()?.orderAmount | number:'1.2-2' }}</h5>
                  </div>
                  <div class="col-md-4">
                    <p class="text-muted mb-1 small">Payment Status</p>
                    <p class="mb-0">
                      <span class="badge" [ngClass]="assignment()?.paymentStatus === 'Paid' ? 'bg-success' : 'bg-warning'">
                        {{ assignment()?.paymentStatus }}
                      </span>
                    </p>
                  </div>
                  <div class="col-md-4">
                    <p class="text-muted mb-1 small">Payment Method</p>
                    <p class="mb-0 fw-medium">
                      {{ assignment()?.paymentMethod }}
                      @if (isCOD(assignment()?.paymentMethod || '')) {
                        <span class="badge bg-info ms-1">COD</span>
                      }
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <!-- Customer Info -->
            <div class="card border-0 shadow-sm mb-4">
              <div class="card-header bg-white py-3">
                <h5 class="mb-0 fw-bold"><i class="bi bi-person me-2"></i>Customer Details</h5>
              </div>
              <div class="card-body">
                <div class="row g-3">
                  <div class="col-md-6">
                    <p class="text-muted mb-1 small">Name</p>
                    <p class="fw-medium mb-0">{{ assignment()?.customerName }}</p>
                  </div>
                  <div class="col-md-6">
                    <p class="text-muted mb-1 small">Phone</p>
                    <p class="mb-0">
                      <a href="tel:{{ assignment()?.customerPhone }}" class="text-decoration-none">
                        <i class="bi bi-telephone me-1"></i>{{ assignment()?.customerPhone }}
                      </a>
                    </p>
                  </div>
                  <div class="col-12">
                    <p class="text-muted mb-1 small">Delivery Address</p>
                    <p class="mb-0">
                      <i class="bi bi-geo-alt me-1 text-danger"></i>{{ assignment()?.shippingAddress }}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <!-- Order Items -->
            @if (assignment()?.orderItems?.length) {
              <div class="card border-0 shadow-sm mb-4">
                <div class="card-header bg-white py-3">
                  <h5 class="mb-0 fw-bold"><i class="bi bi-box me-2"></i>Items ({{ assignment()?.orderItems?.length }})</h5>
                </div>
                <div class="card-body p-0">
                  <div class="table-responsive">
                    <table class="table table-hover align-middle mb-0">
                      <thead class="bg-light">
                        <tr>
                          <th class="border-0">Product</th>
                          <th class="border-0 text-center">Qty</th>
                          <th class="border-0 text-end">Price</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (item of assignment()?.orderItems; track item.id) {
                          <tr>
                            <td>
                              <div class="d-flex align-items-center">
                                @if (item.productImage) {
                                  <img [src]="item.productImage" class="rounded me-3" width="48" height="48" style="object-fit: cover;">
                                }
                                <div>
                                  <p class="fw-medium mb-0">{{ item.productName }}</p>
                                  <small class="text-muted">SKU: {{ item.productSku }}</small>
                                </div>
                              </div>
                            </td>
                            <td class="text-center">{{ item.quantity }}</td>
                            <td class="text-end">{{ item.totalPrice | currency:'INR' }}</td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            }

            <!-- Status History -->
            <div class="card border-0 shadow-sm">
              <div class="card-header bg-white py-3 d-flex justify-content-between align-items-center">
                <h5 class="mb-0 fw-bold"><i class="bi bi-clock-history me-2"></i>Delivery Timeline</h5>
                <button class="btn btn-sm btn-outline-primary" (click)="loadHistory()">
                  <i class="bi bi-arrow-clockwise"></i>
                </button>
              </div>
              <div class="card-body">
                @if (history().length === 0) {
                  <p class="text-muted text-center py-3 mb-0">No status updates yet</p>
                } @else {
                  <div class="timeline">
                    @for (item of history(); track item.id; let first = $first) {
                      <div class="timeline-item" [class.active]="first">
                        <div class="timeline-marker" [ngClass]="getStatusBadgeClass(item.newStatus)"></div>
                        <div class="timeline-content">
                          <div class="d-flex justify-content-between align-items-start mb-1">
                            <span class="badge" [ngClass]="getStatusBadgeClass(item.newStatus)">
                              {{ getStatusDisplayName(item.newStatus) }}
                            </span>
                            <small class="text-muted">{{ item.timeAgo }}</small>
                          </div>
                          <p class="mb-1 small text-muted">
                            <i class="bi bi-calendar-event me-1"></i>
                            {{ item.createdAt | date:'MMM d, y' }} at {{ item.createdAt | date:'h:mm a' }}
                          </p>
                          @if (item.notes) {
                            <p class="mb-1 small fst-italic">"{{ item.notes }}"</p>
                          }
                          @if (item.recipientName) {
                            <p class="mb-1 small text-success">
                              <i class="bi bi-person-check me-1"></i>Received by: <strong>{{ item.recipientName }}</strong>
                            </p>
                          }
                          @if (item.failureReason) {
                            <p class="mb-1 small text-danger">
                              <i class="bi bi-exclamation-triangle me-1"></i>Reason: {{ item.failureReason }}
                            </p>
                          }
                          @if (item.photoUrl) {
                            <a [href]="item.photoUrl" target="_blank" class="btn btn-sm btn-outline-secondary mt-1">
                              <i class="bi bi-image me-1"></i>View Proof Photo
                            </a>
                          }
                          <p class="mb-0 small text-muted">
                            <i class="bi bi-person me-1"></i>Updated by {{ item.createdByName }}
                          </p>
                        </div>
                      </div>
                    }
                  </div>
                }
              </div>
            </div>
          </div>

          <!-- Right Column - Actions -->
          <div class="col-lg-4">
            <!-- Quick Actions -->
            @if (isDeliveryAgent && isActiveDelivery()) {
              <div class="card border-0 shadow-sm mb-4">
                <div class="card-header bg-white py-3">
                  <h5 class="mb-0 fw-bold"><i class="bi bi-lightning me-2"></i>Quick Actions</h5>
                </div>
                <div class="card-body">
                  <div class="d-grid gap-2">
                    @for (status of getNextStatuses(assignment()?.status); track status) {
                      <button class="btn" [ngClass]="getActionButtonClass(status)"
                              (click)="quickUpdateStatus(status)">
                        <i class="bi me-2" [ngClass]="getStatusIcon(status)"></i>
                        Mark as {{ status }}
                      </button>
                    }
                  </div>
                </div>
              </div>
            }

            <!-- Contact Customer -->
            <div class="card border-0 shadow-sm mb-4">
              <div class="card-header bg-white py-3">
                <h5 class="mb-0 fw-bold"><i class="bi bi-telephone me-2"></i>Contact</h5>
              </div>
              <div class="card-body">
                <div class="d-grid gap-2">
                  <a href="tel:{{ assignment()?.customerPhone }}" class="btn btn-outline-primary">
                    <i class="bi bi-telephone me-2"></i>Call Customer
                  </a>
                  <a href="https://wa.me/{{ assignment()?.customerPhone?.replace('+', '') }}"
                     target="_blank" class="btn btn-success">
                    <i class="bi bi-whatsapp me-2"></i>WhatsApp
                  </a>
                </div>
              </div>
            </div>

            <!-- Notes -->
            @if (assignment()?.notes) {
              <div class="card border-0 shadow-sm">
                <div class="card-header bg-white py-3">
                  <h5 class="mb-0 fw-bold"><i class="bi bi-sticky me-2"></i>Notes</h5>
                </div>
                <div class="card-body">
                  <p class="mb-0">{{ assignment()?.notes }}</p>
                </div>
              </div>
            }
          </div>
        </div>
      } @else {
        <div class="text-center py-5">
          <i class="bi bi-exclamation-triangle fs-1 text-warning d-block mb-3"></i>
          <h5>Assignment not found</h5>
          <button class="btn btn-primary mt-3" (click)="goBack()">Go Back</button>
        </div>
      }
    </div>
  `,
  styles: [`
    .timeline {
      position: relative;
      padding-left: 30px;
    }
    .timeline-item {
      position: relative;
      padding-bottom: 20px;
      border-left: 2px solid var(--adm-line);
      padding-left: 20px;
      margin-left: -1px;
    }
    .timeline-item:last-child {
      padding-bottom: 0;
      border-left-color: transparent;
    }
    .timeline-item.active {
      border-left-color: #10b981;
    }
    .timeline-marker {
      position: absolute;
      left: -10px;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      border: 3px solid white;
      box-shadow: 0 0 0 2px #e5e7eb;
    }
    .timeline-content {
      padding-top: 2px;
    }
  `]
})
export class AssignmentDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private deliveryService = inject(DeliveryService);
  private authService = inject(AuthService);

  loading = signal(true);
  assignment = signal<DeliveryAssignment | null>(null);
  history = signal<DeliveryStatusHistory[]>([]);

  isDeliveryAgent = false;

  breadcrumbItems = computed((): BreadcrumbItem[] => {
    const orderNumber = this.assignment()?.orderNumber || 'Loading...';
    if (this.isDeliveryAgent) {
      return [
        { label: 'Dashboard', route: '/delivery/dashboard', icon: 'house' },
        { label: 'Assignment', icon: 'box-seam' },
        { label: orderNumber }
      ];
    }
    return [
      { label: 'Dashboard', route: '/dashboard', icon: 'house' },
      { label: 'Delivery', route: '/delivery-management', icon: 'truck' },
      { label: 'Assignments', route: '/delivery-management/assignments', icon: 'list-check' },
      { label: orderNumber }
    ];
  });

  ngOnInit(): void {
    const user = this.authService.user();
    this.isDeliveryAgent = user?.role === UserRole.DeliveryAgent;

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadAssignment(id);
      this.loadHistory();
    }
  }

  loadAssignment(id: string): void {
    this.loading.set(true);
    const service$ = this.isDeliveryAgent
      ? this.deliveryService.getAssignmentDetails(id)
      : this.deliveryService.getAssignmentDetailsAdmin(id);

    service$.subscribe({
      next: (response) => {
        if (response.success) {
          this.assignment.set(response.data);
        }
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  loadHistory(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;

    // Use different endpoint based on user role
    const history$ = this.isDeliveryAgent
      ? this.deliveryService.getAssignmentHistory(id)
      : this.deliveryService.getAssignmentHistoryAdmin(id);

    history$.subscribe({
      next: (response) => {
        if (response.success) {
          this.history.set(response.data);
        }
      },
      error: (err) => {
        console.error('[AssignmentDetail] Error loading history:', err);
      }
    });
  }

  isActiveDelivery(): boolean {
    const status = this.assignment()?.status;
    return !!status && ['Assigned', 'Accepted', 'PickedUp', 'InTransit', 'OutForDelivery', 'FailedAttempt'].includes(status);
  }

  quickUpdateStatus(status: string): void {
    const assignment = this.assignment();
    if (!assignment) return;

    const dto: UpdateDeliveryStatusDto = { status };

    this.deliveryService.updateDeliveryStatus(assignment.id, dto).subscribe({
      next: (response) => {
        if (response.success) {
          this.loadAssignment(assignment.id);
          this.loadHistory();
        }
      }
    });
  }

  getNextStatuses(currentStatus?: string): string[] {
    if (!currentStatus) return [];
    const statusFlow: Record<string, string[]> = {
      'Assigned': ['Accepted', 'PickedUp'],
      'Accepted': ['PickedUp'],
      'PickedUp': ['InTransit', 'OutForDelivery'],
      'InTransit': ['OutForDelivery'],
      'OutForDelivery': ['Delivered', 'FailedAttempt'],
      'FailedAttempt': ['OutForDelivery', 'Returned']
    };
    return statusFlow[currentStatus] || [];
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

  getPriorityBadgeClass(priority: string): string {
    const classes: Record<string, string> = {
      'Low': 'bg-secondary bg-opacity-25 text-secondary',
      'Normal': 'bg-primary bg-opacity-25 text-primary',
      'High': 'bg-warning bg-opacity-25 text-warning',
      'Urgent': 'bg-danger bg-opacity-25 text-danger'
    };
    return classes[priority] || 'bg-secondary';
  }

  getActionButtonClass(status: string): string {
    const classes: Record<string, string> = {
      'Accepted': 'btn-outline-info',
      'PickedUp': 'btn-outline-purple',
      'InTransit': 'btn-outline-warning',
      'OutForDelivery': 'btn-outline-orange',
      'Delivered': 'btn-success',
      'FailedAttempt': 'btn-outline-danger',
      'Returned': 'btn-outline-secondary'
    };
    return classes[status] || 'btn-outline-primary';
  }

  getStatusIcon(status: string): string {
    const icons: Record<string, string> = {
      'Accepted': 'bi-check-lg',
      'PickedUp': 'bi-box-seam',
      'InTransit': 'bi-truck',
      'OutForDelivery': 'bi-geo-alt',
      'Delivered': 'bi-check-circle-fill',
      'FailedAttempt': 'bi-x-circle',
      'Returned': 'bi-arrow-return-left'
    };
    return icons[status] || 'bi-arrow-right';
  }

  getStatusDisplayName(status: string): string {
    const names: Record<string, string> = {
      'Assigned': 'Order Assigned',
      'Accepted': 'Accepted by Agent',
      'PickedUp': 'Package Picked Up',
      'InTransit': 'In Transit',
      'OutForDelivery': 'Out for Delivery',
      'Delivered': 'Delivered Successfully',
      'FailedAttempt': 'Delivery Failed',
      'Returned': 'Returned to Warehouse'
    };
    return names[status] || status;
  }

  isCOD(paymentMethod: string): boolean {
    const method = paymentMethod?.toLowerCase();
    return method === 'cashondelivery' || method === 'cod' || method === 'cash on delivery';
  }

  goBack(): void {
    if (this.isDeliveryAgent) {
      this.router.navigate(['/delivery/dashboard']);
    } else {
      this.router.navigate(['/delivery-management/overview']);
    }
  }
}
