import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { ReviewService } from '../../../core/services/review.service';
import { ReviewDto } from '../../../core/models';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-review-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatSnackBarModule,
    MatPaginatorModule
  ],
  template: `
    <div class="container-fluid">
      <!-- Page Header -->
      <div class="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center mb-4">
        <div>
          <h1 class="h3 fw-bold text-dark mb-1">Reviews</h1>
          <p class="text-muted mb-0">Manage and moderate customer reviews</p>
        </div>
        <button class="btn btn-outline-primary mt-3 mt-sm-0" (click)="loadReviews()">
          <i class="bi bi-arrow-clockwise me-2"></i>Refresh
        </button>
      </div>

      <!-- Stats Cards -->
      <div class="row g-3 mb-4">
        <div class="col-6 col-md-3">
          <div class="card border-0 shadow-sm text-center">
            <div class="card-body py-3">
              <p class="h3 fw-bold text-warning mb-1">{{ pendingCount() }}</p>
              <p class="text-muted small mb-0">Pending Approval</p>
            </div>
          </div>
        </div>
        <div class="col-6 col-md-3">
          <div class="card border-0 shadow-sm text-center">
            <div class="card-body py-3">
              <p class="h3 fw-bold text-success mb-1">{{ approvedCount() }}</p>
              <p class="text-muted small mb-0">Approved</p>
            </div>
          </div>
        </div>
        <div class="col-6 col-md-3">
          <div class="card border-0 shadow-sm text-center">
            <div class="card-body py-3">
              <p class="h3 fw-bold text-primary mb-1">{{ averageRating() }}</p>
              <p class="text-muted small mb-0">Avg. Rating</p>
            </div>
          </div>
        </div>
        <div class="col-6 col-md-3">
          <div class="card border-0 shadow-sm text-center">
            <div class="card-body py-3">
              <p class="h3 fw-bold text-dark mb-1">{{ totalReviews() }}</p>
              <p class="text-muted small mb-0">Total Reviews</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Content Card -->
      <div class="card border-0 shadow-sm">
        <!-- Tabs -->
        <div class="card-header bg-white border-bottom">
          <ul class="nav nav-tabs card-header-tabs">
            <li class="nav-item">
              <a class="nav-link" [class.active]="activeTab === 'pending'" href="javascript:void(0)" (click)="switchTab('pending')">
                Pending ({{ pendingCount() }})
              </a>
            </li>
            <li class="nav-item">
              <a class="nav-link" [class.active]="activeTab === 'all'" href="javascript:void(0)" (click)="switchTab('all')">
                All Reviews ({{ totalReviews() }})
              </a>
            </li>
          </ul>
        </div>

        <div class="card-body">
          @if (loading()) {
            <div class="d-flex justify-content-center align-items-center py-5">
              <div class="spinner-border text-primary" role="status">
                <span class="visually-hidden">Loading...</span>
              </div>
            </div>
          } @else {
            <!-- Pending Tab -->
            @if (activeTab === 'pending') {
              @if (pendingReviews().length === 0) {
                <div class="text-center py-5">
                  <i class="bi bi-chat-square-text fs-1 text-muted d-block mb-2"></i>
                  <p class="text-muted">No pending reviews</p>
                </div>
              } @else {
                <div class="d-flex flex-column gap-3">
                  @for (review of pendingReviews(); track review.id) {
                    <div class="border rounded p-4">
                      <div class="d-flex justify-content-between align-items-start">
                        <div class="flex-grow-1">
                          <div class="d-flex align-items-center gap-2 mb-2 flex-wrap">
                            <div class="d-flex">
                              @for (star of [1,2,3,4,5]; track star) {
                                <i class="bi" [class]="star <= review.rating ? 'bi-star-fill text-warning' : 'bi-star text-muted'"></i>
                              }
                            </div>
                            <span class="text-muted">•</span>
                            <small class="text-muted">{{ review.createdAt | date:'MMM d, y' }}</small>
                            @if (review.isVerifiedPurchase) {
                              <span class="badge bg-success bg-opacity-10 text-success">Verified Purchase</span>
                            }
                          </div>
                          @if (review.title) {
                            <h6 class="fw-semibold mb-1">{{ review.title }}</h6>
                          }
                          <p class="text-muted mb-3">{{ review.comment || review.reviewText }}</p>
                          <div class="d-flex gap-4 small text-muted flex-wrap">
                            <span><strong>Product:</strong> {{ review.productName || 'N/A' }}</span>
                            <span><strong>By:</strong> {{ review.userName || 'Anonymous' }}</span>
                            @if (review.userEmail) {
                              <span><strong>Email:</strong> {{ review.userEmail }}</span>
                            }
                          </div>
                        </div>
                        <div class="d-flex gap-2 ms-3 flex-shrink-0">
                          <button class="btn btn-primary btn-sm" (click)="approveReview(review, true)" [disabled]="processingId === review.id">
                            @if (processingId === review.id) {
                              <span class="spinner-border spinner-border-sm me-1"></span>
                            } @else {
                              <i class="bi bi-check-lg me-1"></i>
                            }
                            Approve
                          </button>
                          <button class="btn btn-outline-danger btn-sm" (click)="openRejectDialog(review)" [disabled]="processingId === review.id">
                            <i class="bi bi-x-lg me-1"></i>Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  }
                </div>
              }
            }

            <!-- All Reviews Tab -->
            @if (activeTab === 'all') {
              <!-- Search and Filter -->
              <div class="row mb-4 g-3">
                <div class="col-md-4">
                  <div class="input-group">
                    <span class="input-group-text bg-white">
                      <i class="bi bi-search text-muted"></i>
                    </span>
                    <input type="text"
                           class="form-control border-start-0"
                           [(ngModel)]="searchTerm"
                           (input)="applyFilter()"
                           placeholder="Search reviews...">
                  </div>
                </div>
                <div class="col-md-3">
                  <select class="form-select" [(ngModel)]="statusFilter" (change)="applyFilter()">
                    <option value="all">All Status</option>
                    <option value="approved">Approved</option>
                    <option value="pending">Pending</option>
                  </select>
                </div>
                <div class="col-md-3">
                  <select class="form-select" [(ngModel)]="ratingFilter" (change)="applyFilter()">
                    <option value="all">All Ratings</option>
                    <option value="5">5 Stars</option>
                    <option value="4">4 Stars</option>
                    <option value="3">3 Stars</option>
                    <option value="2">2 Stars</option>
                    <option value="1">1 Star</option>
                  </select>
                </div>
              </div>

              <!-- Table -->
              <div class="table-responsive">
                <table class="table table-hover align-middle mb-0">
                  <thead class="bg-light">
                    <tr>
                      <th scope="col" class="border-0 sortable" (click)="sortBy('productName')">
                        Product
                        @if (sortColumn === 'productName') {
                          <i class="bi ms-1" [class]="sortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                        }
                      </th>
                      <th scope="col" class="border-0 sortable" (click)="sortBy('userName')">
                        Customer
                        @if (sortColumn === 'userName') {
                          <i class="bi ms-1" [class]="sortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                        }
                      </th>
                      <th scope="col" class="border-0 sortable" (click)="sortBy('rating')">
                        Rating
                        @if (sortColumn === 'rating') {
                          <i class="bi ms-1" [class]="sortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                        }
                      </th>
                      <th scope="col" class="border-0">Comment</th>
                      <th scope="col" class="border-0 text-center sortable" (click)="sortBy('isApproved')">
                        Status
                        @if (sortColumn === 'isApproved') {
                          <i class="bi ms-1" [class]="sortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                        }
                      </th>
                      <th scope="col" class="border-0 sortable" (click)="sortBy('createdAt')">
                        Date
                        @if (sortColumn === 'createdAt') {
                          <i class="bi ms-1" [class]="sortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                        }
                      </th>
                      <th scope="col" class="border-0 text-end">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    @if (paginatedReviews().length === 0) {
                      <tr>
                        <td colspan="7" class="text-center py-5">
                          <i class="bi bi-chat-square-text fs-1 text-muted d-block mb-2"></i>
                          <p class="text-muted mb-0">No reviews found</p>
                        </td>
                      </tr>
                    } @else {
                      @for (review of paginatedReviews(); track review.id) {
                        <tr>
                          <td>
                            <p class="fw-medium mb-0">{{ review.productName || 'N/A' }}</p>
                          </td>
                          <td>
                            <p class="mb-0">{{ review.userName || 'Anonymous' }}</p>
                            <small class="text-muted">{{ review.userEmail }}</small>
                          </td>
                          <td>
                            <div class="d-flex">
                              @for (star of [1,2,3,4,5]; track star) {
                                <i class="bi small" [class]="star <= review.rating ? 'bi-star-fill text-warning' : 'bi-star text-muted'"></i>
                              }
                            </div>
                          </td>
                          <td>
                            <p class="text-muted mb-0 text-truncate" style="max-width: 200px;" [title]="review.comment || review.reviewText">
                              {{ review.comment || review.reviewText }}
                            </p>
                            @if (review.adminNotes) {
                              <small class="text-danger d-block">
                                <i class="bi bi-info-circle me-1"></i>{{ review.adminNotes }}
                              </small>
                            }
                          </td>
                          <td class="text-center">
                            <span class="badge" [class]="review.isApproved ? 'bg-success' : 'bg-warning text-dark'">
                              {{ review.isApproved ? 'Approved' : 'Pending' }}
                            </span>
                          </td>
                          <td>{{ review.createdAt | date:'MMM d, y' }}</td>
                          <td class="text-end">
                            <div class="btn-group btn-group-sm">
                              @if (!review.isApproved) {
                                <button class="btn btn-outline-success" (click)="approveReview(review, true)" title="Approve" [disabled]="processingId === review.id">
                                  <i class="bi bi-check-lg"></i>
                                </button>
                              }
                              <button class="btn btn-outline-danger" (click)="confirmDelete(review)" title="Delete" [disabled]="processingId === review.id">
                                <i class="bi bi-trash"></i>
                              </button>
                            </div>
                          </td>
                        </tr>
                      }
                    }
                  </tbody>
                </table>
              </div>

              <!-- Pagination -->
              @if (sortedReviews().length > 0) {
                <div class="mt-4 pt-3 border-top">
                  <mat-paginator
                    [length]="sortedReviews().length"
                    [pageSize]="pageSize"
                    [pageSizeOptions]="[10, 25, 50]"
                    [pageIndex]="currentPage - 1"
                    (page)="onPageChange($event)"
                    showFirstLastButtons
                    class="border-0">
                  </mat-paginator>
                </div>
              }
            }
          }
        </div>
      </div>
    </div>

    <!-- Reject Dialog -->
    @if (showRejectDialog) {
      <div class="modal d-block" tabindex="-1" style="background-color: rgba(0,0,0,0.5);">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">Reject Review</h5>
              <button type="button" class="btn-close" (click)="closeRejectDialog()"></button>
            </div>
            <div class="modal-body">
              <p class="text-muted mb-3">Are you sure you want to reject this review?</p>
              <div class="mb-3">
                <label class="form-label">Rejection Reason (optional)</label>
                <textarea class="form-control" rows="3" [(ngModel)]="rejectNotes"
                          placeholder="Enter reason for rejection..."></textarea>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="closeRejectDialog()">Cancel</button>
              <button type="button" class="btn btn-danger" (click)="confirmReject()" [disabled]="processingId">
                @if (processingId) {
                  <span class="spinner-border spinner-border-sm me-1"></span>
                }
                Reject Review
              </button>
            </div>
          </div>
        </div>
      </div>
    }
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

    .nav-tabs .nav-link {
      border: none;
      color: var(--adm-muted);
      font-weight: 500;
    }

    .nav-tabs .nav-link.active {
      color: var(--adm-accent);
      border-bottom: 2px solid var(--adm-accent);
    }

    ::ng-deep .mat-mdc-paginator {
      background: transparent !important;
    }

    ::ng-deep .mat-mdc-paginator-container {
      padding: 0 !important;
      min-height: 56px !important;
    }
  `]
})
export class ReviewListComponent implements OnInit {
  private reviewService = inject(ReviewService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  loading = signal(true);
  allReviews = signal<ReviewDto[]>([]);
  pendingReviews = signal<ReviewDto[]>([]);
  searchTerm = '';
  statusFilter = 'all';
  ratingFilter = 'all';
  activeTab = 'pending';

  // Processing state
  processingId: string | null = null;

  // Reject dialog
  showRejectDialog = false;
  rejectNotes = '';
  reviewToReject: ReviewDto | null = null;

  // Stats
  pendingCount = signal(0);
  approvedCount = signal(0);
  totalReviews = signal(0);
  averageRating = signal('0.0');

  // Sorting
  sortColumn: 'productName' | 'userName' | 'rating' | 'isApproved' | 'createdAt' = 'createdAt';
  sortDirection: 'asc' | 'desc' = 'desc';

  // Pagination
  currentPage = 1;
  pageSize = 10;

  // Computed sorted reviews
  sortedReviews = computed(() => {
    let filtered = this.allReviews();

    // Apply search filter
    if (this.searchTerm.trim()) {
      const search = this.searchTerm.toLowerCase();
      filtered = filtered.filter(r =>
        (r.productName?.toLowerCase().includes(search)) ||
        (r.userName?.toLowerCase().includes(search)) ||
        (r.comment?.toLowerCase().includes(search)) ||
        (r.reviewText?.toLowerCase().includes(search))
      );
    }

    // Apply status filter
    if (this.statusFilter === 'approved') {
      filtered = filtered.filter(r => r.isApproved);
    } else if (this.statusFilter === 'pending') {
      filtered = filtered.filter(r => !r.isApproved);
    }

    // Apply rating filter
    if (this.ratingFilter !== 'all') {
      const rating = parseInt(this.ratingFilter);
      filtered = filtered.filter(r => r.rating === rating);
    }

    // Sort
    return [...filtered].sort((a, b) => {
      let comparison = 0;
      switch (this.sortColumn) {
        case 'productName':
          comparison = (a.productName || '').localeCompare(b.productName || '');
          break;
        case 'userName':
          comparison = (a.userName || '').localeCompare(b.userName || '');
          break;
        case 'rating':
          comparison = a.rating - b.rating;
          break;
        case 'isApproved':
          comparison = (a.isApproved ? 1 : 0) - (b.isApproved ? 1 : 0);
          break;
        case 'createdAt':
          comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          break;
      }
      return this.sortDirection === 'asc' ? comparison : -comparison;
    });
  });

  ngOnInit(): void {
    this.loadReviews();
  }

  loadReviews(): void {
    this.loading.set(true);

    // Load pending reviews
    this.reviewService.getPendingReviews().subscribe({
      next: (response) => {
        if (response.success) {
          this.pendingReviews.set(response.data.reviews || []);
          this.pendingCount.set(response.data.reviews?.length || 0);
        }
      },
      error: () => {
        this.pendingReviews.set([]);
        this.pendingCount.set(0);
      }
    });

    // Load all reviews
    this.reviewService.getAll().subscribe({
      next: (response) => {
        if (response.success) {
          this.allReviews.set(response.data.reviews || []);
          this.updateStats(response.data.reviews || []);
        }
        this.loading.set(false);
      },
      error: () => {
        this.allReviews.set([]);
        this.loading.set(false);
        this.snackBar.open('Failed to load reviews', 'Close', {
          duration: 5000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
      }
    });
  }

  updateStats(reviews: ReviewDto[]): void {
    const approved = reviews.filter(r => r.isApproved);
    this.approvedCount.set(approved.length);
    this.totalReviews.set(reviews.length);

    if (reviews.length > 0) {
      const avgRating = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
      this.averageRating.set(avgRating.toFixed(1));
    } else {
      this.averageRating.set('0.0');
    }
  }

  switchTab(tab: string): void {
    this.activeTab = tab;
    this.currentPage = 1;
  }

  applyFilter(): void {
    this.currentPage = 1;
    // Trigger signal update
    this.allReviews.set([...this.allReviews()]);
  }

  sortBy(column: 'productName' | 'userName' | 'rating' | 'isApproved' | 'createdAt'): void {
    if (this.sortColumn === column) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortColumn = column;
      this.sortDirection = 'asc';
    }
    this.currentPage = 1;
    // Trigger signal update
    this.allReviews.set([...this.allReviews()]);
  }

  paginatedReviews(): ReviewDto[] {
    const startIndex = (this.currentPage - 1) * this.pageSize;
    const endIndex = startIndex + this.pageSize;
    return this.sortedReviews().slice(startIndex, endIndex);
  }

  onPageChange(event: PageEvent): void {
    this.pageSize = event.pageSize;
    this.currentPage = event.pageIndex + 1;
  }

  approveReview(review: ReviewDto, approve: boolean): void {
    this.processingId = review.id;

    this.reviewService.approveReview(review.id, { isApproved: approve }).subscribe({
      next: () => {
        this.snackBar.open(
          approve ? 'Review approved successfully' : 'Review rejected',
          'Close',
          { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' }
        );

        // Remove from pending list
        this.pendingReviews.update(reviews => reviews.filter(r => r.id !== review.id));
        this.pendingCount.update(c => Math.max(0, c - 1));

        if (approve) {
          // Update in all reviews list
          this.allReviews.update(reviews =>
            reviews.map(r => r.id === review.id ? { ...r, isApproved: true } : r)
          );
          this.approvedCount.update(c => c + 1);
        }

        this.processingId = null;
      },
      error: (error) => {
        this.snackBar.open(error.message || 'Failed to update review', 'Close', {
          duration: 5000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
        this.processingId = null;
      }
    });
  }

  openRejectDialog(review: ReviewDto): void {
    this.reviewToReject = review;
    this.rejectNotes = '';
    this.showRejectDialog = true;
  }

  closeRejectDialog(): void {
    this.showRejectDialog = false;
    this.reviewToReject = null;
    this.rejectNotes = '';
  }

  confirmReject(): void {
    if (!this.reviewToReject) return;

    this.processingId = this.reviewToReject.id;

    this.reviewService.approveReview(this.reviewToReject.id, {
      isApproved: false,
      adminNotes: this.rejectNotes || undefined
    }).subscribe({
      next: () => {
        this.snackBar.open('Review rejected', 'Close', {
          duration: 3000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });

        // Remove from pending list
        this.pendingReviews.update(reviews => reviews.filter(r => r.id !== this.reviewToReject!.id));
        this.pendingCount.update(c => Math.max(0, c - 1));

        // Update admin notes in all reviews
        if (this.rejectNotes) {
          this.allReviews.update(reviews =>
            reviews.map(r => r.id === this.reviewToReject!.id ? { ...r, adminNotes: this.rejectNotes } : r)
          );
        }

        this.closeRejectDialog();
        this.processingId = null;
      },
      error: (error) => {
        this.snackBar.open(error.message || 'Failed to reject review', 'Close', {
          duration: 5000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
        this.processingId = null;
      }
    });
  }

  confirmDelete(review: ReviewDto): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: {
        title: 'Delete Review',
        message: 'Are you sure you want to delete this review? This action cannot be undone.',
        confirmText: 'Delete',
        cancelText: 'Cancel',
        confirmColor: 'warn'
      }
    });

    dialogRef.afterClosed().subscribe(confirmed => {
      if (confirmed) {
        this.deleteReview(review);
      }
    });
  }

  private deleteReview(review: ReviewDto): void {
    this.processingId = review.id;

    this.reviewService.delete(review.id).subscribe({
      next: () => {
        this.snackBar.open('Review deleted successfully', 'Close', {
          duration: 3000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });

        // Remove from both lists
        this.allReviews.update(reviews => reviews.filter(r => r.id !== review.id));
        this.pendingReviews.update(reviews => reviews.filter(r => r.id !== review.id));

        // Update stats
        this.updateStats(this.allReviews());
        this.pendingCount.set(this.pendingReviews().length);

        this.processingId = null;
      },
      error: (error) => {
        this.snackBar.open(error.message || 'Failed to delete review', 'Close', {
          duration: 5000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
        this.processingId = null;
      }
    });
  }
}
