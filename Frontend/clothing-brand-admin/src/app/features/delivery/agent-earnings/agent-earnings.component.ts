import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { DeliveryService } from '../../../core/services/delivery.service';
import {
  DeliveryEarning,
  AgentEarningsSummary,
  EarningClaim,
  AgentPaymentDetails,
  UpdateAgentPaymentDetailsDto,
  CreateEarningClaimDto,
  PaymentMethodType,
  getClaimStatusBadgeClass
} from '../../../core/models/delivery.model';
import { BreadcrumbComponent, BreadcrumbItem } from '../../../shared/components/breadcrumb/breadcrumb.component';

@Component({
  selector: 'app-agent-earnings',
  standalone: true,
  imports: [CommonModule, FormsModule, MatPaginatorModule, BreadcrumbComponent],
  template: `
    <div class="container-fluid pb-4">
      <!-- Breadcrumb -->
      <app-breadcrumb [items]="breadcrumbItems"></app-breadcrumb>

      <!-- Header -->
      <div class="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 class="h3 fw-bold mb-1">My Earnings</h1>
          <p class="text-muted mb-0">Track your earnings and request payouts</p>
        </div>
        <button class="btn btn-outline-secondary" (click)="loadData()">
          <i class="bi bi-arrow-clockwise me-2"></i>Refresh
        </button>
      </div>

      @if (loading()) {
        <div class="d-flex justify-content-center py-5">
          <div class="spinner-border text-primary"></div>
        </div>
      } @else {
        <!-- Earnings Summary Cards -->
        <div class="row g-3 mb-4">
          <div class="col-6 col-md-4 col-lg-2">
            <div class="stat-card stat-success">
              <div class="stat-icon"><i class="bi bi-wallet2"></i></div>
              <div class="stat-content">
                <h3>Rs. {{ earningSummary()?.totalEarnings || 0 | number:'1.0-0' }}</h3>
                <p>Total Earned</p>
              </div>
            </div>
          </div>
          <div class="col-6 col-md-4 col-lg-2">
            <div class="stat-card stat-warning">
              <div class="stat-icon"><i class="bi bi-hourglass-split"></i></div>
              <div class="stat-content">
                <h3>Rs. {{ earningSummary()?.pendingEarnings || 0 | number:'1.0-0' }}</h3>
                <p>Pending</p>
              </div>
            </div>
          </div>
          <div class="col-6 col-md-4 col-lg-2">
            <div class="stat-card stat-primary">
              <div class="stat-icon"><i class="bi bi-check-circle"></i></div>
              <div class="stat-content">
                <h3>Rs. {{ earningSummary()?.paidEarnings || 0 | number:'1.0-0' }}</h3>
                <p>Paid</p>
              </div>
            </div>
          </div>
          <div class="col-6 col-md-4 col-lg-2">
            <div class="stat-card stat-info">
              <div class="stat-icon"><i class="bi bi-calendar-day"></i></div>
              <div class="stat-content">
                <h3>Rs. {{ earningSummary()?.todayEarnings || 0 | number:'1.0-0' }}</h3>
                <p>Today</p>
              </div>
            </div>
          </div>
          <div class="col-6 col-md-4 col-lg-2">
            <div class="stat-card stat-secondary">
              <div class="stat-icon"><i class="bi bi-calendar-week"></i></div>
              <div class="stat-content">
                <h3>Rs. {{ earningSummary()?.weekEarnings || 0 | number:'1.0-0' }}</h3>
                <p>This Week</p>
              </div>
            </div>
          </div>
          <div class="col-6 col-md-4 col-lg-2">
            <div class="stat-card stat-purple">
              <div class="stat-icon"><i class="bi bi-calendar-month"></i></div>
              <div class="stat-content">
                <h3>Rs. {{ earningSummary()?.monthEarnings || 0 | number:'1.0-0' }}</h3>
                <p>This Month</p>
              </div>
            </div>
          </div>
        </div>

        <div class="row g-4">
          <!-- Unclaimed Earnings & Claim Request -->
          <div class="col-lg-8">
            <!-- Unclaimed Earnings -->
            <div class="card custom-card mb-4">
              <div class="card-header d-flex justify-content-between align-items-center">
                <div class="card-header-title">
                  <div class="header-icon bg-warning-subtle">
                    <i class="bi bi-cash-stack text-warning"></i>
                  </div>
                  <div>
                    <h5>Unclaimed Earnings</h5>
                    <span class="badge bg-warning text-dark">Rs. {{ totalUnclaimedAmount() | number:'1.2-2' }} available</span>
                  </div>
                </div>
                @if (unclaimedEarnings().length > 0) {
                  <button class="btn btn-success" (click)="openClaimModal()">
                    <i class="bi bi-send me-2"></i>Request Payout
                  </button>
                }
              </div>
              <div class="card-body p-0">
                @if (unclaimedEarnings().length === 0) {
                  <div class="empty-state">
                    <i class="bi bi-check-circle"></i>
                    <p>No unclaimed earnings</p>
                  </div>
                } @else {
                  <div class="table-responsive">
                    <table class="table custom-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Order</th>
                          <th>Base</th>
                          <th>Bonus</th>
                          <th class="text-end">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (earning of paginatedUnclaimedEarnings(); track earning.id) {
                          <tr>
                            <td>{{ earning.createdAt | date:'MMM d, h:mm a' }}</td>
                            <td>
                              <span class="fw-medium">{{ earning.orderNumber }}</span>
                              <span class="d-block small text-muted">{{ earning.customerName }}</span>
                            </td>
                            <td>Rs. {{ earning.baseEarning | number:'1.2-2' }}</td>
                            <td>
                              @if (earning.bonusEarning > 0) {
                                <span class="text-success">+Rs. {{ earning.bonusEarning | number:'1.2-2' }}</span>
                              } @else {
                                <span class="text-muted">-</span>
                              }
                            </td>
                            <td class="text-end fw-bold">Rs. {{ earning.totalEarning | number:'1.2-2' }}</td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                  @if (unclaimedEarnings().length > earningsPageSize) {
                    <div class="paginator-container">
                      <mat-paginator
                        [length]="unclaimedEarnings().length"
                        [pageSize]="earningsPageSize"
                        [pageSizeOptions]="[5, 10, 25]"
                        [pageIndex]="earningsCurrentPage"
                        (page)="onEarningsPageChange($event)"
                        showFirstLastButtons>
                      </mat-paginator>
                    </div>
                  }
                }
              </div>
            </div>

            <!-- My Claims -->
            <div class="card custom-card">
              <div class="card-header">
                <div class="card-header-title">
                  <div class="header-icon bg-primary-subtle">
                    <i class="bi bi-receipt text-primary"></i>
                  </div>
                  <div>
                    <h5>My Payout Requests</h5>
                    <span class="badge bg-primary">{{ claims().length }} {{ claims().length === 1 ? 'request' : 'requests' }}</span>
                  </div>
                </div>
              </div>
              <div class="card-body p-0">
                @if (claims().length === 0) {
                  <div class="empty-state">
                    <i class="bi bi-receipt"></i>
                    <p>No payout requests yet</p>
                  </div>
                } @else {
                  <div class="table-responsive">
                    <table class="table custom-table">
                      <thead>
                        <tr>
                          <th>Claim #</th>
                          <th>Requested</th>
                          <th class="text-end">Amount</th>
                          <th class="text-center">Status</th>
                          <th class="text-end">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (claim of paginatedClaims(); track claim.id) {
                          <tr>
                            <td class="fw-medium">{{ claim.claimNumber }}</td>
                            <td>{{ claim.requestedAt | date:'MMM d, yyyy' }}</td>
                            <td class="text-end fw-bold">Rs. {{ claim.claimAmount | number:'1.2-2' }}</td>
                            <td class="text-center">
                              <span class="badge" [ngClass]="getStatusBadgeClass(claim.status)">
                                {{ claim.status }}
                              </span>
                            </td>
                            <td class="text-end">
                              @if (claim.status === 'Pending') {
                                <button class="btn btn-sm btn-outline-danger" (click)="cancelClaim(claim.id)"
                                        [disabled]="cancelling()">
                                  <i class="bi bi-x-lg"></i>
                                </button>
                              }
                              @if (claim.status === 'Paid') {
                                <span class="small text-success">
                                  <i class="bi bi-check-circle me-1"></i>
                                  {{ claim.processedAt | date:'MMM d' }}
                                </span>
                              }
                              @if (claim.status === 'Rejected') {
                                <span class="small text-danger" [title]="claim.rejectionReason">
                                  <i class="bi bi-info-circle"></i>
                                </span>
                              }
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                  @if (claims().length > claimsPageSize) {
                    <div class="paginator-container">
                      <mat-paginator
                        [length]="claims().length"
                        [pageSize]="claimsPageSize"
                        [pageSizeOptions]="[5, 10, 25]"
                        [pageIndex]="claimsCurrentPage"
                        (page)="onClaimsPageChange($event)"
                        showFirstLastButtons>
                      </mat-paginator>
                    </div>
                  }
                }
              </div>
            </div>
          </div>

          <!-- Payment Details -->
          <div class="col-lg-4">
            <div class="card custom-card">
              <div class="card-header">
                <div class="card-header-title">
                  <div class="header-icon bg-success-subtle">
                    <i class="bi bi-credit-card text-success"></i>
                  </div>
                  <div>
                    <h5>Payment Details</h5>
                    <span class="badge bg-success">Required for payout</span>
                  </div>
                </div>
              </div>
              <div class="card-body">
                <form (ngSubmit)="savePaymentDetails()">
                  <div class="mb-3">
                    <label class="form-label">Payment Method</label>
                    <select class="form-select" [(ngModel)]="paymentForm.paymentMethod" name="paymentMethod" required>
                      <option value="">Select method...</option>
                      <option value="UPI">UPI (GPay/PhonePe/Paytm)</option>
                      <option value="Bank">Bank Transfer</option>
                      <option value="Wallet">Mobile Wallet</option>
                    </select>
                  </div>

                  @if (paymentForm.paymentMethod === 'UPI') {
                    <div class="mb-3">
                      <label class="form-label">UPI ID</label>
                      <input type="text" class="form-control" [(ngModel)]="paymentForm.upiId" name="upiId"
                             placeholder="example@upi" required>
                      <small class="text-muted">e.g., name&#64;gpay, name&#64;paytm</small>
                    </div>
                  }

                  @if (paymentForm.paymentMethod === 'Bank') {
                    <div class="mb-3">
                      <label class="form-label">Account Holder Name</label>
                      <input type="text" class="form-control" [(ngModel)]="paymentForm.bankAccountHolderName"
                             name="bankAccountHolderName" required>
                    </div>
                    <div class="mb-3">
                      <label class="form-label">Bank Name</label>
                      <input type="text" class="form-control" [(ngModel)]="paymentForm.bankName"
                             name="bankName" required>
                    </div>
                    <div class="mb-3">
                      <label class="form-label">Account Number</label>
                      <input type="text" class="form-control" [(ngModel)]="paymentForm.bankAccountNumber"
                             name="bankAccountNumber" required>
                    </div>
                    <div class="mb-3">
                      <label class="form-label">IFSC Code</label>
                      <input type="text" class="form-control" [(ngModel)]="paymentForm.bankIFSC"
                             name="bankIFSC" placeholder="SBIN0001234" required>
                    </div>
                  }

                  @if (paymentForm.paymentMethod === 'Wallet') {
                    <div class="mb-3">
                      <label class="form-label">Wallet Provider</label>
                      <select class="form-select" [(ngModel)]="paymentForm.walletProvider" name="walletProvider" required>
                        <option value="">Select...</option>
                        <option value="Paytm">Paytm</option>
                        <option value="PhonePe">PhonePe</option>
                        <option value="AmazonPay">Amazon Pay</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div class="mb-3">
                      <label class="form-label">Mobile Number</label>
                      <input type="tel" class="form-control" [(ngModel)]="paymentForm.walletNumber"
                             name="walletNumber" placeholder="10-digit mobile" required>
                    </div>
                  }

                  <button type="submit" class="btn btn-primary w-100" [disabled]="savingPayment() || !paymentForm.paymentMethod">
                    @if (savingPayment()) {
                      <span class="spinner-border spinner-border-sm me-2"></span>
                    }
                    <i class="bi bi-check-lg me-2"></i>Save Payment Details
                  </button>
                </form>
              </div>
            </div>

            <!-- Info Card -->
            <div class="card custom-card mt-4">
              <div class="card-body">
                <h6 class="fw-bold mb-3"><i class="bi bi-info-circle me-2"></i>How Payouts Work</h6>
                <ol class="small text-muted mb-0 ps-3">
                  <li class="mb-2">Complete deliveries to earn money</li>
                  <li class="mb-2">Add your payment details above</li>
                  <li class="mb-2">Click "Request Payout" to claim earnings</li>
                  <li class="mb-2">Admin will review and approve</li>
                  <li>Accounts will process payment to your account</li>
                </ol>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- Claim Modal -->
      @if (showClaimModal()) {
        <div class="modal-overlay" (click)="closeClaimModal()"></div>
        <div class="custom-modal adm-modal" style="--w: 620px">
          <div class="modal-header">
            <h5><i class="bi bi-send me-2"></i>Request Payout</h5>
            <button class="modal-close" (click)="closeClaimModal()">
              <i class="bi bi-x-lg"></i>
            </button>
          </div>
          <div class="modal-body adm-stack">
            <div class="claim-summary">
              <div class="summary-row">
                <span class="label">Available Balance</span>
                <span class="value amount">Rs. {{ totalUnclaimedAmount() | number:'1.2-2' }}</span>
              </div>
              <div class="summary-row">
                <span class="label">Number of Deliveries</span>
                <span class="value">{{ unclaimedEarnings().length }}</span>
              </div>
              <div class="summary-row">
                <span class="label">Payment Method</span>
                <span class="value">{{ paymentDetails()?.paymentMethod || 'Not set' }}</span>
              </div>
            </div>

            @if (!paymentDetails()?.paymentMethod) {
              <div class="alert alert-warning mt-3">
                <i class="bi bi-exclamation-triangle me-2"></i>
                Please add your payment details before requesting a payout.
              </div>
            }

            <div class="form-group mt-3">
              <label>Notes (optional)</label>
              <textarea class="form-control" rows="2" [(ngModel)]="claimNotes"
                        placeholder="Any additional notes..."></textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary" (click)="closeClaimModal()">Cancel</button>
            <button class="btn btn-success" (click)="submitClaim()"
                    [disabled]="!paymentDetails()?.paymentMethod || submittingClaim() || totalUnclaimedAmount() <= 0">
              @if (submittingClaim()) {
                <span class="spinner-border spinner-border-sm me-2"></span>
              }
              Request Rs. {{ totalUnclaimedAmount() | number:'1.2-2' }}
            </button>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    /* Stat Cards */
    .stat-card {
      background: white;
      border-radius: 12px;
      padding: 1.25rem;
      display: flex;
      align-items: center;
      gap: 1rem;
      box-shadow: 0 2px 8px rgba(0,0,0,0.06);
      transition: transform 0.2s, box-shadow 0.2s;
    }
    .stat-card:hover { transform: translateY(-2px); box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
    .stat-icon {
      width: 48px; height: 48px; border-radius: 12px;
      display: flex; align-items: center; justify-content: center;
      font-size: 1.25rem;
    }
    .stat-content h3 { font-size: 1.25rem; font-weight: 700; margin: 0; line-height: 1.2; }
    .stat-content p { font-size: 0.7rem; color: var(--adm-muted); margin: 0; text-transform: uppercase; letter-spacing: 0.5px; }
    .stat-success .stat-icon { background: #dcfce7; color: #22c55e; }
    .stat-success h3 { color: #22c55e; }
    .stat-warning .stat-icon { background: #fff3cd; color: #f59e0b; }
    .stat-warning h3 { color: #f59e0b; }
    .stat-primary .stat-icon { background: #dbeafe; color: #3b82f6; }
    .stat-primary h3 { color: #3b82f6; }
    .stat-info .stat-icon { background: #cffafe; color: #06b6d4; }
    .stat-info h3 { color: #06b6d4; }
    .stat-secondary .stat-icon { background: #f1f5f9; color: var(--adm-muted); }
    .stat-secondary h3 { color: var(--adm-muted); }
    .stat-purple .stat-icon { background: #ede9fe; color: #8b5cf6; }
    .stat-purple h3 { color: #8b5cf6; }

    /* Custom Card */
    .custom-card {
      background: white; border-radius: 16px;
      box-shadow: 0 2px 12px rgba(0,0,0,0.08);
      overflow: hidden; border: none;
    }
    .custom-card .card-header {
      background: white; border-bottom: 1px solid var(--adm-line);
      padding: 1.25rem 1.5rem;
    }
    .card-header-title { display: flex; align-items: center; gap: 1rem; }
    .header-icon {
      width: 44px; height: 44px; border-radius: 12px;
      display: flex; align-items: center; justify-content: center;
      font-size: 1.25rem;
    }
    .card-header-title h5 { font-size: 1rem; font-weight: 600; margin: 0 0 0.25rem 0; color: var(--adm-ink); }
    .card-header-title .badge { font-size: 0.7rem; font-weight: 500; padding: 0.35em 0.75em; }

    /* Custom Table */
    .custom-table { margin: 0; }
    .custom-table thead th {
      background: var(--adm-surface-2); font-size: 0.7rem; font-weight: 600;
      text-transform: uppercase; letter-spacing: 0.5px;
      color: var(--adm-muted); padding: 0.875rem 1rem; border: none;
    }
    .custom-table tbody td {
      padding: 1rem; border-bottom: 1px solid var(--adm-line); vertical-align: middle;
    }
    .custom-table tbody tr:hover { background: var(--adm-surface-2); }

    /* Empty State */
    .empty-state { padding: 3rem 1.5rem; text-align: center; }
    .empty-state i { font-size: 2.5rem; color: #cbd5e1; margin-bottom: 1rem; display: block; }
    .empty-state p { color: var(--adm-muted); margin-bottom: 0; }

    /* Paginator */
    .paginator-container { border-top: 1px solid var(--adm-line); }
    ::ng-deep .mat-mdc-paginator { background: transparent !important; }
    ::ng-deep .mat-mdc-paginator-container { padding: 0.5rem 1rem !important; min-height: 48px !important; }

    /* Badges */
    .badge-warning { background: #fef3c7 !important; color: #d97706 !important; }
    .badge-info { background: #cffafe !important; color: #0891b2 !important; }
    .badge-primary { background: #dbeafe !important; color: #2563eb !important; }
    .badge-success { background: #dcfce7 !important; color: #16a34a !important; }
    .badge-danger { background: #fee2e2 !important; color: #dc2626 !important; }
    .badge-secondary { background: #f1f5f9 !important; color: var(--adm-muted) !important; }

    /* Modal */
    .modal-overlay {
      position: fixed; top: 0; left: 0; right: 0; bottom: 0;
      background: rgba(0,0,0,0.5); z-index: 1000; backdrop-filter: blur(4px);
    }
    .custom-modal {
      position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
      background: white; border-radius: 16px; width: 100%; max-width: 480px;
      z-index: 1001; box-shadow: 0 20px 40px rgba(0,0,0,0.2);
    }
    .custom-modal .modal-header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 1.25rem 1.5rem; border-bottom: 1px solid var(--adm-line);
    }
    .custom-modal .modal-header h5 { margin: 0; font-size: 1.1rem; font-weight: 600; color: var(--adm-ink); }
    .modal-close {
      background: none; border: none; font-size: 1.25rem;
      color: var(--adm-faint); cursor: pointer; padding: 0.25rem; border-radius: 8px;
    }
    .modal-close:hover { background: var(--adm-surface-3); color: var(--adm-muted); }
    .custom-modal .modal-body { padding: 1.5rem; }
    .custom-modal .modal-footer {
      display: flex; justify-content: flex-end; gap: 0.75rem;
      padding: 1rem 1.5rem; background: var(--adm-surface-2);
      border-top: 1px solid var(--adm-line); border-radius: 0 0 16px 16px;
    }
    .claim-summary { background: var(--adm-surface-2); border-radius: 12px; padding: 1rem; }
    .summary-row { display: flex; justify-content: space-between; padding: 0.375rem 0; }
    .summary-row .label { color: var(--adm-muted); font-size: 0.875rem; }
    .summary-row .value { font-weight: 500; color: var(--adm-ink); font-size: 0.875rem; }
    .summary-row .value.amount { color: #22c55e; font-weight: 600; }
    .form-group { margin-bottom: 1rem; }
    .form-group label { display: block; font-size: 0.8rem; font-weight: 500; color: var(--adm-ink-2); margin-bottom: 0.5rem; }
    .form-control, .form-select { border-radius: 8px; border: 1px solid var(--adm-line); }
    .form-control:focus, .form-select:focus { border-color: var(--adm-accent); box-shadow: 0 0 0 3px rgba(var(--adm-accent-rgb), 0.1); }
  `]
})
export class AgentEarningsComponent implements OnInit {
  private deliveryService = inject(DeliveryService);

  breadcrumbItems: BreadcrumbItem[] = [
    { label: 'Dashboard', route: '/delivery/dashboard', icon: 'house' },
    { label: 'My Earnings', icon: 'wallet2' }
  ];

  loading = signal(true);
  savingPayment = signal(false);
  submittingClaim = signal(false);
  cancelling = signal(false);
  showClaimModal = signal(false);

  earningSummary = signal<AgentEarningsSummary | null>(null);
  unclaimedEarnings = signal<DeliveryEarning[]>([]);
  claims = signal<EarningClaim[]>([]);
  paymentDetails = signal<AgentPaymentDetails | null>(null);

  claimNotes = '';

  // Pagination
  earningsCurrentPage = 0;
  earningsPageSize = 5;
  claimsCurrentPage = 0;
  claimsPageSize = 5;

  paymentForm: UpdateAgentPaymentDetailsDto = {
    paymentMethod: '' as PaymentMethodType,
    upiId: '',
    bankAccountNumber: '',
    bankIFSC: '',
    bankName: '',
    bankAccountHolderName: '',
    walletProvider: '',
    walletNumber: ''
  };

  totalUnclaimedAmount = computed(() => {
    return this.unclaimedEarnings().reduce((sum, e) => sum + e.totalEarning, 0);
  });

  paginatedUnclaimedEarnings(): DeliveryEarning[] {
    const start = this.earningsCurrentPage * this.earningsPageSize;
    return this.unclaimedEarnings().slice(start, start + this.earningsPageSize);
  }

  paginatedClaims(): EarningClaim[] {
    const start = this.claimsCurrentPage * this.claimsPageSize;
    return this.claims().slice(start, start + this.claimsPageSize);
  }

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);

    // Load earnings summary
    this.deliveryService.getMyEarningsSummary().subscribe({
      next: (res) => {
        if (res.success) this.earningSummary.set(res.data);
      },
      error: (err) => console.error('Error loading earnings summary:', err)
    });

    // Load unclaimed earnings
    this.deliveryService.getMyUnclaimedEarnings().subscribe({
      next: (res) => {
        if (res.success) this.unclaimedEarnings.set(res.data || []);
      },
      error: (err) => console.error('Error loading unclaimed earnings:', err)
    });

    // Load claims - this fetches the payout requests
    this.deliveryService.getMyClaims().subscribe({
      next: (res) => {
        console.log('Claims API response:', res);
        if (res.success && res.data) {
          console.log('Claims data:', res.data);
          res.data.forEach((claim, index) => {
            console.log(`Claim ${index + 1}:`, {
              id: claim.id,
              claimNumber: claim.claimNumber,
              status: claim.status,
              claimAmount: claim.claimAmount
            });
          });
          this.claims.set(res.data);
        }
      },
      error: (err) => console.error('Error loading claims:', err)
    });

    // Load payment details
    this.deliveryService.getMyPaymentDetails().subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.paymentDetails.set(res.data);
          this.paymentForm = {
            paymentMethod: (res.data.paymentMethod || '') as PaymentMethodType,
            upiId: res.data.upiId || '',
            bankAccountNumber: res.data.bankAccountNumber || '',
            bankIFSC: res.data.bankIFSC || '',
            bankName: res.data.bankName || '',
            bankAccountHolderName: res.data.bankAccountHolderName || '',
            walletProvider: res.data.walletProvider || '',
            walletNumber: res.data.walletNumber || ''
          };
        }
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Error loading payment details:', err);
        this.loading.set(false);
      }
    });
  }

  savePaymentDetails(): void {
    if (!this.paymentForm.paymentMethod) return;

    this.savingPayment.set(true);
    this.deliveryService.updateMyPaymentDetails(this.paymentForm).subscribe({
      next: (res) => {
        if (res.success) {
          this.paymentDetails.set({
            agentId: '',
            ...this.paymentForm
          });
        }
        this.savingPayment.set(false);
      },
      error: () => this.savingPayment.set(false)
    });
  }

  openClaimModal(): void {
    this.claimNotes = '';
    this.showClaimModal.set(true);
  }

  closeClaimModal(): void {
    this.showClaimModal.set(false);
  }

  submitClaim(): void {
    if (this.totalUnclaimedAmount() <= 0 || !this.paymentDetails()?.paymentMethod) return;

    this.submittingClaim.set(true);
    const dto: CreateEarningClaimDto = {
      notes: this.claimNotes || undefined
    };

    this.deliveryService.createClaim(dto).subscribe({
      next: (res) => {
        if (res.success) {
          this.closeClaimModal();
          this.loadData();
        }
        this.submittingClaim.set(false);
      },
      error: () => this.submittingClaim.set(false)
    });
  }

  cancelClaim(claimId: string): void {
    if (!confirm('Are you sure you want to cancel this claim?')) return;

    this.cancelling.set(true);
    this.deliveryService.cancelClaim(claimId).subscribe({
      next: (res) => {
        if (res.success) this.loadData();
        this.cancelling.set(false);
      },
      error: () => this.cancelling.set(false)
    });
  }

  getStatusBadgeClass(status: string): string {
    return getClaimStatusBadgeClass(status as any);
  }

  onEarningsPageChange(event: PageEvent): void {
    this.earningsCurrentPage = event.pageIndex;
    this.earningsPageSize = event.pageSize;
  }

  onClaimsPageChange(event: PageEvent): void {
    this.claimsCurrentPage = event.pageIndex;
    this.claimsPageSize = event.pageSize;
  }
}
