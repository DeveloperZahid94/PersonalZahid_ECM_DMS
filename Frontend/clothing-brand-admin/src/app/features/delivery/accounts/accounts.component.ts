import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { DeliveryService } from '../../../core/services/delivery.service';
import {
  EarningClaim,
  ClaimsOverview,
  ClaimStatus,
  ProcessClaimDto,
  ProcessPaymentDto,
  AgentPaymentDetails,
  getClaimStatusBadgeClass
} from '../../../core/models/delivery.model';
import { BreadcrumbComponent, BreadcrumbItem } from '../../../shared/components/breadcrumb/breadcrumb.component';

@Component({
  selector: 'app-accounts',
  standalone: true,
  imports: [CommonModule, FormsModule, MatPaginatorModule, BreadcrumbComponent],
  template: `
    <div class="container-fluid pb-4">
      <!-- Breadcrumb -->
      <app-breadcrumb [items]="breadcrumbItems"></app-breadcrumb>

      <!-- Header -->
      <div class="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 class="h3 fw-bold mb-1">Accounts & Payouts</h1>
          <p class="text-muted mb-0">Manage earning claims and process payments</p>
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
        <!-- Stats Cards -->
        <div class="row g-3 mb-4">
          <div class="col-6 col-md-3">
            <div class="stat-card stat-warning">
              <div class="stat-icon"><i class="bi bi-hourglass-split"></i></div>
              <div class="stat-content">
                <h3>{{ overview()?.totalPending || 0 }}</h3>
                <p>Pending Approval</p>
                <span class="stat-amount">Rs. {{ overview()?.totalPendingAmount || 0 | number:'1.0-0' }}</span>
              </div>
            </div>
          </div>
          <div class="col-6 col-md-3">
            <div class="stat-card stat-info">
              <div class="stat-icon"><i class="bi bi-check-circle"></i></div>
              <div class="stat-content">
                <h3>{{ overview()?.totalApproved || 0 }}</h3>
                <p>Approved</p>
                <span class="stat-amount">Rs. {{ overview()?.totalApprovedAmount || 0 | number:'1.0-0' }}</span>
              </div>
            </div>
          </div>
          <div class="col-6 col-md-3">
            <div class="stat-card stat-primary">
              <div class="stat-icon"><i class="bi bi-gear"></i></div>
              <div class="stat-content">
                <h3>{{ overview()?.totalProcessing || 0 }}</h3>
                <p>Processing</p>
              </div>
            </div>
          </div>
          <div class="col-6 col-md-3">
            <div class="stat-card stat-success">
              <div class="stat-icon"><i class="bi bi-cash-stack"></i></div>
              <div class="stat-content">
                <h3>{{ overview()?.totalPaidThisMonth || 0 }}</h3>
                <p>Paid This Month</p>
                <span class="stat-amount">Rs. {{ overview()?.totalPaidThisMonthAmount || 0 | number:'1.0-0' }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Filter Tabs -->
        <div class="filter-tabs mb-4">
          <button class="tab-btn" [class.active]="statusFilter() === ''" (click)="setStatusFilter('')">
            All Claims
          </button>
          <button class="tab-btn" [class.active]="statusFilter() === 'Pending'" (click)="setStatusFilter('Pending')">
            <span class="badge bg-warning text-dark me-1">{{ overview()?.totalPending || 0 }}</span> Pending
          </button>
          <button class="tab-btn" [class.active]="statusFilter() === 'Approved'" (click)="setStatusFilter('Approved')">
            <span class="badge bg-info me-1">{{ overview()?.totalApproved || 0 }}</span> Approved
          </button>
          <button class="tab-btn" [class.active]="statusFilter() === 'Processing'" (click)="setStatusFilter('Processing')">
            <span class="badge bg-primary me-1">{{ overview()?.totalProcessing || 0 }}</span> Processing
          </button>
          <button class="tab-btn" [class.active]="statusFilter() === 'Paid'" (click)="setStatusFilter('Paid')">
            Paid
          </button>
          <button class="tab-btn" [class.active]="statusFilter() === 'Rejected'" (click)="setStatusFilter('Rejected')">
            Rejected
          </button>
        </div>

        <!-- Claims Table -->
        <div class="card custom-card">
          <div class="card-header">
            <div class="card-header-title">
              <div class="header-icon bg-primary-subtle">
                <i class="bi bi-receipt-cutoff text-primary"></i>
              </div>
              <div>
                <h5>Payout Claims</h5>
                <span class="badge bg-primary">{{ filteredClaims().length }} claims</span>
              </div>
            </div>
          </div>
          <div class="card-body p-0">
            @if (filteredClaims().length === 0) {
              <div class="empty-state">
                <i class="bi bi-inbox"></i>
                <p>No claims found</p>
              </div>
            } @else {
              <div class="table-responsive">
                <table class="table custom-table">
                  <thead>
                    <tr>
                      <th>Claim #</th>
                      <th>Agent</th>
                      <th>Requested</th>
                      <th class="text-end">Amount</th>
                      <th class="text-center">Status</th>
                      <th>Payment Info</th>
                      <th class="text-end">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (claim of paginatedClaims(); track claim.id) {
                      <tr>
                        <td>
                          <span class="fw-bold">{{ claim.claimNumber }}</span>
                        </td>
                        <td>
                          <span class="fw-medium">{{ claim.agentName }}</span>
                          <span class="d-block small text-muted">{{ claim.agentPhone || claim.agentEmail }}</span>
                        </td>
                        <td>
                          <span>{{ claim.requestedAt | date:'MMM d, yyyy' }}</span>
                          <span class="d-block small text-muted">{{ claim.requestedAt | date:'h:mm a' }}</span>
                        </td>
                        <td class="text-end">
                          <span class="fw-bold text-success">Rs. {{ claim.claimAmount | number:'1.2-2' }}</span>
                        </td>
                        <td class="text-center">
                          <span class="badge" [ngClass]="getStatusBadgeClass(claim.status)">
                            {{ claim.status }}
                          </span>
                        </td>
                        <td>
                          @if (claim.agentPaymentMethod) {
                            <span class="badge badge-outline">{{ claim.agentPaymentMethod }}</span>
                            @if (claim.agentPaymentMethod === 'UPI') {
                              <span class="d-block small text-muted">{{ claim.agentUPIId }}</span>
                            } @else if (claim.agentPaymentMethod === 'Bank') {
                              <span class="d-block small text-muted">{{ claim.agentBankName }} - {{ claim.agentBankAccount }}</span>
                            }
                          } @else {
                            <span class="text-danger small">Not set</span>
                          }
                        </td>
                        <td class="text-end">
                          <div class="d-flex gap-1 justify-content-end">
                            @switch (claim.status) {
                              @case ('Pending') {
                                <button class="btn btn-sm btn-success" (click)="openApproveModal(claim)" title="Approve">
                                  <i class="bi bi-check-lg"></i>
                                </button>
                                <button class="btn btn-sm btn-danger" (click)="openRejectModal(claim)" title="Reject">
                                  <i class="bi bi-x-lg"></i>
                                </button>
                              }
                              @case ('Approved') {
                                <button class="btn btn-sm btn-primary" (click)="startProcessing(claim)" title="Start Processing">
                                  <i class="bi bi-play-fill"></i> Process
                                </button>
                              }
                              @case ('Processing') {
                                <button class="btn btn-sm btn-success" (click)="openPaymentModal(claim)" title="Complete Payment">
                                  <i class="bi bi-cash"></i> Pay
                                </button>
                              }
                              @case ('Paid') {
                                <span class="small text-success">
                                  <i class="bi bi-check-circle me-1"></i>
                                  {{ claim.processedAt | date:'MMM d' }}
                                </span>
                              }
                              @case ('Rejected') {
                                <span class="small text-danger" [title]="claim.rejectionReason || ''">
                                  <i class="bi bi-x-circle me-1"></i>Rejected
                                </span>
                              }
                            }
                            <button class="btn btn-sm btn-outline-secondary" (click)="viewDetails(claim)" title="View Details">
                              <i class="bi bi-eye"></i>
                            </button>
                          </div>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              @if (filteredClaims().length > pageSize) {
                <div class="paginator-container">
                  <mat-paginator
                    [length]="filteredClaims().length"
                    [pageSize]="pageSize"
                    [pageSizeOptions]="[10, 25, 50]"
                    [pageIndex]="currentPage"
                    (page)="onPageChange($event)"
                    showFirstLastButtons>
                  </mat-paginator>
                </div>
              }
            }
          </div>
        </div>
      }

      <!-- Approve Modal -->
      @if (showApproveModal()) {
        <div class="modal-overlay" (click)="closeModals()"></div>
        <div class="custom-modal adm-modal" style="--w: 620px">
          <div class="modal-header">
            <h5><i class="bi bi-check-circle text-success me-2"></i>Approve Claim</h5>
            <button class="modal-close" (click)="closeModals()"><i class="bi bi-x-lg"></i></button>
          </div>
          <div class="modal-body adm-stack">
            <div class="claim-summary">
              <div class="summary-row">
                <span class="label">Claim Number</span>
                <span class="value">{{ selectedClaim()?.claimNumber }}</span>
              </div>
              <div class="summary-row">
                <span class="label">Agent</span>
                <span class="value">{{ selectedClaim()?.agentName }}</span>
              </div>
              <div class="summary-row">
                <span class="label">Amount</span>
                <span class="value amount">Rs. {{ selectedClaim()?.claimAmount | number:'1.2-2' }}</span>
              </div>
            </div>
            <div class="form-group mt-3">
              <label>Approval Notes (optional)</label>
              <textarea class="form-control" rows="2" [(ngModel)]="approvalNotes"
                        placeholder="Any notes for approval..."></textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary" (click)="closeModals()">Cancel</button>
            <button class="btn btn-success" (click)="approveClaim()" [disabled]="processing()">
              @if (processing()) { <span class="spinner-border spinner-border-sm me-2"></span> }
              Approve Claim
            </button>
          </div>
        </div>
      }

      <!-- Reject Modal -->
      @if (showRejectModal()) {
        <div class="modal-overlay" (click)="closeModals()"></div>
        <div class="custom-modal adm-modal" style="--w: 620px">
          <div class="modal-header">
            <h5><i class="bi bi-x-circle text-danger me-2"></i>Reject Claim</h5>
            <button class="modal-close" (click)="closeModals()"><i class="bi bi-x-lg"></i></button>
          </div>
          <div class="modal-body adm-stack">
            <div class="claim-summary">
              <div class="summary-row">
                <span class="label">Claim Number</span>
                <span class="value">{{ selectedClaim()?.claimNumber }}</span>
              </div>
              <div class="summary-row">
                <span class="label">Agent</span>
                <span class="value">{{ selectedClaim()?.agentName }}</span>
              </div>
              <div class="summary-row">
                <span class="label">Amount</span>
                <span class="value amount">Rs. {{ selectedClaim()?.claimAmount | number:'1.2-2' }}</span>
              </div>
            </div>
            <div class="form-group mt-3">
              <label>Rejection Reason <span class="text-danger">*</span></label>
              <textarea class="form-control" rows="3" [(ngModel)]="rejectionReason"
                        placeholder="Please provide a reason for rejection..." required></textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary" (click)="closeModals()">Cancel</button>
            <button class="btn btn-danger" (click)="rejectClaim()" [disabled]="processing() || !rejectionReason">
              @if (processing()) { <span class="spinner-border spinner-border-sm me-2"></span> }
              Reject Claim
            </button>
          </div>
        </div>
      }

      <!-- Payment Modal -->
      @if (showPaymentModal()) {
        <div class="modal-overlay" (click)="closeModals()"></div>
        <div class="custom-modal adm-modal" style="--w: 920px">
          <div class="modal-header">
            <h5><i class="bi bi-cash text-success me-2"></i>Complete Payment</h5>
            <button class="modal-close" (click)="closeModals()"><i class="bi bi-x-lg"></i></button>
          </div>
          <div class="modal-body adm-cols adm-cols--side">
            <div class="adm-stack">
            <div class="claim-summary">
              <div class="summary-row">
                <span class="label">Claim Number</span>
                <span class="value">{{ selectedClaim()?.claimNumber }}</span>
              </div>
              <div class="summary-row">
                <span class="label">Agent</span>
                <span class="value">{{ selectedClaim()?.agentName }}</span>
              </div>
              <div class="summary-row">
                <span class="label">Amount to Pay</span>
                <span class="value amount">Rs. {{ selectedClaim()?.claimAmount | number:'1.2-2' }}</span>
              </div>
            </div>

            <div class="payment-details-box mt-3">
              <h6 class="mb-2"><i class="bi bi-credit-card me-2"></i>Agent's Payment Details</h6>
              @if (selectedClaim()?.agentPaymentMethod === 'UPI') {
                <p class="mb-1"><strong>UPI ID:</strong> {{ selectedClaim()?.agentUPIId }}</p>
              } @else if (selectedClaim()?.agentPaymentMethod === 'Bank') {
                <p class="mb-1"><strong>Bank:</strong> {{ selectedClaim()?.agentBankName }}</p>
                <p class="mb-1"><strong>Account:</strong> {{ selectedClaim()?.agentBankAccount }}</p>
                <p class="mb-1"><strong>IFSC:</strong> {{ selectedClaim()?.agentBankIFSC }}</p>
              } @else {
                <p class="text-danger">Payment details not set by agent</p>
              }
            </div>

            </div>
            <div class="adm-cols">
            <div class="form-group">
              <label>Payment Method Used <span class="text-danger">*</span></label>
              <select class="form-select" [(ngModel)]="paymentMethod" required>
                <option value="">Select...</option>
                <option value="UPI">UPI Transfer</option>
                <option value="NEFT">NEFT</option>
                <option value="IMPS">IMPS</option>
                <option value="RTGS">RTGS</option>
                <option value="Cash">Cash</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div class="form-group">
              <label>Transaction ID / Reference</label>
              <input type="text" class="form-control" [(ngModel)]="transactionId"
                     placeholder="e.g., UTR number, reference ID">
            </div>
            <div class="form-group wide">
              <label>Payment Notes</label>
              <textarea class="form-control" rows="2" [(ngModel)]="paymentNotes"
                        placeholder="Any additional notes..."></textarea>
            </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary" (click)="closeModals()">Cancel</button>
            <button class="btn btn-success" (click)="completePayment()" [disabled]="processing() || !paymentMethod">
              @if (processing()) { <span class="spinner-border spinner-border-sm me-2"></span> }
              <i class="bi bi-check-lg me-1"></i>Mark as Paid
            </button>
          </div>
        </div>
      }

      <!-- Details Modal -->
      @if (showDetailsModal()) {
        <div class="modal-overlay" (click)="closeModals()"></div>
        <div class="custom-modal adm-modal" style="--w: 960px">
          <div class="modal-header">
            <h5><i class="bi bi-info-circle me-2"></i>Claim Details</h5>
            <button class="modal-close" (click)="closeModals()"><i class="bi bi-x-lg"></i></button>
          </div>
          <div class="modal-body adm-cols">
                <div class="detail-section">
                  <h6>Claim Information</h6>
                  <p><strong>Claim #:</strong> {{ selectedClaim()?.claimNumber }}</p>
                  <p><strong>Status:</strong> <span class="badge" [ngClass]="getStatusBadgeClass(selectedClaim()?.status || '')">{{ selectedClaim()?.status }}</span></p>
                  <p><strong>Amount:</strong> Rs. {{ selectedClaim()?.claimAmount | number:'1.2-2' }}</p>
                  <p><strong>Requested:</strong> {{ selectedClaim()?.requestedAt | date:'medium' }}</p>
                  @if (selectedClaim()?.agentNotes) {
                    <p><strong>Agent Notes:</strong> {{ selectedClaim()?.agentNotes }}</p>
                  }
                </div>
                <div class="detail-section">
                  <h6>Agent Information</h6>
                  <p><strong>Name:</strong> {{ selectedClaim()?.agentName }}</p>
                  <p><strong>Email:</strong> {{ selectedClaim()?.agentEmail }}</p>
                  <p><strong>Phone:</strong> {{ selectedClaim()?.agentPhone || 'N/A' }}</p>
                  <p><strong>Payment Method:</strong> {{ selectedClaim()?.agentPaymentMethod || 'Not set' }}</p>
                </div>

            @if (selectedClaim()?.status === 'Approved' || selectedClaim()?.status === 'Processing' || selectedClaim()?.status === 'Paid') {
              <div class="detail-section mt-3">
                <h6>Approval Details</h6>
                <p><strong>Approved By:</strong> {{ selectedClaim()?.approvedByName }}</p>
                <p><strong>Approved At:</strong> {{ selectedClaim()?.approvedAt | date:'medium' }}</p>
                @if (selectedClaim()?.approvalNotes) {
                  <p><strong>Notes:</strong> {{ selectedClaim()?.approvalNotes }}</p>
                }
              </div>
            }

            @if (selectedClaim()?.status === 'Paid') {
              <div class="detail-section mt-3">
                <h6>Payment Details</h6>
                <p><strong>Processed By:</strong> {{ selectedClaim()?.processedByName }}</p>
                <p><strong>Processed At:</strong> {{ selectedClaim()?.processedAt | date:'medium' }}</p>
                <p><strong>Payment Method:</strong> {{ selectedClaim()?.paymentMethod }}</p>
                <p><strong>Transaction ID:</strong> {{ selectedClaim()?.transactionId || 'N/A' }}</p>
                @if (selectedClaim()?.paymentNotes) {
                  <p><strong>Notes:</strong> {{ selectedClaim()?.paymentNotes }}</p>
                }
              </div>
            }

            @if (selectedClaim()?.status === 'Rejected') {
              <div class="detail-section mt-3 text-danger">
                <h6>Rejection Details</h6>
                <p><strong>Reason:</strong> {{ selectedClaim()?.rejectionReason }}</p>
              </div>
            }
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary" (click)="closeModals()">Close</button>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    /* Stat Cards */
    .stat-card {
      background: white; border-radius: 12px; padding: 1.25rem;
      display: flex; align-items: center; gap: 1rem;
      box-shadow: 0 2px 8px rgba(0,0,0,0.06);
    }
    .stat-icon {
      width: 48px; height: 48px; border-radius: 12px;
      display: flex; align-items: center; justify-content: center;
      font-size: 1.25rem;
    }
    .stat-content h3 { font-size: 1.5rem; font-weight: 700; margin: 0; }
    .stat-content p { font-size: 0.75rem; color: var(--adm-muted); margin: 0; text-transform: uppercase; }
    .stat-amount { font-size: 0.8rem; color: var(--adm-muted); }
    .stat-warning .stat-icon { background: #fff3cd; color: #f59e0b; }
    .stat-warning h3 { color: #f59e0b; }
    .stat-info .stat-icon { background: #cffafe; color: #06b6d4; }
    .stat-info h3 { color: #06b6d4; }
    .stat-primary .stat-icon { background: #dbeafe; color: #3b82f6; }
    .stat-primary h3 { color: #3b82f6; }
    .stat-success .stat-icon { background: #dcfce7; color: #22c55e; }
    .stat-success h3 { color: #22c55e; }

    /* Filter Tabs */
    .filter-tabs { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .tab-btn {
      padding: 0.5rem 1rem; border: 1px solid var(--adm-line); border-radius: 8px;
      background: white; font-size: 0.875rem; cursor: pointer;
      transition: all 0.2s;
    }
    .tab-btn:hover { border-color: var(--adm-accent); }
    .tab-btn.active { background: var(--adm-accent); border-color: var(--adm-accent); color: white; }

    /* Custom Card */
    .custom-card {
      background: white; border-radius: 16px;
      box-shadow: 0 2px 12px rgba(0,0,0,0.08); overflow: hidden; border: none;
    }
    .custom-card .card-header {
      background: white; border-bottom: 1px solid var(--adm-line); padding: 1.25rem 1.5rem;
    }
    .card-header-title { display: flex; align-items: center; gap: 1rem; }
    .header-icon {
      width: 44px; height: 44px; border-radius: 12px;
      display: flex; align-items: center; justify-content: center;
      font-size: 1.25rem;
    }
    .card-header-title h5 { font-size: 1rem; font-weight: 600; margin: 0 0 0.25rem 0; }

    /* Custom Table */
    .custom-table { margin: 0; }
    .custom-table thead th {
      background: var(--adm-surface-2); font-size: 0.7rem; font-weight: 600;
      text-transform: uppercase; color: var(--adm-muted); padding: 0.875rem 1rem; border: none;
    }
    .custom-table tbody td { padding: 1rem; border-bottom: 1px solid var(--adm-line); vertical-align: middle; }
    .custom-table tbody tr:hover { background: var(--adm-surface-2); }

    /* Badges */
    .badge-warning { background: #fef3c7 !important; color: #d97706 !important; }
    .badge-info { background: #cffafe !important; color: #0891b2 !important; }
    .badge-primary { background: #dbeafe !important; color: #2563eb !important; }
    .badge-success { background: #dcfce7 !important; color: #16a34a !important; }
    .badge-danger { background: #fee2e2 !important; color: #dc2626 !important; }
    .badge-secondary { background: #f1f5f9 !important; color: var(--adm-muted) !important; }
    .badge-outline { background: transparent; border: 1px solid var(--adm-line); color: var(--adm-muted); }

    /* Empty State */
    .empty-state { padding: 3rem 1.5rem; text-align: center; }
    .empty-state i { font-size: 2.5rem; color: #cbd5e1; margin-bottom: 1rem; display: block; }
    .empty-state p { color: var(--adm-muted); margin-bottom: 0; }

    /* Paginator */
    .paginator-container { border-top: 1px solid var(--adm-line); }
    ::ng-deep .mat-mdc-paginator { background: transparent !important; }

    /* Modal */
    .modal-overlay {
      position: fixed; top: 0; left: 0; right: 0; bottom: 0;
      background: rgba(0,0,0,0.5); z-index: 1000; backdrop-filter: blur(4px);
    }
    .custom-modal {
      position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
      background: white; border-radius: 16px; width: 100%; max-width: 500px;
      z-index: 1001; box-shadow: 0 20px 40px rgba(0,0,0,0.2);
    }
    .custom-modal .modal-header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 1.25rem 1.5rem; border-bottom: 1px solid var(--adm-line);
    }
    .custom-modal .modal-header h5 { margin: 0; font-size: 1.1rem; font-weight: 600; }
    .modal-close {
      background: none; border: none; font-size: 1.25rem;
      color: var(--adm-faint); cursor: pointer; padding: 0.25rem; border-radius: 8px;
    }
    .modal-close:hover { background: var(--adm-surface-3); color: var(--adm-muted); }
    .custom-modal .modal-body { padding: 1.5rem; max-height: 70vh; overflow-y: auto; }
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
    .payment-details-box {
      background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 8px; padding: 1rem;
    }
    .payment-details-box h6 { color: #0369a1; }
    .payment-details-box p { margin: 0.25rem 0; font-size: 0.875rem; color: var(--adm-ink); }
    .detail-section { background: var(--adm-surface-2); border-radius: 8px; padding: 1rem; }
    .detail-section h6 { font-size: 0.875rem; font-weight: 600; color: var(--adm-accent); margin-bottom: 0.75rem; }
    .detail-section { height: 100%; }
    .detail-section p { font-size: 0.875rem; margin-bottom: 0.35rem; }
  `]
})
export class AccountsComponent implements OnInit {
  private deliveryService = inject(DeliveryService);

  breadcrumbItems: BreadcrumbItem[] = [
    { label: 'Dashboard', route: '/dashboard', icon: 'house' },
    { label: 'Delivery', route: '/delivery-management', icon: 'truck' },
    { label: 'Accounts', icon: 'cash-coin' }
  ];

  loading = signal(true);
  processing = signal(false);

  overview = signal<ClaimsOverview | null>(null);
  claims = signal<EarningClaim[]>([]);
  statusFilter = signal<string>('');

  selectedClaim = signal<EarningClaim | null>(null);

  showApproveModal = signal(false);
  showRejectModal = signal(false);
  showPaymentModal = signal(false);
  showDetailsModal = signal(false);

  approvalNotes = '';
  rejectionReason = '';
  paymentMethod = '';
  transactionId = '';
  paymentNotes = '';

  currentPage = 0;
  pageSize = 10;

  filteredClaims = computed(() => {
    const filter = this.statusFilter();
    if (!filter) return this.claims();
    return this.claims().filter(c => c.status === filter);
  });

  paginatedClaims(): EarningClaim[] {
    const start = this.currentPage * this.pageSize;
    return this.filteredClaims().slice(start, start + this.pageSize);
  }

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);

    this.deliveryService.getClaimsOverview().subscribe({
      next: (res) => {
        if (res.success) this.overview.set(res.data);
      }
    });

    this.deliveryService.getAllClaims().subscribe({
      next: (res) => {
        if (res.success) this.claims.set(res.data || []);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  setStatusFilter(status: string): void {
    this.statusFilter.set(status);
    this.currentPage = 0;
  }

  getStatusBadgeClass(status: string): string {
    return getClaimStatusBadgeClass(status as ClaimStatus);
  }

  openApproveModal(claim: EarningClaim): void {
    this.selectedClaim.set(claim);
    this.approvalNotes = '';
    this.showApproveModal.set(true);
  }

  openRejectModal(claim: EarningClaim): void {
    this.selectedClaim.set(claim);
    this.rejectionReason = '';
    this.showRejectModal.set(true);
  }

  openPaymentModal(claim: EarningClaim): void {
    this.selectedClaim.set(claim);
    this.paymentMethod = '';
    this.transactionId = '';
    this.paymentNotes = '';
    this.showPaymentModal.set(true);
  }

  viewDetails(claim: EarningClaim): void {
    this.selectedClaim.set(claim);
    this.showDetailsModal.set(true);
  }

  closeModals(): void {
    this.showApproveModal.set(false);
    this.showRejectModal.set(false);
    this.showPaymentModal.set(false);
    this.showDetailsModal.set(false);
    this.selectedClaim.set(null);
  }

  approveClaim(): void {
    const claim = this.selectedClaim();
    if (!claim) return;

    this.processing.set(true);
    const dto: ProcessClaimDto = {
      action: 'Approve',
      notes: this.approvalNotes || undefined
    };

    this.deliveryService.processClaim(claim.id, dto).subscribe({
      next: (res) => {
        if (res.success) {
          this.closeModals();
          this.loadData();
        }
        this.processing.set(false);
      },
      error: () => this.processing.set(false)
    });
  }

  rejectClaim(): void {
    const claim = this.selectedClaim();
    if (!claim || !this.rejectionReason) return;

    this.processing.set(true);
    const dto: ProcessClaimDto = {
      action: 'Reject',
      rejectionReason: this.rejectionReason
    };

    this.deliveryService.processClaim(claim.id, dto).subscribe({
      next: (res) => {
        if (res.success) {
          this.closeModals();
          this.loadData();
        }
        this.processing.set(false);
      },
      error: () => this.processing.set(false)
    });
  }

  startProcessing(claim: EarningClaim): void {
    this.processing.set(true);
    this.deliveryService.startProcessingClaim(claim.id).subscribe({
      next: (res) => {
        if (res.success) this.loadData();
        this.processing.set(false);
      },
      error: () => this.processing.set(false)
    });
  }

  completePayment(): void {
    const claim = this.selectedClaim();
    if (!claim || !this.paymentMethod) return;

    this.processing.set(true);
    const dto: ProcessPaymentDto = {
      paymentMethod: this.paymentMethod,
      transactionId: this.transactionId || undefined,
      notes: this.paymentNotes || undefined
    };

    this.deliveryService.completePayment(claim.id, dto).subscribe({
      next: (res) => {
        if (res.success) {
          this.closeModals();
          this.loadData();
        }
        this.processing.set(false);
      },
      error: () => this.processing.set(false)
    });
  }

  onPageChange(event: PageEvent): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
  }
}
