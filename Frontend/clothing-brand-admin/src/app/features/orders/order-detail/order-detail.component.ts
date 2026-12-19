import { Component, OnInit, inject, signal, effect, untracked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { OrderService } from '../../../core/services/order.service';
import { DeliveryService } from '../../../core/services/delivery.service';
import { MenuAccessService } from '../../../core/services/menu-access.service';
import { OrderDto } from '../../../core/models';
import { DeliveryAgent } from '../../../core/models/delivery.model';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { BillPreviewComponent } from '../../../shared/bill/bill-preview.component';
import { LabelPreviewComponent } from '../../../shared/label/label-preview.component';
import { CounterSaleService } from '../../../core/services/counter-sale.service';
import { OrderBill } from '../../../core/models/counter-sale.model';
import { ProfitService } from '../../../core/services/profit.service';
import { OrderProfitDetail } from '../../../core/models/profit.model';

@Component({
  selector: 'app-order-detail',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    FormsModule,
    MatDialogModule,
    MatSnackBarModule,
    BillPreviewComponent,
    LabelPreviewComponent
  ],
  template: `
    <div class="container-fluid">
      <!-- Page Header -->
      <div class="d-flex align-items-center mb-4">
        <a routerLink="/orders" class="btn btn-link text-dark p-0 me-3">
          <i class="bi bi-arrow-left fs-5"></i>
        </a>
        <div class="flex-grow-1">
          <h1 class="h3 fw-bold text-dark mb-1">Order {{ order()?.orderNumber }}</h1>
          <p class="text-muted mb-0">{{ order()?.createdAt | date:'MMMM d, y h:mm a' }}</p>
        </div>
        @if (order()) {
          <div class="d-flex flex-wrap align-items-center gap-2 justify-content-end">
            @if (order()!.source === 'Store') {
              <span class="badge bg-info-subtle text-info-emphasis border border-info-subtle fs-6 px-3 py-2"><i class="bi bi-shop-window me-1"></i>Store sale</span>
            } @else {
              <span class="badge bg-light text-secondary border fs-6 px-3 py-2"><i class="bi bi-globe2 me-1"></i>Online</span>
            }
            <span class="status-badge fs-6 px-3 py-2" [class]="getStatusClass(order()!.status)">
              {{ order()!.status }}
            </span>
            <button type="button" class="btn btn-outline-primary" (click)="openBill()" [disabled]="billBusy()">
              <i class="bi bi-printer me-1"></i>{{ billBusy() ? 'Opening…' : 'Print bill' }}</button>
            <!-- A courier label only makes sense for an order that is sent; a store sale is handed over. -->
            @if (order()!.source !== 'Store' && order()!.status !== 'Cancelled') {
              <button type="button" class="btn btn-outline-primary" (click)="openLabel()" [disabled]="billBusy()">
                <i class="bi bi-tag me-1"></i>Print label</button>
            }
          </div>
        }
      </div>
      @if (bill(); as b) { <app-bill-preview [bill]="b" (closed)="bill.set(null)" /> }
      @if (label(); as l) { <app-label-preview [bills]="[l]" (closed)="label.set(null)" /> }

      @if (loading()) {
        <div class="d-flex justify-content-center align-items-center py-5">
          <div class="spinner-border text-primary" role="status">
            <span class="visually-hidden">Loading...</span>
          </div>
        </div>
      } @else if (order()) {
        <div class="row g-4">
          <!-- Main Content -->
          <div class="col-lg-8">
            <!-- Order Items -->
            <div class="card border-0 shadow-sm mb-4">
              <div class="card-header bg-white border-bottom">
                <h5 class="mb-0 fw-semibold">
                  <i class="bi bi-bag me-2 text-primary"></i>
                  Order Items
                </h5>
              </div>
              <div class="card-body p-0">
                <div class="list-group list-group-flush">
                  @for (item of order()!.items; track item.id) {
                    <div class="list-group-item d-flex align-items-center gap-3 p-3">
                      @if (item.productImage) {
                        <img [src]="item.productImage"
                             [alt]="item.productName"
                             class="rounded"
                             style="width: 64px; height: 64px; object-fit: cover;">
                      } @else {
                        <div class="bg-light rounded d-flex align-items-center justify-content-center"
                             style="width: 64px; height: 64px;">
                          <i class="bi bi-image text-muted fs-4"></i>
                        </div>
                      }
                      <div class="flex-grow-1">
                        <p class="fw-medium mb-1">{{ item.productName }}</p>
                        <small class="text-muted d-block">SKU: {{ item.productSku }}</small>
                        @if (item.size || item.color) {
                          <small class="text-muted d-block">
                            @if (item.size) { <span>Size: <span class="fw-medium">{{ item.size }}</span></span> }
                            @if (item.size && item.color) { <span> | </span> }
                            @if (item.color) { <span>Color: <span class="fw-medium">{{ item.color }}</span></span> }
                          </small>
                        }
                      </div>
                      <div class="text-end">
                        <p class="mb-1">{{ item.unitPrice | currency:'INR' }} x {{ item.quantity }}</p>
                        <p class="fw-bold text-primary mb-0">{{ item.totalPrice | currency:'INR' }}</p>
                      </div>
                    </div>
                  }
                </div>
              </div>
            </div>

            <!-- Order Status Timeline -->
            @if (order()!.status !== 'Cancelled') {
              <div class="card border-0 shadow-sm mb-4">
                <div class="card-header bg-white border-bottom">
                  <h5 class="mb-0 fw-semibold">
                    <i class="bi bi-clock-history me-2 text-primary"></i>
                    Status Timeline
                  </h5>
                </div>
                <div class="card-body">
                  <div class="timeline-wrapper">
                    @for (step of stepsFor(); track step.status) {
                      <div class="timeline-item"
                           [class.completed]="isStepCompleted(step.status)"
                           [class.active]="order()!.status === step.status">
                        <div class="timeline-icon">
                          @if (isStepCompleted(step.status)) {
                            <i class="bi bi-check"></i>
                          } @else {
                            <i [class]="step.icon"></i>
                          }
                        </div>
                        <div class="timeline-content">
                          <p class="timeline-title mb-0">{{ step.title }}</p>
                          @if (getStepTimestamp(step.status)) {
                            <small class="text-success">{{ getStepTimestamp(step.status) | date:'MMM d, y h:mm a' }}</small>
                          } @else {
                            <small class="text-muted">{{ step.description }}</small>
                          }
                        </div>
                      </div>
                    }
                  </div>
                </div>
              </div>
            } @else {
              <div class="card border-0 shadow-sm mb-4 border-danger">
                <div class="card-body text-center py-4">
                  <i class="bi bi-x-circle text-danger fs-1 mb-2"></i>
                  <h5 class="text-danger">Order Cancelled</h5>
                  @if (order()!.cancelledAt) {
                    <p class="text-muted mb-0">Cancelled on {{ order()!.cancelledAt | date:'MMM d, y h:mm a' }}</p>
                  }
                </div>
              </div>
            }

            @if (order()!.source === 'Store') {
            <div class="card border-0 shadow-sm">
              <div class="card-header bg-white border-bottom">
                <h5 class="mb-0 fw-semibold"><i class="bi bi-shop-window me-2 text-primary"></i>Bought at the store</h5>
              </div>
              <div class="card-body">
                <p class="fw-medium mb-1">{{ order()!.shippingAddress.fullName }}</p>
                @if (order()!.shippingAddress.phone) { <p class="text-muted mb-1"><i class="bi bi-telephone me-2"></i>{{ order()!.shippingAddress.phone }}</p> }
                @if (order()!.customerEmail) { <p class="text-muted mb-1"><i class="bi bi-envelope me-2"></i>{{ order()!.customerEmail }}</p> }
                <p class="text-muted mb-0 small">Billed at the counter and handed over, so there is nothing to ship.</p>
              </div>
            </div>
            } @else {
            <!-- Shipping Address -->
            <div class="card border-0 shadow-sm">
              <div class="card-header bg-white border-bottom">
                <h5 class="mb-0 fw-semibold">
                  <i class="bi bi-geo-alt me-2 text-primary"></i>
                  Shipping Address
                </h5>
              </div>
              <div class="card-body">
                <p class="fw-medium mb-1">{{ order()!.shippingAddress.fullName }}</p>
                <p class="text-muted mb-1">{{ order()!.shippingAddress.addressLine1 }}</p>
                @if (order()!.shippingAddress.addressLine2) {
                  <p class="text-muted mb-1">{{ order()!.shippingAddress.addressLine2 }}</p>
                }
                <p class="text-muted mb-1">
                  {{ order()!.shippingAddress.city }}, {{ order()!.shippingAddress.state }} {{ order()!.shippingAddress.postalCode }}
                </p>
                <p class="text-muted mb-2">{{ order()!.shippingAddress.country }}</p>
                <p class="text-muted mb-0">
                  <i class="bi bi-telephone me-2"></i>{{ order()!.shippingAddress.phone }}
                </p>
              </div>
            </div>
            }
          </div>

          <!-- Sidebar -->
          <div class="col-lg-4">
            <!-- Order Summary -->
            <div class="card border-0 shadow-sm mb-4">
              <div class="card-header bg-white border-bottom">
                <h5 class="mb-0 fw-semibold">
                  <i class="bi bi-receipt me-2 text-primary"></i>
                  Order Summary
                </h5>
              </div>
              <div class="card-body">
                <div class="d-flex justify-content-between mb-2">
                  <span class="text-muted">Subtotal</span>
                  <span>{{ order()!.subtotal | currency:'INR' }}</span>
                </div>
                <div class="d-flex justify-content-between mb-2">
                  <span class="text-muted">Tax</span>
                  <span>{{ order()!.taxAmount | currency:'INR' }}</span>
                </div>
                <div class="d-flex justify-content-between mb-2">
                  <span class="text-muted">Shipping</span>
                  <span>{{ order()!.shippingAmount === 0 ? 'Free' : (order()!.shippingAmount | currency:'INR') }}</span>
                </div>
                @if (order()!.discountAmount > 0) {
                  <div class="d-flex justify-content-between mb-2 text-success">
                    <span>Discount</span>
                    <span>-{{ order()!.discountAmount | currency:'INR' }}</span>
                  </div>
                }
                <hr>
                <div class="d-flex justify-content-between">
                  <span class="fw-bold fs-5">Total</span>
                  <span class="fw-bold fs-5 text-primary">{{ order()!.totalAmount | currency:'INR' }}</span>
                </div>
              </div>
            </div>

            <!-- Profit (cost prices are only ever shown to admins) -->
            @if (profit(); as pf) {
              <div class="card border-0 shadow-sm mb-4">
                <div class="card-header bg-white border-bottom d-flex align-items-center justify-content-between">
                  <h5 class="mb-0 fw-semibold"><i class="bi bi-graph-up-arrow me-2 text-primary"></i>Profit on this order</h5>
                  <a [routerLink]="['/reports']" [queryParams]="{ tab: 'profit' }" class="small">All profit</a>
                </div>
                <div class="card-body">
                  <div class="d-flex justify-content-between mb-2"><span class="text-muted">Sales, before GST</span><span>{{ pf.netSales | currency:'INR' }}</span></div>
                  <div class="d-flex justify-content-between mb-2"><span class="text-muted">Cost of goods</span>
                    <span>{{ pf.unitsWithoutCost ? 'Not known' : (pf.cost | currency:'INR') }}</span></div>
                  <hr>
                  <div class="d-flex justify-content-between align-items-baseline">
                    <span class="fw-bold">Profit</span>
                    @if (pf.unitsWithoutCost) { <span class="text-muted">—</span> }
                    @else {
                      <span class="fw-bold fs-5" [class.text-success]="pf.profit >= 0" [class.text-danger]="pf.profit < 0">{{ pf.profit < 0 ? '−' : '' }}{{ abs(pf.profit) | currency:'INR' }}
                        @if (pf.netSales > 0) { <small class="fw-semibold ms-1">({{ marginOf(pf) }}%)</small> }</span>
                    }
                  </div>
                  @if (pf.lines.length > 1 && !pf.unitsWithoutCost) {
                    <ul class="list-unstyled small text-muted mt-2 mb-0">
                      @for (l of pf.lines; track $index) {
                        <li class="d-flex justify-content-between"><span>{{ l.product }}{{ l.pack ? ' · ' + l.pack : '' }} × {{ l.quantity }}</span>
                          <span [class.text-danger]="(l.profit ?? 0) < 0">{{ (l.profit ?? 0) < 0 ? '−' : '' }}{{ abs(l.profit ?? 0) | currency:'INR' }}</span></li>
                      }
                    </ul>
                  }
                  @if (pf.unitsWithoutCost) {
                    <p class="small text-warning-emphasis mt-2 mb-0"><i class="bi bi-exclamation-triangle me-1"></i>{{ pf.unitsWithoutCost }} item{{ pf.unitsWithoutCost === 1 ? ' has' : 's have' }} no cost price.
                      Enter it in Reports → Profit → Cost prices.</p>
                  }
                  @if (!pf.counted) { <p class="small text-muted mt-2 mb-0"><i class="bi bi-info-circle me-1"></i>Not counted in profit reports until it is paid or delivered.</p> }
                  @if (pf.returns) { <p class="small text-muted mt-2 mb-0">{{ pf.returns | currency:'INR' }} was refunded for returned items; their cost stays a cost.</p> }
                </div>
              </div>
            }

            <!-- Payment Info -->
            <div class="card border-0 shadow-sm mb-4">
              <div class="card-header bg-white border-bottom">
                <h5 class="mb-0 fw-semibold">
                  <i class="bi bi-credit-card me-2 text-primary"></i>
                  Payment Information
                </h5>
              </div>
              <div class="card-body">
                <div class="d-flex justify-content-between mb-2">
                  <span class="text-muted">Method</span>
                  <span class="fw-medium">
                    @if (order()!.paymentMethod === 'COD') {
                      <i class="bi bi-cash-stack me-1 text-success"></i>
                    } @else {
                      <i class="bi bi-credit-card me-1 text-primary"></i>
                    }
                    {{ formatPaymentMethod(order()!.paymentMethod) }}
                  </span>
                </div>
                <div class="d-flex justify-content-between align-items-center">
                  <span class="text-muted">Status</span>
                  <span class="status-badge" [class]="getPaymentStatusClass(order()!.paymentStatus)">
                    {{ order()!.paymentStatus }}
                  </span>
                </div>

                @if (canMarkPaymentReceived()) {
                  <button class="btn btn-success w-100 mt-3" [disabled]="markingPaid" (click)="markPaymentReceived()">
                    @if (markingPaid) {
                      <span class="spinner-border spinner-border-sm me-2"></span>
                    } @else {
                      <i class="bi bi-cash-coin me-2"></i>
                    }
                    Mark Payment Received
                  </button>
                  <small class="text-muted d-block mt-2">Order is delivered — record payment (e.g. COD cash) as received.</small>
                }
              </div>
            </div>

            <!-- Customer Info -->
            <div class="card border-0 shadow-sm mb-4">
              <div class="card-header bg-white border-bottom">
                <h5 class="mb-0 fw-semibold">
                  <i class="bi bi-person me-2 text-primary"></i>
                  Customer
                </h5>
              </div>
              <div class="card-body">
                <p class="fw-medium mb-1">{{ order()!.customerName || 'Guest Customer' }}</p>
                @if (order()!.customerEmail) {
                  <p class="text-muted mb-0">
                    <i class="bi bi-envelope me-2"></i>{{ order()!.customerEmail }}
                  </p>
                }
              </div>
            </div>

            <!-- Update Status -->
            <div class="card border-0 shadow-sm">
              <div class="card-header bg-white border-bottom">
                <h5 class="mb-0 fw-semibold">
                  <i class="bi bi-arrow-repeat me-2 text-primary"></i>
                  Update Status
                </h5>
              </div>
              <div class="card-body">
                <div class="mb-3">
                  <label class="form-label fw-medium">Order Status</label>
                  <select class="form-select" [(ngModel)]="newStatus">
                    @for (status of orderStatuses; track status) {
                      <option [value]="status">{{ status }}</option>
                    }
                  </select>
                </div>
                <button class="btn btn-primary w-100"
                        [disabled]="!newStatus || newStatus === order()!.status || updating"
                        (click)="updateStatus()">
                  @if (updating) {
                    <span class="spinner-border spinner-border-sm me-2" role="status"></span>
                  }
                  Update Status
                </button>

                @if (order()!.status !== 'Cancelled' && order()!.status !== 'Delivered') {
                  <button class="btn btn-outline-danger w-100 mt-3"
                          (click)="confirmCancel()">
                    <i class="bi bi-x-circle me-2"></i>Cancel Order
                  </button>
                }
              </div>
            </div>

            <!-- Delivery Assignment (Optional) -->
            @if (isDeliveryEnabled() && canAssignDelivery()) {
              <div class="card border-0 shadow-sm mt-4">
                <div class="card-header bg-white border-bottom">
                  <h5 class="mb-0 fw-semibold">
                    <i class="bi bi-truck me-2 text-primary"></i>
                    Delivery Assignment
                  </h5>
                </div>
                <div class="card-body">
                  @if (order()!.deliveryAgentId) {
                    <div class="alert alert-success mb-3">
                      <i class="bi bi-check-circle me-2"></i>
                      Assigned to delivery agent
                    </div>
                    <a routerLink="/delivery-management/overview" class="btn btn-outline-primary w-100">
                      <i class="bi bi-eye me-2"></i>View in Delivery Management
                    </a>
                  } @else {
                    <p class="text-muted small mb-3">
                      Optionally assign this order to a delivery agent for tracking.
                    </p>
                    <div class="mb-3">
                      <label class="form-label fw-medium">Select Agent</label>
                      <select class="form-select" [(ngModel)]="selectedAgentId">
                        <option value="">Choose agent...</option>
                        @for (agent of availableAgents(); track agent.id) {
                          <option [value]="agent.id">
                            {{ agent.fullName }} ({{ agent.activeDeliveries }} active)
                          </option>
                        }
                      </select>
                    </div>
                    <button class="btn btn-primary w-100"
                            [disabled]="!selectedAgentId || assigning"
                            (click)="assignToDelivery()">
                      @if (assigning) {
                        <span class="spinner-border spinner-border-sm me-2"></span>
                      }
                      <i class="bi bi-person-plus me-2"></i>Assign to Agent
                    </button>
                    <p class="text-muted small mt-2 mb-0 text-center">
                      <i class="bi bi-info-circle me-1"></i>
                      Skip this if you handle delivery yourself
                    </p>
                  }
                </div>
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .card-header {
      padding: 1rem 1.25rem;
    }

    /* Timeline styles */
    .timeline-wrapper {
      position: relative;
    }

    .timeline-item {
      display: flex;
      gap: 1rem;
      padding-bottom: 1.5rem;
      position: relative;
    }

    .timeline-item:last-child {
      padding-bottom: 0;
    }

    .timeline-item::before {
      content: '';
      position: absolute;
      left: 17px;
      top: 36px;
      bottom: 0;
      width: 2px;
      background: #e2e8f0;
    }

    .timeline-item:last-child::before {
      display: none;
    }

    .timeline-item.completed::before {
      background: #10b981;
    }

    .timeline-icon {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #f1f5f9;
      color: var(--adm-faint);
      flex-shrink: 0;
      position: relative;
      z-index: 1;
    }

    .timeline-item.completed .timeline-icon {
      background: #10b981;
      color: white;
    }

    .timeline-item.active .timeline-icon {
      background: var(--adm-accent);
      color: white;
      box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.2);
    }

    .timeline-content {
      padding-top: 0.25rem;
    }

    .timeline-title {
      font-weight: 600;
      color: var(--adm-ink);
    }

    .timeline-item.active .timeline-title {
      color: var(--adm-accent);
    }
  `]
})
export class OrderDetailComponent implements OnInit {
  private orderService = inject(OrderService);
  private deliveryService = inject(DeliveryService);
  private menuAccessService = inject(MenuAccessService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);
  private counterSales = inject(CounterSaleService);
  private profitApi = inject(ProfitService);
  readonly profit = signal<OrderProfitDetail | null>(null);
  abs = Math.abs;
  marginOf(p: OrderProfitDetail): number { return Math.round((p.profit / p.netSales) * 1000) / 10; }
  readonly bill = signal<OrderBill | null>(null);
  readonly billBusy = signal(false);

  /** The printable bill of this order: A4 or receipt printer. */
  readonly label = signal<OrderBill | null>(null);

  /** The courier label of this order: 4×6 label printer or A4. */
  openLabel(): void {
    const id = this.order()?.id;
    if (!id) return;
    this.billBusy.set(true);
    this.counterSales.bill(id).subscribe({
      next: b => { this.billBusy.set(false); this.label.set(b); },
      error: e => {
        this.billBusy.set(false);
        this.snackBar.open(e?.error?.message || e?.message || 'Could not open the label.', 'Close', { duration: 5000 });
      }
    });
  }

  openBill(): void {
    const id = this.order()?.id;
    if (!id) return;
    this.billBusy.set(true);
    this.counterSales.bill(id).subscribe({
      next: b => { this.billBusy.set(false); this.bill.set(b); },
      error: e => {
        this.billBusy.set(false);
        this.snackBar.open(e?.error?.message || e?.message || 'Could not open the bill.', 'Close', { duration: 5000 });
      }
    });
  }

  loading = signal(true);
  order = signal<OrderDto | null>(null);
  availableAgents = signal<DeliveryAgent[]>([]);
  // The permissions arrive after this page when it is opened directly or refreshed, so wait for them.
  private readonly agentsWhenAllowed = effect(() => {
    if (this.isDeliveryEnabled()) untracked(() => this.loadAvailableAgents());
  });
  newStatus = '';
  updating = false;
  markingPaid = false;
  selectedAgentId = '';
  assigning = false;

  orderStatuses = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

  statusSteps = [
    { status: 'Pending', title: 'Order Placed', description: 'Awaiting confirmation', icon: 'bi bi-cart-check' },
    { status: 'Confirmed', title: 'Confirmed', description: 'Order confirmed', icon: 'bi bi-check-circle' },
    { status: 'Processing', title: 'Processing', description: 'Being prepared', icon: 'bi bi-gear' },
    { status: 'Shipped', title: 'Shipped', description: 'On the way', icon: 'bi bi-truck' },
    { status: 'Delivered', title: 'Delivered', description: 'Package delivered', icon: 'bi bi-house-check' }
  ];

  /** A sale at the counter is billed and handed over at once: nothing is shipped. */
  private readonly storeSteps = [
    { status: 'Pending', title: 'Billed at the store', description: 'Sold at the counter', icon: 'bi bi-shop-window' },
    { status: 'Delivered', title: 'Handed to the customer', description: 'Taken away at the store', icon: 'bi bi-bag-check' }
  ];

  stepsFor() {
    return this.order()?.source === 'Store' ? this.storeSteps : this.statusSteps;
  }

  ngOnInit(): void {
    const orderId = this.route.snapshot.paramMap.get('id');
    if (orderId) {
      this.loadOrder(orderId);
    }

  }

  // Check if delivery module is enabled (based on menu access)
  isDeliveryEnabled(): boolean {
    return this.menuAccessService.hasMenuAccess('delivery-management');
  }

  loadAvailableAgents(): void {
    this.deliveryService.getAvailableAgents().subscribe({
      next: (response) => {
        if (response.success) {
          this.availableAgents.set(response.data);
        }
      }
    });
  }

  canAssignDelivery(): boolean {
    const order = this.order();
    if (!order) return false;
    // Can assign if order is Processing, Confirmed, or Shipped (not yet delivered or cancelled)
    return ['Processing', 'Confirmed', 'Shipped'].includes(order.status);
  }

  assignToDelivery(): void {
    const order = this.order();
    if (!order || !this.selectedAgentId) return;

    this.assigning = true;
    this.deliveryService.createAssignment({
      orderId: order.id,
      deliveryAgentId: this.selectedAgentId,
      priority: 'Normal'
    }).subscribe({
      next: (response) => {
        if (response.success) {
          this.snackBar.open('Order assigned to delivery agent', 'Close', {
            duration: 3000,
            horizontalPosition: 'end',
            verticalPosition: 'top'
          });
          // Reload order to get updated delivery info
          this.loadOrder(order.id);
        }
        this.assigning = false;
      },
      error: (error) => {
        this.snackBar.open(error.error?.message || 'Failed to assign delivery', 'Close', {
          duration: 5000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
        this.assigning = false;
      }
    });
  }

  loadOrder(id: string): void {
    this.orderService.getById(id).subscribe({
      next: (response) => {
        if (response.success) {
          this.order.set(response.data);
          this.newStatus = response.data.status;
          // Hidden if it cannot be worked out (e.g. the database script has not been run yet).
          this.profitApi.order(id).subscribe({ next: p => this.profit.set(p), error: () => this.profit.set(null) });
        }
        this.loading.set(false);
      },
      error: () => {
        // Mock order for demo
        const mockOrder: OrderDto = {
          id: '1',
          orderNumber: 'ORD-2024-001',
          userId: 'u1',
          customerName: 'John Doe',
          customerEmail: 'john.doe@example.com',
          status: 'Pending',
          subtotal: 189.97,
          taxAmount: 15.20,
          shippingAmount: 5.99,
          discountAmount: 10.00,
          totalAmount: 201.16,
          paymentMethod: 'Credit Card',
          paymentStatus: 'Paid',
          shippingAddress: {
            fullName: 'John Doe',
            phone: '+1 (555) 123-4567',
            addressLine1: '123 Main Street',
            addressLine2: 'Apt 4B',
            city: 'New York',
            state: 'NY',
            postalCode: '10001',
            country: 'United States'
          },
          items: [
            { id: '1', orderId: '1', productId: 'p1', productName: 'Classic White T-Shirt', productSku: 'TSH-001', quantity: 2, unitPrice: 29.99, totalPrice: 59.98 },
            { id: '2', orderId: '1', productId: 'p2', productName: 'Slim Fit Blue Jeans', productSku: 'JNS-001', quantity: 1, unitPrice: 59.99, totalPrice: 59.99 },
            { id: '3', orderId: '1', productId: 'p3', productName: 'Winter Bomber Jacket', productSku: 'JKT-001', quantity: 1, unitPrice: 70.00, totalPrice: 70.00 }
          ],
          createdAt: new Date().toISOString()
        };
        this.order.set(mockOrder);
        this.newStatus = mockOrder.status;
        this.loading.set(false);
      }
    });
  }

  canMarkPaymentReceived(): boolean {
    const o = this.order();
    if (!o) return false;
    const ps = (o.paymentStatus || '').toLowerCase();
    return o.status === 'Delivered' && ps !== 'paid' && ps !== 'refunded';
  }

  markPaymentReceived(): void {
    const o = this.order();
    if (!o) return;
    this.markingPaid = true;
    this.orderService.markPaymentReceived(o.id).subscribe({
      next: (res) => {
        this.markingPaid = false;
        if (res.success) {
          this.order.set({ ...o, paymentStatus: 'Paid' });
          this.snackBar.open('Payment marked as received', 'Close', { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' });
        } else {
          this.snackBar.open(res.message || 'Could not update payment', 'Close', { duration: 5000, horizontalPosition: 'end', verticalPosition: 'top' });
        }
      },
      error: (err) => {
        this.markingPaid = false;
        this.snackBar.open(err?.error?.message || 'Could not update payment', 'Close', { duration: 5000, horizontalPosition: 'end', verticalPosition: 'top' });
      }
    });
  }

  updateStatus(): void {
    if (!this.order() || !this.newStatus) return;

    this.updating = true;
    this.orderService.updateStatus(this.order()!.id, { OrderStatus: this.newStatus }).subscribe({
      next: () => {
        const updatedOrder = { ...this.order()!, status: this.newStatus };
        this.order.set(updatedOrder);
        this.snackBar.open('Order status updated successfully', 'Close', {
          duration: 3000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
        this.updating = false;
      },
      error: (error) => {
        this.snackBar.open(error.message || 'Failed to update status', 'Close', {
          duration: 5000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
        this.updating = false;
      }
    });
  }

  confirmCancel(): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: {
        title: 'Cancel Order',
        message: 'Are you sure you want to cancel this order? The customer will be notified and stock will be restored.',
        confirmText: 'Cancel Order',
        cancelText: 'Keep Order',
        confirmColor: 'warn'
      }
    });

    dialogRef.afterClosed().subscribe(confirmed => {
      if (confirmed) {
        this.cancelOrder();
      }
    });
  }

  private cancelOrder(): void {
    if (!this.order()) return;

    this.updating = true;
    this.orderService.cancelOrder(this.order()!.id).subscribe({
      next: () => {
        const updatedOrder = { ...this.order()!, status: 'Cancelled' };
        this.order.set(updatedOrder);
        this.newStatus = 'Cancelled';
        this.snackBar.open('Order cancelled successfully', 'Close', {
          duration: 3000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
        this.updating = false;
      },
      error: (error) => {
        this.snackBar.open(error.message || 'Failed to cancel order', 'Close', {
          duration: 5000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
        this.updating = false;
      }
    });
  }

  getStatusClass(status: string): string {
    const classes: Record<string, string> = {
      'Pending': 'status-pending',
      'Confirmed': 'status-confirmed',
      'Processing': 'status-confirmed',
      'Shipped': 'status-shipped',
      'Delivered': 'status-delivered',
      'Cancelled': 'status-cancelled'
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

  formatPaymentMethod(method: string): string {
    const methods: Record<string, string> = {
      'COD': 'Cash on Delivery',
      'Card': 'Credit/Debit Card',
      'UPI': 'UPI Payment',
      'NetBanking': 'Net Banking',
      'credit_card': 'Credit Card',
      'debit_card': 'Debit Card',
      'paypal': 'PayPal'
    };
    return methods[method] || method;
  }

  isStepCompleted(stepStatus: string): boolean {
    const currentStatus = this.order()?.status;
    const statusOrder = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'];
    const currentIndex = statusOrder.indexOf(currentStatus || '');
    const stepIndex = statusOrder.indexOf(stepStatus);
    return currentIndex > stepIndex;
  }

  getStepTimestamp(stepStatus: string): string | null {
    const order = this.order();
    if (!order) return null;

    // Map step status to the corresponding timestamp field
    const timestampMap: Record<string, string | undefined> = {
      'Pending': order.createdAt,
      'Confirmed': order.confirmedAt,
      'Processing': order.processingAt,
      'Shipped': order.shippedAt,
      'Delivered': order.deliveredAt
    };

    const timestamp = timestampMap[stepStatus];

    // Only return timestamp if the step is completed or active
    if (timestamp && (this.isStepCompleted(stepStatus) || order.status === stepStatus)) {
      return timestamp;
    }

    return null;
  }
}
