import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { NotificationService } from '../../core/services/notification.service';
import { NotificationDto, NotificationType } from '../../core/models';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatSnackBarModule,
    MatPaginatorModule
  ],
  template: `
    <div class="container-fluid" style="max-width: 900px;">
      <!-- Page Header -->
      <div class="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 class="h3 fw-bold text-dark mb-1">Notifications</h1>
          <p class="text-muted mb-0">Stay updated with your store activity</p>
        </div>
        <div class="d-flex gap-2">
          @if (unreadCount() > 0) {
            <button class="btn btn-outline-primary" (click)="markAllAsRead()">
              <i class="bi bi-check-all me-2"></i>
              Mark all as read
            </button>
          }
          <button class="btn btn-outline-secondary" (click)="loadNotifications()">
            <i class="bi bi-arrow-clockwise"></i>
          </button>
        </div>
      </div>

      <!-- Filters -->
      <div class="card border-0 shadow-sm mb-4">
        <div class="card-body">
          <div class="row g-3 align-items-center">
            <div class="col-md-4">
              <div class="input-group">
                <span class="input-group-text bg-white border-end-0">
                  <i class="bi bi-search text-muted"></i>
                </span>
                <input type="text" class="form-control border-start-0"
                       placeholder="Search notifications..."
                       [(ngModel)]="searchTerm"
                       (ngModelChange)="currentPage = 0">
              </div>
            </div>
            <div class="col-md-3">
              <select class="form-select" [(ngModel)]="dateFilter" (ngModelChange)="currentPage = 0">
                <option value="all">All Time</option>
                <option value="today">Today</option>
                <option value="week">This Week</option>
                <option value="month">This Month</option>
              </select>
            </div>
            <div class="col-md-3">
              <select class="form-select" [(ngModel)]="typeFilter" (ngModelChange)="currentPage = 0">
                <option value="all">All Types</option>
                <option value="OrderCreated">Orders</option>
                <option value="OrderStatusUpdated">Order Updates</option>
                <option value="OrderCancelled">Cancellations</option>
                <option value="LowStock">Stock Alerts</option>
                <option value="DeliveryAssignment">Delivery</option>
                <option value="DeliveryStatusUpdate">Delivery Updates</option>
                <option value="System">System</option>
              </select>
            </div>
            <div class="col-md-2">
              <select class="form-select" [(ngModel)]="readFilter" (ngModelChange)="currentPage = 0">
                <option value="all">All</option>
                <option value="unread">Unread</option>
                <option value="read">Read</option>
              </select>
            </div>
          </div>
          @if (hasActiveFilters()) {
            <div class="mt-3 pt-3 border-top d-flex justify-content-between align-items-center">
              <small class="text-muted">
                Showing {{ filteredNotifications().length }} of {{ notifications().length }} notifications
              </small>
              <button class="btn btn-sm btn-outline-secondary" (click)="clearFilters()">
                <i class="bi bi-x-lg me-1"></i>Clear Filters
              </button>
            </div>
          }
        </div>
      </div>

      @if (loading()) {
        <div class="d-flex justify-content-center align-items-center py-5">
          <div class="spinner-border text-primary" role="status">
            <span class="visually-hidden">Loading...</span>
          </div>
        </div>
      } @else {
        <div class="card border-0 shadow-sm">
          <div class="card-body p-0">
            @if (filteredNotifications().length === 0) {
              <div class="text-center py-5">
                <i class="bi bi-bell-slash fs-1 text-muted d-block mb-3"></i>
                @if (notifications().length === 0) {
                  <p class="text-muted fs-5">No notifications yet</p>
                  <p class="text-muted small">You'll be notified when something happens</p>
                } @else {
                  <p class="text-muted fs-5">No notifications match your filters</p>
                  <button class="btn btn-outline-primary btn-sm mt-2" (click)="clearFilters()">
                    Clear Filters
                  </button>
                }
              </div>
            } @else {
              <div class="list-group list-group-flush">
                @for (notification of paginatedNotifications(); track notification.id) {
                  <div class="list-group-item list-group-item-action d-flex align-items-start gap-3 p-3"
                       [class.bg-primary]="!notification.isRead"
                       [class.bg-opacity-10]="!notification.isRead"
                       (click)="markAsRead(notification)">
                    <div class="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                         [class]="getNotificationIconClass(notification.type)"
                         style="width: 44px; height: 44px;">
                      <i class="bi text-white" [class]="'bi-' + getNotificationIcon(notification.type)"></i>
                    </div>
                    <div class="flex-grow-1 min-width-0">
                      <div class="d-flex justify-content-between align-items-start gap-2">
                        <div class="flex-grow-1">
                          <p class="mb-1" [class.fw-semibold]="!notification.isRead" [class.fw-medium]="notification.isRead">
                            {{ notification.title }}
                          </p>
                          <p class="text-muted small mb-2">{{ notification.message }}</p>
                        </div>
                        <button class="btn btn-sm btn-link text-muted p-0 flex-shrink-0"
                                (click)="deleteNotification($event, notification)"
                                title="Delete notification">
                          <i class="bi bi-x-lg"></i>
                        </button>
                      </div>
                      <div class="d-flex align-items-center gap-3">
                        <p class="text-muted small mb-0">
                          <i class="bi bi-clock me-1"></i>
                          {{ notification.createdAt | date:'MMM d, y h:mm a' }}
                        </p>
                        <span class="badge bg-light text-dark small">
                          {{ getNotificationTypeLabel(notification.type) }}
                        </span>
                      </div>
                    </div>
                    @if (!notification.isRead) {
                      <div class="rounded-circle bg-primary flex-shrink-0" style="width: 10px; height: 10px; margin-top: 6px;"></div>
                    }
                  </div>
                }
              </div>

              <!-- Pagination -->
              @if (filteredNotifications().length > pageSize) {
                <div class="border-top">
                  <mat-paginator
                    [length]="filteredNotifications().length"
                    [pageSize]="pageSize"
                    [pageSizeOptions]="[10, 25, 50, 100]"
                    [pageIndex]="currentPage"
                    (page)="onPageChange($event)"
                    showFirstLastButtons>
                  </mat-paginator>
                </div>
              }
            }
          </div>
        </div>

        <!-- Stats Summary -->
        @if (notifications().length > 0) {
          <div class="row g-3 mt-3">
            <div class="col-6 col-md-3">
              <div class="card border-0 bg-primary bg-opacity-10 text-center py-3">
                <h4 class="fw-bold text-primary mb-0">{{ notifications().length }}</h4>
                <small class="text-muted">Total</small>
              </div>
            </div>
            <div class="col-6 col-md-3">
              <div class="card border-0 bg-danger bg-opacity-10 text-center py-3">
                <h4 class="fw-bold text-danger mb-0">{{ unreadCount() }}</h4>
                <small class="text-muted">Unread</small>
              </div>
            </div>
            <div class="col-6 col-md-3">
              <div class="card border-0 bg-success bg-opacity-10 text-center py-3">
                <h4 class="fw-bold text-success mb-0">{{ getTodayCount() }}</h4>
                <small class="text-muted">Today</small>
              </div>
            </div>
            <div class="col-6 col-md-3">
              <div class="card border-0 bg-info bg-opacity-10 text-center py-3">
                <h4 class="fw-bold text-info mb-0">{{ getThisWeekCount() }}</h4>
                <small class="text-muted">This Week</small>
              </div>
            </div>
          </div>
        }
      }
    </div>
  `,
  styles: [`
    .list-group-item {
      cursor: pointer;
      transition: background-color 0.2s;
    }

    .list-group-item:hover {
      background-color: var(--adm-surface-2) !important;
    }

    ::ng-deep .mat-mdc-paginator {
      background: transparent !important;
    }

    ::ng-deep .mat-mdc-paginator-container {
      padding: 0.5rem 1rem !important;
      min-height: 48px !important;
    }
  `]
})
export class NotificationsComponent implements OnInit {
  private notificationService = inject(NotificationService);
  private snackBar = inject(MatSnackBar);

  loading = signal(true);
  notifications = signal<NotificationDto[]>([]);
  unreadCount = signal(0);

  // Filters
  searchTerm = '';
  dateFilter: 'all' | 'today' | 'week' | 'month' = 'all';
  typeFilter = 'all';
  readFilter: 'all' | 'unread' | 'read' = 'all';

  // Pagination
  currentPage = 0;
  pageSize = 10;

  // Filtered notifications
  filteredNotifications = computed(() => {
    let result = [...this.notifications()];

    // Search filter
    if (this.searchTerm) {
      const search = this.searchTerm.toLowerCase();
      result = result.filter(n =>
        n.title.toLowerCase().includes(search) ||
        n.message.toLowerCase().includes(search)
      );
    }

    // Date filter
    if (this.dateFilter !== 'all') {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      result = result.filter(n => {
        const notificationDate = new Date(n.createdAt);
        switch (this.dateFilter) {
          case 'today':
            return notificationDate >= today;
          case 'week':
            const weekAgo = new Date(today);
            weekAgo.setDate(weekAgo.getDate() - 7);
            return notificationDate >= weekAgo;
          case 'month':
            const monthAgo = new Date(today);
            monthAgo.setMonth(monthAgo.getMonth() - 1);
            return notificationDate >= monthAgo;
          default:
            return true;
        }
      });
    }

    // Type filter
    if (this.typeFilter !== 'all') {
      result = result.filter(n => n.type === this.typeFilter);
    }

    // Read filter
    if (this.readFilter !== 'all') {
      result = result.filter(n =>
        this.readFilter === 'unread' ? !n.isRead : n.isRead
      );
    }

    // Sort by date (newest first)
    result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return result;
  });

  paginatedNotifications(): NotificationDto[] {
    const start = this.currentPage * this.pageSize;
    return this.filteredNotifications().slice(start, start + this.pageSize);
  }

  ngOnInit(): void {
    this.loadNotifications();
  }

  loadNotifications(): void {
    this.loading.set(true);
    this.notificationService.getMyNotifications().subscribe({
      next: (response) => {
        if (response.success) {
          this.notifications.set(response.data);
          this.unreadCount.set(response.data.filter(n => !n.isRead).length);
        }
        this.loading.set(false);
      },
      error: () => {
        // Mock notifications for demo
        const mockNotifications: NotificationDto[] = [
          { id: '1', userId: 'admin', title: 'New Order Received', message: 'Order #ORD-2024-001 has been placed by John Doe for $103.16', type: 'OrderCreated', isRead: false, createdAt: new Date().toISOString() },
          { id: '2', userId: 'admin', title: 'Low Stock Alert', message: 'Winter Bomber Jacket is now out of stock. Please restock soon.', type: 'LowStock', isRead: false, createdAt: new Date(Date.now() - 3600000).toISOString() },
          { id: '3', userId: 'admin', title: 'New Review Pending', message: 'A new 5-star review for Classic White T-Shirt needs approval', type: 'System', isRead: false, createdAt: new Date(Date.now() - 7200000).toISOString() },
          { id: '4', userId: 'admin', title: 'Order Delivered', message: 'Order #ORD-2024-002 has been successfully delivered to Jane Smith', type: 'OrderStatusUpdated', isRead: true, createdAt: new Date(Date.now() - 86400000).toISOString() },
          { id: '5', userId: 'admin', title: 'Payment Received', message: 'Payment of $156.80 received for order #ORD-2024-003', type: 'System', isRead: true, createdAt: new Date(Date.now() - 172800000).toISOString() },
          { id: '6', userId: 'admin', title: 'Order Cancelled', message: 'Order #ORD-2024-005 has been cancelled by customer Charlie Davis', type: 'OrderCancelled', isRead: true, createdAt: new Date(Date.now() - 259200000).toISOString() },
          { id: '7', userId: 'admin', title: 'Delivery Assigned', message: 'Order #ORD-2024-006 has been assigned to delivery agent Mike', type: 'DeliveryAssignment', isRead: true, createdAt: new Date(Date.now() - 345600000).toISOString() },
          { id: '8', userId: 'admin', title: 'Delivery Status Update', message: 'Order #ORD-2024-006 is now Out for Delivery', type: 'DeliveryStatusUpdate', isRead: true, createdAt: new Date(Date.now() - 432000000).toISOString() },
          { id: '9', userId: 'admin', title: 'New Order Received', message: 'Order #ORD-2024-007 has been placed for $250.00', type: 'OrderCreated', isRead: true, createdAt: new Date(Date.now() - 518400000).toISOString() },
          { id: '10', userId: 'admin', title: 'Low Stock Alert', message: 'Premium Denim Jeans stock is running low (5 remaining)', type: 'LowStock', isRead: true, createdAt: new Date(Date.now() - 604800000).toISOString() },
          { id: '11', userId: 'admin', title: 'Order Delivered', message: 'Order #ORD-2024-008 delivered successfully', type: 'OrderStatusUpdated', isRead: true, createdAt: new Date(Date.now() - 691200000).toISOString() },
          { id: '12', userId: 'admin', title: 'System Update', message: 'System maintenance scheduled for this weekend', type: 'System', isRead: true, createdAt: new Date(Date.now() - 777600000).toISOString() }
        ];
        this.notifications.set(mockNotifications);
        this.unreadCount.set(mockNotifications.filter(n => !n.isRead).length);
        this.loading.set(false);
      }
    });
  }

  onPageChange(event: PageEvent): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
  }

  hasActiveFilters(): boolean {
    return this.searchTerm !== '' ||
           this.dateFilter !== 'all' ||
           this.typeFilter !== 'all' ||
           this.readFilter !== 'all';
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.dateFilter = 'all';
    this.typeFilter = 'all';
    this.readFilter = 'all';
    this.currentPage = 0;
  }

  getTodayCount(): number {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return this.notifications().filter(n => new Date(n.createdAt) >= today).length;
  }

  getThisWeekCount(): number {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    weekAgo.setHours(0, 0, 0, 0);
    return this.notifications().filter(n => new Date(n.createdAt) >= weekAgo).length;
  }

  markAsRead(notification: NotificationDto): void {
    if (notification.isRead) return;

    this.notificationService.markAsRead(notification.id).subscribe({
      next: () => {
        this.notifications.update(notifications =>
          notifications.map(n => n.id === notification.id ? { ...n, isRead: true } : n)
        );
        this.unreadCount.update(c => Math.max(0, c - 1));
      }
    });
  }

  markAllAsRead(): void {
    this.notificationService.markAllAsRead().subscribe({
      next: () => {
        this.notifications.update(notifications =>
          notifications.map(n => ({ ...n, isRead: true }))
        );
        this.unreadCount.set(0);
        this.snackBar.open('All notifications marked as read', 'Close', {
          duration: 3000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
      }
    });
  }

  deleteNotification(event: Event, notification: NotificationDto): void {
    event.stopPropagation();
    this.notificationService.delete(notification.id).subscribe({
      next: () => {
        this.notifications.update(notifications =>
          notifications.filter(n => n.id !== notification.id)
        );
        if (!notification.isRead) {
          this.unreadCount.update(c => Math.max(0, c - 1));
        }
        this.snackBar.open('Notification deleted', 'Close', {
          duration: 3000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
      }
    });
  }

  getNotificationIcon(type: string): string {
    const icons: Record<string, string> = {
      'OrderCreated': 'cart',
      'OrderStatusUpdated': 'truck',
      'OrderCancelled': 'x-circle',
      'ReviewApproved': 'star-fill',
      'ReviewRejected': 'star',
      'LowStock': 'exclamation-triangle',
      'DeliveryAssignment': 'person-plus',
      'DeliveryStatusUpdate': 'geo-alt',
      'System': 'info-circle'
    };
    return icons[type] || 'bell';
  }

  getNotificationIconClass(type: string): string {
    const classes: Record<string, string> = {
      'OrderCreated': 'bg-primary',
      'OrderStatusUpdated': 'bg-success',
      'OrderCancelled': 'bg-danger',
      'ReviewApproved': 'bg-warning',
      'ReviewRejected': 'bg-secondary',
      'LowStock': 'bg-warning',
      'DeliveryAssignment': 'bg-info',
      'DeliveryStatusUpdate': 'bg-purple',
      'System': 'bg-info'
    };
    return classes[type] || 'bg-secondary';
  }

  getNotificationTypeLabel(type: string): string {
    const labels: Record<string, string> = {
      'OrderCreated': 'New Order',
      'OrderStatusUpdated': 'Order Update',
      'OrderCancelled': 'Cancelled',
      'ReviewApproved': 'Review',
      'ReviewRejected': 'Review',
      'LowStock': 'Stock Alert',
      'DeliveryAssignment': 'Delivery',
      'DeliveryStatusUpdate': 'Delivery',
      'System': 'System'
    };
    return labels[type] || type;
  }
}
