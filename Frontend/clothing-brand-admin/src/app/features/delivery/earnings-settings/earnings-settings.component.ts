import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { DeliveryService } from '../../../core/services/delivery.service';
import {
  DeliveryEarningSetting,
  UpdateEarningSettingDto,
  AgentEarningsOverview,
  DeliveryEarning,
  MarkEarningsPaidDto,
  DeliveryResponse
} from '../../../core/models/delivery.model';
import { BreadcrumbComponent, BreadcrumbItem } from '../../../shared/components/breadcrumb/breadcrumb.component';

@Component({
  selector: 'app-earnings-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatPaginatorModule, BreadcrumbComponent],
  template: `
    <div class="container-fluid pb-4">
      <!-- Breadcrumb -->
      <app-breadcrumb [items]="breadcrumbItems"></app-breadcrumb>

      <!-- Header -->
      <div class="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 class="h3 fw-bold mb-1">Delivery Earnings</h1>
          <p class="text-muted mb-0">Configure earnings and manage agent payments</p>
        </div>
        <button class="btn btn-outline-primary" (click)="loadData()">
          <i class="bi bi-arrow-clockwise me-2"></i>Refresh
        </button>
      </div>

      @if (loading()) {
        <div class="d-flex justify-content-center py-5">
          <div class="spinner-border text-primary" role="status">
            <span class="visually-hidden">Loading...</span>
          </div>
        </div>
      } @else {
        <div class="row">
          <!-- Earnings Settings Card -->
          <div class="col-lg-4 mb-4">
            <div class="card border-0 shadow-sm">
              <div class="card-header bg-primary text-white py-3">
                <h5 class="mb-0 fw-bold">
                  <i class="bi bi-gear me-2"></i>Earning Settings
                </h5>
              </div>
              <div class="card-body">
                @if (settingsError()) {
                  <div class="alert alert-danger mb-3">{{ settingsError() }}</div>
                }
                @if (settingsSuccess()) {
                  <div class="alert alert-success mb-3">{{ settingsSuccess() }}</div>
                }

                <form (ngSubmit)="saveSettings()">
                  <div class="mb-3">
                    <label class="form-label fw-medium">Earning per Delivery (Rs.)</label>
                    <input type="number" class="form-control" [(ngModel)]="settingsForm.earningPerDelivery"
                           name="earningPerDelivery" step="0.01" min="0" required>
                    <small class="text-muted">Base amount paid for each completed delivery</small>
                  </div>

                  <div class="mb-3">
                    <label class="form-label fw-medium">Bonus for COD Orders (Rs.)</label>
                    <input type="number" class="form-control" [(ngModel)]="settingsForm.bonusForCOD"
                           name="bonusForCOD" step="0.01" min="0" required>
                    <small class="text-muted">Extra amount for Cash on Delivery orders</small>
                  </div>

                  <div class="mb-3">
                    <label class="form-label fw-medium">Minimum Earning (Rs.)</label>
                    <input type="number" class="form-control" [(ngModel)]="settingsForm.minimumEarning"
                           name="minimumEarning" step="0.01" min="0" required>
                    <small class="text-muted">Minimum amount per delivery</small>
                  </div>

                  <div class="mb-3">
                    <label class="form-label fw-medium">Maximum Earning (Rs.)</label>
                    <input type="number" class="form-control" [(ngModel)]="settingsForm.maximumEarning"
                           name="maximumEarning" step="0.01" min="0" required>
                    <small class="text-muted">Maximum amount per delivery (cap)</small>
                  </div>

                  <button type="submit" class="btn btn-primary w-100" [disabled]="saving()">
                    @if (saving()) {
                      <span class="spinner-border spinner-border-sm me-2"></span>
                    }
                    Save Settings
                  </button>
                </form>
              </div>
            </div>

            <!-- Quick Stats -->
            <div class="card border-0 shadow-sm mt-4">
              <div class="card-body">
                <h6 class="fw-bold mb-3">Quick Stats</h6>
                <div class="d-flex justify-content-between mb-2">
                  <span class="text-muted">Total Agents</span>
                  <span class="fw-bold">{{ agentEarnings().length }}</span>
                </div>
                <div class="d-flex justify-content-between mb-2">
                  <span class="text-muted">Total Pending Payouts</span>
                  <span class="fw-bold text-warning">Rs. {{ getTotalPendingPayouts() | number:'1.2-2' }}</span>
                </div>
                <div class="d-flex justify-content-between">
                  <span class="text-muted">Total Paid Out</span>
                  <span class="fw-bold text-success">Rs. {{ getTotalPaidOut() | number:'1.2-2' }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Agent Earnings List -->
          <div class="col-lg-8">
            <div class="card border-0 shadow-sm">
              <div class="card-header bg-white py-3">
                <div class="d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <h5 class="mb-0 fw-bold">
                    <i class="bi bi-people me-2 text-primary"></i>Agent Earnings
                  </h5>
                  <div class="d-flex gap-2 align-items-center">
                    <!-- Searchable Agent Dropdown -->
                    <div class="position-relative agent-search-container">
                      <div class="input-group input-group-sm" style="min-width: 250px;">
                        <span class="input-group-text bg-white">
                          <i class="bi bi-search"></i>
                        </span>
                        <input type="text" class="form-control"
                               placeholder="Search agent..."
                               [(ngModel)]="agentSearchTerm"
                               (focus)="showAgentDropdown.set(true)"
                               (input)="onAgentSearch()">
                        @if (selectedAgentFilter()) {
                          <button class="btn btn-outline-secondary" type="button"
                                  (click)="clearAgentFilter()">
                            <i class="bi bi-x"></i>
                          </button>
                        }
                      </div>
                      @if (showAgentDropdown() && filteredAgentsList().length > 0) {
                        <div class="agent-dropdown">
                          <div class="dropdown-item cursor-pointer" (click)="selectAgentFilter(null)">
                            <span class="text-muted">All Agents</span>
                          </div>
                          @for (agent of filteredAgentsList(); track agent.agentId) {
                            <div class="dropdown-item cursor-pointer"
                                 (click)="selectAgentFilter(agent)"
                                 [class.active]="selectedAgentFilter()?.agentId === agent.agentId">
                              <div class="d-flex align-items-center gap-2">
                                <div class="avatar-xs bg-primary bg-opacity-10 rounded-circle d-flex align-items-center justify-content-center">
                                  <span class="fw-bold text-primary" style="font-size: 0.7rem;">{{ getInitials(agent.agentName) }}</span>
                                </div>
                                <div>
                                  <p class="mb-0 small fw-medium">{{ agent.agentName }}</p>
                                  <small class="text-muted">Pending: Rs. {{ agent.pendingEarnings | number:'1.0-0' }}</small>
                                </div>
                              </div>
                            </div>
                          }
                        </div>
                      }
                    </div>
                    <span class="badge bg-primary">{{ displayedAgents().length }} agents</span>
                  </div>
                </div>
              </div>
              <div class="card-body p-0">
                @if (displayedAgents().length === 0) {
                  <div class="text-center py-5">
                    <i class="bi bi-inbox fs-1 text-muted d-block mb-2"></i>
                    <p class="text-muted mb-0">No agents found</p>
                  </div>
                } @else {
                  <div class="table-responsive">
                    <table class="table table-hover align-middle mb-0">
                      <thead class="bg-light">
                        <tr>
                          <th class="border-0">Agent</th>
                          <th class="border-0 text-center">Deliveries</th>
                          <th class="border-0 text-end">Total Earned</th>
                          <th class="border-0 text-end">Pending</th>
                          <th class="border-0 text-end">Paid</th>
                          <th class="border-0 text-end">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (agent of paginatedAgents(); track agent.agentId) {
                          <tr>
                            <td>
                              <div class="d-flex align-items-center gap-2">
                                <div class="avatar-sm bg-primary bg-opacity-10 rounded-circle d-flex align-items-center justify-content-center">
                                  <span class="fw-bold text-primary">{{ getInitials(agent.agentName) }}</span>
                                </div>
                                <div>
                                  <p class="fw-medium mb-0">{{ agent.agentName }}</p>
                                  <small class="text-muted">{{ agent.email }}</small>
                                  @if (agent.paymentMethod) {
                                    <span class="badge bg-info bg-opacity-10 text-info ms-1" style="font-size: 0.65rem;">
                                      {{ agent.paymentMethod }}
                                    </span>
                                  }
                                </div>
                              </div>
                            </td>
                            <td class="text-center">
                              <span class="badge bg-info">{{ agent.deliveriesThisMonth }}</span>
                              <small class="text-muted d-block">this month</small>
                            </td>
                            <td class="text-end">
                              <span class="fw-bold">Rs. {{ agent.totalEarnings | number:'1.2-2' }}</span>
                            </td>
                            <td class="text-end">
                              <span class="fw-bold text-warning">Rs. {{ agent.pendingEarnings | number:'1.2-2' }}</span>
                            </td>
                            <td class="text-end">
                              <span class="fw-bold text-success">Rs. {{ agent.paidEarnings | number:'1.2-2' }}</span>
                            </td>
                            <td class="text-end">
                              <div class="btn-group btn-group-sm">
                                <button class="btn btn-outline-primary" title="View History"
                                        (click)="viewAgentHistory(agent)">
                                  <i class="bi bi-clock-history"></i>
                                </button>
                                @if (agent.pendingEarnings > 0) {
                                  <button class="btn btn-success" title="Process Payment"
                                          (click)="openPayModal(agent)"
                                          [disabled]="processing()">
                                    <i class="bi bi-cash me-1"></i>Pay
                                  </button>
                                }
                              </div>
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                  @if (displayedAgents().length > 5) {
                    <mat-paginator
                      [length]="displayedAgents().length"
                      [pageSize]="pageSize"
                      [pageSizeOptions]="[5, 10, 25]"
                      [pageIndex]="pageIndex"
                      (page)="onPageChange($event)"
                      showFirstLastButtons>
                    </mat-paginator>
                  }
                }
              </div>
            </div>
          </div>
        </div>
      }

      <!-- Pay Modal -->
      @if (showPayModal()) {
        <div class="modal-backdrop fade show" (click)="closePayModal()"></div>
        <div class="modal fade show d-block" tabindex="-1">
          <div class="modal-dialog modal-dialog-centered adm-dialog" style="--w: 1080px">
            <div class="modal-content">
              <div class="modal-header">
                <h5 class="modal-title">
                  <i class="bi bi-cash-stack me-2"></i>Process Payment
                </h5>
                <button type="button" class="btn-close" (click)="closePayModal()"></button>
              </div>
              <div class="modal-body">
                @if (selectedAgent()) {
                  <div class="adm-cols adm-cols--side">
                  <div class="adm-stack">
                    <!-- Agent Info -->
                    <div>
                      <div class="p-3 bg-light rounded h-100">
                        <h6 class="fw-bold text-primary mb-2">
                          <i class="bi bi-person me-2"></i>Agent Details
                        </h6>
                        <p class="mb-1"><strong>Name:</strong> {{ selectedAgent()!.agentName }}</p>
                        <p class="mb-1"><strong>Email:</strong> {{ selectedAgent()!.email }}</p>
                        <p class="mb-1"><strong>Phone:</strong> {{ selectedAgent()!.phoneNumber || 'N/A' }}</p>
                        <div class="mt-2 pt-2 border-top">
                          <div class="d-flex justify-content-between">
                            <span class="text-muted">Pending Amount:</span>
                            <span class="fw-bold text-warning fs-5">Rs. {{ selectedAgent()!.pendingEarnings | number:'1.2-2' }}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <!-- Payment Details -->
                    <div>
                      <div class="p-3 bg-light rounded h-100">
                        <h6 class="fw-bold text-primary mb-2">
                          <i class="bi bi-credit-card me-2"></i>Payment Details
                        </h6>
                        @if (selectedAgent()!.paymentMethod) {
                          <p class="mb-2">
                            <strong>Method:</strong>
                            <span class="badge bg-primary ms-2">{{ selectedAgent()!.paymentMethod }}</span>
                          </p>

                          @if (selectedAgent()!.paymentMethod === 'UPI') {
                            <div class="payment-detail-box">
                              <label class="small text-muted">UPI ID</label>
                              <div class="d-flex align-items-center gap-2">
                                <code class="fs-6">{{ selectedAgent()!.upiId || 'Not set' }}</code>
                                @if (selectedAgent()!.upiId) {
                                  <button class="btn btn-sm btn-outline-secondary" (click)="copyToClipboard(selectedAgent()!.upiId!)">
                                    <i class="bi bi-clipboard"></i>
                                  </button>
                                }
                              </div>
                            </div>
                          }

                          @if (selectedAgent()!.paymentMethod === 'Bank') {
                            <div class="payment-detail-box">
                              <div class="mb-2">
                                <label class="small text-muted">Account Holder</label>
                                <div class="fw-medium">{{ selectedAgent()!.bankAccountHolderName || 'N/A' }}</div>
                              </div>
                              <div class="mb-2">
                                <label class="small text-muted">Bank Name</label>
                                <div class="fw-medium">{{ selectedAgent()!.bankName || 'N/A' }}</div>
                              </div>
                              <div class="mb-2">
                                <label class="small text-muted">Account Number</label>
                                <div class="d-flex align-items-center gap-2">
                                  <code>{{ selectedAgent()!.bankAccountNumber || 'N/A' }}</code>
                                  @if (selectedAgent()!.bankAccountNumber) {
                                    <button class="btn btn-sm btn-outline-secondary" (click)="copyToClipboard(selectedAgent()!.bankAccountNumber!)">
                                      <i class="bi bi-clipboard"></i>
                                    </button>
                                  }
                                </div>
                              </div>
                              <div>
                                <label class="small text-muted">IFSC Code</label>
                                <div class="d-flex align-items-center gap-2">
                                  <code>{{ selectedAgent()!.bankIFSC || 'N/A' }}</code>
                                  @if (selectedAgent()!.bankIFSC) {
                                    <button class="btn btn-sm btn-outline-secondary" (click)="copyToClipboard(selectedAgent()!.bankIFSC!)">
                                      <i class="bi bi-clipboard"></i>
                                    </button>
                                  }
                                </div>
                              </div>
                            </div>
                          }

                          @if (selectedAgent()!.paymentMethod === 'Wallet') {
                            <div class="payment-detail-box">
                              <div class="mb-2">
                                <label class="small text-muted">Wallet Provider</label>
                                <div class="fw-medium">{{ selectedAgent()!.walletProvider || 'N/A' }}</div>
                              </div>
                              <div>
                                <label class="small text-muted">Wallet Number</label>
                                <div class="d-flex align-items-center gap-2">
                                  <code>{{ selectedAgent()!.walletNumber || 'N/A' }}</code>
                                  @if (selectedAgent()!.walletNumber) {
                                    <button class="btn btn-sm btn-outline-secondary" (click)="copyToClipboard(selectedAgent()!.walletNumber!)">
                                      <i class="bi bi-clipboard"></i>
                                    </button>
                                  }
                                </div>
                              </div>
                            </div>
                          }
                        } @else {
                          <div class="alert alert-warning mb-0">
                            <i class="bi bi-exclamation-triangle me-2"></i>
                            No payment details configured by agent
                          </div>
                        }
                      </div>
                    </div>
                  </div>

                  <!-- Payment Options -->
                  <div>

                    <!-- Payment Type Selection -->
                    <div class="btn-group w-100 mb-3" role="group">
                      <input type="radio" class="btn-check" name="paymentType" id="payAll" value="all"
                             [(ngModel)]="paymentType" (change)="onPaymentTypeChange()">
                      <label class="btn btn-outline-success" for="payAll">
                        <i class="bi bi-cash-stack me-1"></i>Pay All (Rs. {{ selectedAgent()!.pendingEarnings | number:'1.2-2' }})
                      </label>

                      <input type="radio" class="btn-check" name="paymentType" id="payPartial" value="partial"
                             [(ngModel)]="paymentType" (change)="onPaymentTypeChange()">
                      <label class="btn btn-outline-primary" for="payPartial">
                        <i class="bi bi-pie-chart me-1"></i>Partial Payment
                      </label>

                      <input type="radio" class="btn-check" name="paymentType" id="paySelected" value="selected"
                             [(ngModel)]="paymentType" (change)="onPaymentTypeChange()">
                      <label class="btn btn-outline-info" for="paySelected">
                        <i class="bi bi-list-check me-1"></i>Select Earnings
                      </label>
                    </div>

                    <!-- Partial Payment Amount -->
                    @if (paymentType === 'partial') {
                      <div class="mb-3">
                        <label class="form-label fw-medium">Amount to Pay (Rs.)</label>
                        <input type="number" class="form-control" [(ngModel)]="partialAmount"
                               [max]="selectedAgent()!.pendingEarnings" min="1" step="0.01"
                               placeholder="Enter amount">
                        <small class="text-muted">Max: Rs. {{ selectedAgent()!.pendingEarnings | number:'1.2-2' }}</small>
                      </div>
                    }

                    <!-- Select Specific Earnings -->
                    @if (paymentType === 'selected') {
                      <div class="mb-3">
                        @if (historyLoading()) {
                          <div class="text-center py-3">
                            <div class="spinner-border spinner-border-sm text-primary"></div>
                            <span class="ms-2">Loading earnings...</span>
                          </div>
                        } @else if (pendingEarningsForSelection().length === 0) {
                          <div class="alert alert-info">No pending earnings to select</div>
                        } @else {
                          <div class="border rounded" style="max-height: 200px; overflow-y: auto;">
                            <table class="table table-sm table-hover mb-0">
                              <thead class="bg-light sticky-top">
                                <tr>
                                  <th class="border-0" style="width: 40px;">
                                    <input type="checkbox" class="form-check-input"
                                           [checked]="allEarningsSelected()"
                                           (change)="toggleAllEarnings($event)">
                                  </th>
                                  <th class="border-0">Order</th>
                                  <th class="border-0">Date</th>
                                  <th class="border-0 text-end">Amount</th>
                                </tr>
                              </thead>
                              <tbody>
                                @for (earning of pendingEarningsForSelection(); track earning.id) {
                                  <tr>
                                    <td>
                                      <input type="checkbox" class="form-check-input"
                                             [checked]="isEarningSelected(earning.id)"
                                             (change)="toggleEarningSelection(earning.id)">
                                    </td>
                                    <td>{{ earning.orderNumber }}</td>
                                    <td>{{ earning.createdAt | date:'MMM d' }}</td>
                                    <td class="text-end fw-medium">Rs. {{ earning.totalEarning | number:'1.2-2' }}</td>
                                  </tr>
                                }
                              </tbody>
                            </table>
                          </div>
                          <div class="mt-2 d-flex justify-content-between">
                            <small class="text-muted">{{ selectedEarningIds.length }} selected</small>
                            <strong class="text-success">Total: Rs. {{ getSelectedEarningsTotal() | number:'1.2-2' }}</strong>
                          </div>
                        }
                      </div>
                    }

                    <!-- Payment Notes -->
                    <div class="mb-3">
                      <label class="form-label fw-medium">Payment Notes (optional)</label>
                      <textarea class="form-control" rows="2" [(ngModel)]="paymentNotes"
                                placeholder="Transaction ID, reference number, etc."></textarea>
                    </div>

                    <!-- Payment Summary -->
                    <div class="alert alert-info d-flex justify-content-between align-items-center mb-0 py-2">
                      <span>
                        <i class="bi bi-info-circle me-2"></i>
                        @if (paymentType === 'all') {
                          Paying all pending earnings
                        } @else if (paymentType === 'partial') {
                          Paying partial amount
                        } @else {
                          Paying selected earnings ({{ selectedEarningIds.length }} items)
                        }
                      </span>
                      <strong class="fs-5 text-success">Rs. {{ getPaymentAmount() | number:'1.2-2' }}</strong>
                    </div>
                  </div>
                  </div>
                }
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" (click)="closePayModal()">Cancel</button>
                <button type="button" class="btn btn-success" (click)="processPayment()"
                        [disabled]="processing() || !canProcessPayment()">
                  @if (processing()) {
                    <span class="spinner-border spinner-border-sm me-2"></span>
                  }
                  <i class="bi bi-check-lg me-1"></i>Confirm Payment (Rs. {{ getPaymentAmount() | number:'1.2-2' }})
                </button>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- History Modal -->
      @if (showHistoryModal()) {
        <div class="modal-backdrop fade show" (click)="closeHistoryModal()"></div>
        <div class="modal fade show d-block" tabindex="-1">
          <div class="modal-dialog modal-dialog-centered adm-dialog" style="--w: 960px">
            <div class="modal-content">
              <div class="modal-header">
                <h5 class="modal-title">
                  <i class="bi bi-clock-history me-2"></i>Earnings History - {{ selectedAgent()?.agentName }}
                </h5>
                <button type="button" class="btn-close" (click)="closeHistoryModal()"></button>
              </div>
              <div class="modal-body p-0">
                @if (historyLoading()) {
                  <div class="text-center py-4">
                    <div class="spinner-border spinner-border-sm text-primary"></div>
                  </div>
                } @else if (earningsHistory().length === 0) {
                  <div class="text-center py-4">
                    <i class="bi bi-inbox fs-1 text-muted d-block mb-2"></i>
                    <p class="text-muted mb-0">No earnings history found</p>
                  </div>
                } @else {
                  <div class="table-responsive">
                    <table class="table table-hover align-middle mb-0">
                      <thead class="bg-light sticky-top">
                        <tr>
                          <th class="border-0">Date</th>
                          <th class="border-0">Order</th>
                          <th class="border-0 text-end">Base</th>
                          <th class="border-0 text-end">Bonus</th>
                          <th class="border-0 text-end">Total</th>
                          <th class="border-0 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (earning of earningsHistory(); track earning.id) {
                          <tr>
                            <td>{{ earning.createdAt | date:'MMM d, yyyy h:mm a' }}</td>
                            <td>
                              <span class="fw-medium">{{ earning.orderNumber }}</span>
                              <small class="text-muted d-block">{{ earning.customerName }}</small>
                            </td>
                            <td class="text-end">Rs. {{ earning.baseEarning | number:'1.2-2' }}</td>
                            <td class="text-end">
                              @if (earning.bonusEarning > 0) {
                                <span class="text-success">+Rs. {{ earning.bonusEarning | number:'1.2-2' }}</span>
                              } @else {
                                <span class="text-muted">-</span>
                              }
                            </td>
                            <td class="text-end fw-bold">Rs. {{ earning.totalEarning | number:'1.2-2' }}</td>
                            <td class="text-center">
                              @if (earning.isPaid) {
                                <span class="badge bg-success">Paid</span>
                              } @else {
                                <span class="badge bg-warning">Pending</span>
                              }
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                }
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" (click)="closeHistoryModal()">Close</button>
              </div>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .table > :not(caption) > * > * {
      padding: 1rem 0.75rem;
    }
    .table th {
      font-weight: 600;
      font-size: 0.8rem;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: var(--adm-muted);
    }
    .modal-backdrop {
      background-color: rgba(0, 0, 0, 0.5);
    }
    .avatar-sm {
      width: 40px;
      height: 40px;
      font-size: 0.875rem;
    }
    .avatar-xs {
      width: 28px;
      height: 28px;
      font-size: 0.7rem;
    }
    .sticky-top {
      position: sticky;
      top: 0;
      z-index: 1;
      background: var(--adm-surface-2) !important;
    }
    .cursor-pointer {
      cursor: pointer;
    }
    .agent-search-container {
      position: relative;
    }
    .agent-dropdown {
      position: absolute;
      top: 100%;
      left: 0;
      right: 0;
      background: white;
      border: 1px solid var(--adm-line);
      border-radius: 8px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.1);
      max-height: 300px;
      overflow-y: auto;
      z-index: 1000;
      margin-top: 4px;
    }
    .agent-dropdown .dropdown-item {
      padding: 0.5rem 0.75rem;
      border-bottom: 1px solid var(--adm-line);
    }
    .agent-dropdown .dropdown-item:last-child {
      border-bottom: none;
    }
    .agent-dropdown .dropdown-item:hover {
      background-color: var(--adm-surface-2);
    }
    .agent-dropdown .dropdown-item.active {
      background-color: #e0f2fe;
    }
    .payment-detail-box {
      background: white;
      border-radius: 8px;
      padding: 0.6rem 0.75rem;
      margin-top: 0.5rem;
    }
    /* Bank and wallet details: two facts per line. */
    .payment-detail-box:has(> .mb-2) {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(135px, 1fr));
      gap: 0.4rem 0.75rem;
    }
    .payment-detail-box:has(> .mb-2) > div { margin: 0 !important; min-width: 0; overflow-wrap: anywhere; }
    code {
      background: var(--adm-surface-3);
      padding: 0.25rem 0.5rem;
      border-radius: 4px;
      font-size: 0.875rem;
    }
    .btn-check:checked + .btn-outline-success {
      background-color: #198754;
      color: white;
    }
    .btn-check:checked + .btn-outline-primary {
      background-color: var(--adm-accent);
      color: white;
    }
    .btn-check:checked + .btn-outline-info {
      background-color: #0dcaf0;
      color: white;
    }
  `]
})
export class EarningsSettingsComponent implements OnInit {
  private deliveryService = inject(DeliveryService);

  breadcrumbItems: BreadcrumbItem[] = [
    { label: 'Dashboard', route: '/dashboard', icon: 'house' },
    { label: 'Delivery', route: '/delivery-management', icon: 'truck' },
    { label: 'Earnings', icon: 'currency-dollar' }
  ];

  loading = signal(true);
  saving = signal(false);
  processing = signal(false);
  historyLoading = signal(false);

  settings = signal<DeliveryEarningSetting | null>(null);
  agentEarnings = signal<AgentEarningsOverview[]>([]);
  earningsHistory = signal<DeliveryEarning[]>([]);

  settingsError = signal<string | null>(null);
  settingsSuccess = signal<string | null>(null);

  showPayModal = signal(false);
  showHistoryModal = signal(false);
  selectedAgent = signal<AgentEarningsOverview | null>(null);
  showAgentDropdown = signal(false);

  // Agent filter
  agentSearchTerm = '';
  selectedAgentFilter = signal<AgentEarningsOverview | null>(null);

  // Payment options
  paymentType: 'all' | 'partial' | 'selected' = 'all';
  partialAmount = 0;
  selectedEarningIds: string[] = [];
  paymentNotes = '';

  // Pagination
  pageIndex = 0;
  pageSize = 5;

  settingsForm: UpdateEarningSettingDto = {
    earningPerDelivery: 50,
    earningPerKm: 0,
    bonusForCOD: 10,
    minimumEarning: 30,
    maximumEarning: 200
  };

  // Computed: filtered agents for dropdown
  filteredAgentsList = computed(() => {
    const search = this.agentSearchTerm.toLowerCase();
    if (!search) return this.agentEarnings();
    return this.agentEarnings().filter(a =>
      a.agentName.toLowerCase().includes(search) ||
      a.email.toLowerCase().includes(search)
    );
  });

  // Computed: displayed agents (filtered by selected agent)
  displayedAgents = computed(() => {
    const selected = this.selectedAgentFilter();
    if (selected) {
      return this.agentEarnings().filter(a => a.agentId === selected.agentId);
    }
    return this.agentEarnings();
  });

  // Computed: pending earnings for selection in pay modal
  pendingEarningsForSelection = computed(() => {
    return this.earningsHistory().filter(e => !e.isPaid);
  });

  ngOnInit(): void {
    this.loadData();
    // Close dropdown when clicking outside
    document.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.agent-search-container')) {
        this.showAgentDropdown.set(false);
      }
    });
  }

  loadData(): void {
    this.loading.set(true);
    this.loadSettings();
    this.loadAgentEarnings();
  }

  loadSettings(): void {
    this.deliveryService.getEarningSettings().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.settings.set(response.data);
          this.settingsForm = {
            earningPerDelivery: response.data.earningPerDelivery,
            earningPerKm: response.data.earningPerKm,
            bonusForCOD: response.data.bonusForCOD,
            minimumEarning: response.data.minimumEarning,
            maximumEarning: response.data.maximumEarning
          };
        }
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Error loading settings:', err);
        this.loading.set(false);
      }
    });
  }

  loadAgentEarnings(): void {
    this.deliveryService.getAllAgentsEarnings().subscribe({
      next: (response) => {
        if (response.success) {
          this.agentEarnings.set(response.data || []);
        }
      },
      error: (err) => {
        console.error('Error loading agent earnings:', err);
      }
    });
  }

  saveSettings(): void {
    this.saving.set(true);
    this.settingsError.set(null);
    this.settingsSuccess.set(null);

    if (this.settingsForm.minimumEarning > this.settingsForm.maximumEarning) {
      this.settingsError.set('Minimum earning cannot be greater than maximum earning');
      this.saving.set(false);
      return;
    }

    this.deliveryService.updateEarningSettings(this.settingsForm).subscribe({
      next: (response) => {
        if (response.success) {
          this.settingsSuccess.set('Settings saved successfully!');
          setTimeout(() => this.settingsSuccess.set(null), 3000);
        }
        this.saving.set(false);
      },
      error: (err) => {
        this.settingsError.set(err.error?.message || 'Failed to save settings');
        this.saving.set(false);
      }
    });
  }

  paginatedAgents(): AgentEarningsOverview[] {
    const start = this.pageIndex * this.pageSize;
    return this.displayedAgents().slice(start, start + this.pageSize);
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
  }

  getTotalPendingPayouts(): number {
    return this.agentEarnings().reduce((sum, a) => sum + a.pendingEarnings, 0);
  }

  getTotalPaidOut(): number {
    return this.agentEarnings().reduce((sum, a) => sum + a.paidEarnings, 0);
  }

  getInitials(name: string): string {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }

  // Agent filter methods
  onAgentSearch(): void {
    this.showAgentDropdown.set(true);
  }

  selectAgentFilter(agent: AgentEarningsOverview | null): void {
    this.selectedAgentFilter.set(agent);
    this.agentSearchTerm = agent ? agent.agentName : '';
    this.showAgentDropdown.set(false);
    this.pageIndex = 0;
  }

  clearAgentFilter(): void {
    this.selectedAgentFilter.set(null);
    this.agentSearchTerm = '';
    this.pageIndex = 0;
  }

  // Pay modal methods
  openPayModal(agent: AgentEarningsOverview): void {
    this.selectedAgent.set(agent);
    this.paymentType = 'all';
    this.partialAmount = 0;
    this.selectedEarningIds = [];
    this.paymentNotes = '';
    this.showPayModal.set(true);

    // Load earnings for selection
    this.loadAgentEarningsForSelection(agent.agentId);
  }

  loadAgentEarningsForSelection(agentId: string): void {
    this.historyLoading.set(true);
    this.deliveryService.getAgentEarningsHistory(agentId).subscribe({
      next: (response) => {
        if (response.success) {
          this.earningsHistory.set(response.data || []);
        }
        this.historyLoading.set(false);
      },
      error: (err) => {
        console.error('Error loading earnings:', err);
        this.historyLoading.set(false);
      }
    });
  }

  closePayModal(): void {
    this.showPayModal.set(false);
    this.selectedAgent.set(null);
    this.earningsHistory.set([]);
  }

  onPaymentTypeChange(): void {
    if (this.paymentType === 'all') {
      this.partialAmount = 0;
      this.selectedEarningIds = [];
    } else if (this.paymentType === 'partial') {
      this.selectedEarningIds = [];
    } else if (this.paymentType === 'selected') {
      this.partialAmount = 0;
    }
  }

  // Earning selection methods
  isEarningSelected(id: string): boolean {
    return this.selectedEarningIds.includes(id);
  }

  toggleEarningSelection(id: string): void {
    const index = this.selectedEarningIds.indexOf(id);
    if (index > -1) {
      this.selectedEarningIds.splice(index, 1);
    } else {
      this.selectedEarningIds.push(id);
    }
  }

  allEarningsSelected(): boolean {
    const pending = this.pendingEarningsForSelection();
    return pending.length > 0 && this.selectedEarningIds.length === pending.length;
  }

  toggleAllEarnings(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    if (checked) {
      this.selectedEarningIds = this.pendingEarningsForSelection().map(e => e.id);
    } else {
      this.selectedEarningIds = [];
    }
  }

  getSelectedEarningsTotal(): number {
    return this.pendingEarningsForSelection()
      .filter(e => this.selectedEarningIds.includes(e.id))
      .reduce((sum, e) => sum + e.totalEarning, 0);
  }

  getPaymentAmount(): number {
    const agent = this.selectedAgent();
    if (!agent) return 0;

    if (this.paymentType === 'all') {
      return agent.pendingEarnings;
    } else if (this.paymentType === 'partial') {
      return Math.min(this.partialAmount || 0, agent.pendingEarnings);
    } else {
      return this.getSelectedEarningsTotal();
    }
  }

  canProcessPayment(): boolean {
    const amount = this.getPaymentAmount();
    if (amount <= 0) return false;

    if (this.paymentType === 'selected' && this.selectedEarningIds.length === 0) {
      return false;
    }

    return true;
  }

  processPayment(): void {
    const agent = this.selectedAgent();
    if (!agent) return;

    this.processing.set(true);

    const dto: MarkEarningsPaidDto = {
      agentId: agent.agentId,
      notes: this.paymentNotes || undefined
    };

    if (this.paymentType === 'partial') {
      dto.amount = this.partialAmount;
    } else if (this.paymentType === 'selected') {
      dto.earningIds = this.selectedEarningIds;
    }

    this.deliveryService.markEarningsAsPaid(dto).subscribe({
      next: (response) => {
        if (response.success) {
          this.closePayModal();
          this.loadAgentEarnings();
        }
        this.processing.set(false);
      },
      error: (err) => {
        console.error('Error processing payment:', err);
        this.processing.set(false);
      }
    });
  }

  copyToClipboard(text: string): void {
    navigator.clipboard.writeText(text).then(() => {
      // Could add a toast notification here
    });
  }

  viewAgentHistory(agent: AgentEarningsOverview): void {
    this.selectedAgent.set(agent);
    this.showHistoryModal.set(true);
    this.historyLoading.set(true);
    this.earningsHistory.set([]);

    this.deliveryService.getAgentEarningsHistory(agent.agentId).subscribe({
      next: (response) => {
        if (response.success) {
          this.earningsHistory.set(response.data || []);
        }
        this.historyLoading.set(false);
      },
      error: (err) => {
        console.error('Error loading history:', err);
        this.historyLoading.set(false);
      }
    });
  }

  closeHistoryModal(): void {
    this.showHistoryModal.set(false);
    this.earningsHistory.set([]);
  }
}
