import { A11yModule } from '@angular/cdk/a11y';
import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { OrderDto, ReturnEligibility, ReturnEligibleItem, ReturnRequest } from '../../../core/models';
import { OrderService } from '../../../core/services/order.service';
import { ReturnService } from '../../../core/services/return.service';
import { ThemeService } from '../../../core/services/theme.service';
import { OrderBodyComponent } from '../../../shared/shop/order-body.component';
import { STATUS_WORDS } from '../../../shared/shop/order-steps.component';
import { RupeePipe } from '../../../shared/shop/rupee.pipe';
import { InvoiceComponent } from './invoice.component';

@Component({
  selector: 'app-order-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [A11yModule, DatePipe, FormsModule, RouterLink, InvoiceComponent, OrderBodyComponent, RupeePipe],
  host: { '[class.invoicing]': 'invoiceOpen()' },
  template: `
    <div class="sh-wrap sh-page page">
      <nav class="sh-crumbs" aria-label="Breadcrumb">
        <a routerLink="/shop/account">Account</a><a routerLink="/shop/orders">Orders</a><span aria-current="page">{{ order()?.orderNumber || 'Order' }}</span>
      </nav>

      @if (order(); as o) {
        <header>
          <div>
            <h1 class="sh-h1">{{ words[o.status] || o.status }}</h1>
            <p class="sh-lead">{{ o.orderNumber }}, placed {{ o.createdAt | date: 'd MMMM y' }}</p>
          </div>
          <div class="acts">
            <button type="button" class="sh-btn sh-btn--line sh-btn--sm" (click)="invoiceOpen.set(true)"><i class="bi bi-receipt" aria-hidden="true"></i> Invoice</button>
            <button type="button" class="sh-btn sh-btn--line sh-btn--sm" (click)="helpOpen.set(true)"><i class="bi bi-chat-dots" aria-hidden="true"></i> Get help</button>
            @if (eligibility()?.isEligible) { <button type="button" class="sh-btn sh-btn--line sh-btn--sm" (click)="openReturn()"><i class="bi bi-arrow-return-left" aria-hidden="true"></i> Return items</button> }
            @if (o.status === 'Pending' || o.status === 'Confirmed') { <button type="button" class="sh-btn sh-btn--bad sh-btn--sm" [disabled]="cancelling()" (click)="cancel(o)">Cancel order</button> }
          </div>
        </header>

        <app-order-body [order]="o">
          @if (returns().length) {
            <section class="sh-panel">
              <h2 class="sh-h3">Returns</h2>
              @for (r of returns(); track r.id) {
                <div class="return">
                  <p><strong>{{ r.returnNumber }}</strong><span class="sh-status" [class]="r.status.toLowerCase()">{{ r.status }}</span></p>
                  <p class="sh-muted">{{ r.items.length }} {{ r.items.length === 1 ? 'item' : 'items' }}, refund {{ r.refundAmount | rupee }}, asked {{ r.createdAt | date: 'd MMM y' }}</p>
                  @if (r.pickupScheduledDate) { <p>We will collect it on {{ r.pickupScheduledDate | date: 'd MMM y' }}.</p> }
                  @if (r.adminNotes) { <p>{{ r.adminNotes }}</p> }
                </div>
              }
            </section>
          }
        </app-order-body>
      } @else if (error()) {
        <div class="sh-empty"><i class="bi bi-receipt-cutoff" aria-hidden="true"></i><h1 class="sh-h2">We could not open this order</h1><p>{{ error() }}</p><a class="sh-btn" routerLink="/shop/orders">All my orders</a></div>
      } @else {
        <div class="sh-stack"><div class="sh-skel" style="height: 90px; max-width: 480px"></div><div class="sh-skel" style="height: 150px"></div><div class="sh-skel" style="height: 320px"></div></div>
      }
    </div>

    @if (invoiceOpen() && order()) {
      <div class="sh-scrim" (click)="invoiceOpen.set(false)" (keydown.escape)="invoiceOpen.set(false)">
        <div class="sh-sheet sh-sheet--wide sh-paper" role="dialog" aria-modal="true" aria-label="Invoice" cdkTrapFocus cdkTrapFocusAutoCapture (click)="$event.stopPropagation()">
          <header class="noprint">
            <button type="button" class="sh-btn sh-btn--sm" (click)="print()"><i class="bi bi-printer" aria-hidden="true"></i> Print or save as PDF</button>
            <button type="button" class="sh-icon" (click)="invoiceOpen.set(false)" aria-label="Close"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
          </header>
          <app-invoice [order]="order()!" />
        </div>
      </div>
    }

    @if (helpOpen()) {
      <div class="sh-scrim" (click)="helpOpen.set(false)" (keydown.escape)="helpOpen.set(false)">
        <div class="sh-sheet" role="dialog" aria-modal="true" aria-labelledby="help-title" cdkTrapFocus cdkTrapFocusAutoCapture (click)="$event.stopPropagation()">
          <header><h2 id="help-title" class="sh-h3">Get help with this order</h2><button type="button" class="sh-icon" (click)="helpOpen.set(false)" aria-label="Close"><i class="bi bi-x-lg" aria-hidden="true"></i></button></header>
          <div class="help">
            @if (info()?.supportPhone; as phone) { <a [href]="'tel:' + phone"><i class="bi bi-telephone" aria-hidden="true"></i><span><strong>Call us</strong>{{ phone }}</span></a> }
            @if (whatsapp(); as link) { <a [href]="link" target="_blank" rel="noopener"><i class="bi bi-whatsapp" aria-hidden="true"></i><span><strong>WhatsApp</strong>Your order number is filled in</span></a> }
            @if (info()?.supportEmail; as email) { <a [href]="'mailto:' + email + '?subject=Order ' + order()?.orderNumber"><i class="bi bi-envelope" aria-hidden="true"></i><span><strong>Email us</strong>{{ email }}</span></a> }
            <a routerLink="/shop/contact"><i class="bi bi-chat-left-text" aria-hidden="true"></i><span><strong>Send a message</strong>We reply by email</span></a>
          </div>
        </div>
      </div>
    }

    @if (returnOpen()) {
      <div class="sh-scrim" (click)="returnOpen.set(false)" (keydown.escape)="returnOpen.set(false)">
        <div class="sh-sheet sh-form" role="dialog" aria-modal="true" aria-labelledby="return-title" cdkTrapFocus cdkTrapFocusAutoCapture (click)="$event.stopPropagation()">
          <header><h2 id="return-title" class="sh-h3">What would you like to return?</h2><button type="button" class="sh-icon" (click)="returnOpen.set(false)" aria-label="Close"><i class="bi bi-x-lg" aria-hidden="true"></i></button></header>
          <p class="sh-muted">Returns are open for {{ eligibility()?.returnWindowDays }} days after delivery.</p>
          <div>
            @for (item of returnable(); track item.orderItemId) {
              <div class="pick">
                <label class="sh-check">
                  <input type="checkbox" [checked]="!!picked()[item.orderItemId]" (change)="pick(item, picked()[item.orderItemId] ? 0 : 1)">
                  @if (item.productImage) { <img [src]="item.productImage" alt=""> }
                  <span><strong>{{ item.productName }}</strong><small>{{ item.size ? item.size + ', ' : '' }}{{ item.unitPrice | rupee }}</small></span>
                </label>
                @if (picked()[item.orderItemId]; as n) {
                  <span class="sh-qty">
                    <button type="button" (click)="pick(item, n - 1)" aria-label="One less"><i class="bi bi-dash" aria-hidden="true"></i></button><output>{{ n }}</output>
                    <button type="button" [disabled]="n >= item.returnableQuantity" (click)="pick(item, n + 1)" aria-label="One more"><i class="bi bi-plus" aria-hidden="true"></i></button>
                  </span>
                }
              </div>
            }
          </div>
          <div class="sh-field"><label for="why">Why are you returning it? <small>(optional)</small></label><textarea id="why" class="sh-input" rows="2" [(ngModel)]="reason"></textarea></div>
          <p class="refund"><span>Estimated refund</span><strong>{{ refund() | rupee }}</strong></p>
          <button type="button" class="sh-btn sh-btn--block" [disabled]="!refund() || sending()" (click)="sendReturn()">@if (sending()) { <span class="sh-spin"></span> } Ask for a return</button>
        </div>
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    .page > header { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 1.25rem 2rem; margin-bottom: clamp(1.25rem, 3vw, 2rem); }
    .sh-lead { margin-top: 0.4rem; overflow-wrap: anywhere; }
    .acts { display: flex; flex-wrap: wrap; gap: 0.5rem; }
    .return + .return { margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--sh-line); }
    .return p:first-child { display: flex; justify-content: space-between; gap: 1rem; align-items: center; }
    .help { display: grid; }
    .help a { display: grid; grid-template-columns: 32px 1fr; align-items: center; gap: 0.75rem; min-height: 68px; border-top: 1px solid var(--sh-line); }
    .help i { font-size: 1.35rem; color: var(--sh-accent-text); }
    .help span { color: var(--sh-muted); overflow-wrap: anywhere; }
    .help strong { display: block; color: var(--sh-ink); font-weight: 650; }
    .help a:hover strong { color: var(--sh-accent-text); }
    .pick { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.25rem 1rem; padding-block: 0.6rem; border-top: 1px solid var(--sh-line); }
    .pick label { flex: 1 1 240px; }
    .pick img { width: 52px; height: 52px; border-radius: 12px; object-fit: cover; }
    .pick strong { display: block; font-weight: 650; line-height: 1.3; }
    .pick small { color: var(--sh-muted); }
    .refund { display: flex; justify-content: space-between; align-items: baseline; }
    .refund strong { font-family: var(--sh-display); font-size: 1.4rem; }
    @media print {
      :host(.invoicing) .page, .noprint { display: none !important; }
      .sh-scrim { position: static; display: block; padding: 0; background: none; }
      .sh-sheet { max-width: none; max-height: none; padding: 0; overflow: visible; border-radius: 0; }
    }
  `,
})
export class OrderDetailComponent {
  private readonly api = inject(OrderService);
  private readonly returnApi = inject(ReturnService);
  private readonly theme = inject(ThemeService);
  private readonly toast = inject(MatSnackBar);
  private readonly params = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });

  protected readonly words = STATUS_WORDS;
  protected readonly info = this.theme.storeInfo;
  protected readonly order = signal<OrderDto | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly cancelling = signal(false);
  protected readonly invoiceOpen = signal(false);
  protected readonly helpOpen = signal(false);
  protected readonly whatsapp = computed(() => (this.info() ? this.theme.getWhatsappLink(`Hi, I need help with order ${this.order()?.orderNumber}.`) : null));

  protected readonly returns = signal<ReturnRequest[]>([]);
  protected readonly eligibility = signal<ReturnEligibility | null>(null);
  protected readonly returnable = computed(() => (this.eligibility()?.items ?? []).filter((i) => i.returnableQuantity > 0));
  protected readonly returnOpen = signal(false);
  /** How many of each item to send back, by order item id. */
  protected readonly picked = signal<Record<string, number>>({});
  protected readonly refund = computed(() => this.returnable().reduce((sum, i) => sum + i.unitPrice * (this.picked()[i.orderItemId] ?? 0), 0));
  protected reason = '';
  protected readonly sending = signal(false);

  constructor() {
    effect(() => this.load(this.params().get('id') ?? ''));
  }

  private load(id: string): void {
    this.error.set(null);
    this.api.getById(id).subscribe({
      next: (r) => {
        if (!r.success || !r.data) return this.error.set(r.message || 'It may belong to another account.');
        this.order.set(r.data);
        this.loadReturns(r.data);
      },
      error: () => this.error.set('Check your connection and try again.'),
    });
  }

  private loadReturns(o: OrderDto): void {
    this.returnApi.getMyReturns().subscribe({ next: (all) => this.returns.set(all.filter((r) => r.orderId === o.id)), error: () => {} });
    if (o.status !== 'Delivered') return this.eligibility.set(null);
    this.returnApi.getEligibility(o.id).subscribe({ next: (e) => this.eligibility.set(e), error: () => this.eligibility.set(null) });
  }

  protected cancel(o: OrderDto): void {
    if (!confirm(`Cancel order ${o.orderNumber}?`)) return;
    this.cancelling.set(true);
    this.api.cancelOrder(o.id).subscribe({
      next: () => { this.cancelling.set(false); this.load(o.id); },
      error: () => { this.cancelling.set(false); this.say('The order could not be cancelled. Please try again.'); },
    });
  }

  protected print(): void {
    window.print();
  }

  protected openReturn(): void {
    this.picked.set({});
    this.reason = '';
    this.returnOpen.set(true);
  }

  protected pick(item: ReturnEligibleItem, quantity: number): void {
    this.picked.update((p) => ({ ...p, [item.orderItemId]: Math.max(0, quantity) }));
  }

  protected sendReturn(): void {
    const o = this.order();
    const items = Object.entries(this.picked()).filter(([, n]) => n > 0).map(([orderItemId, quantity]) => ({ orderItemId, quantity }));
    if (!o || !items.length) return;
    this.sending.set(true);
    this.returnApi.createReturn({ orderId: o.id, reason: this.reason.trim() || undefined, items }).subscribe({
      next: (r) => {
        this.sending.set(false);
        if (!r.success) return this.say(r.message || 'Your request was not sent. Please try again.');
        this.returnOpen.set(false);
        this.loadReturns(o);
        this.say('Your return request is in. You can follow it on this page.');
      },
      error: (e) => {
        this.sending.set(false);
        this.say(e?.error?.message || 'Your request was not sent. Please try again.');
      },
    });
  }

  private say(message: string): void {
    this.toast.open(message, 'Close', { duration: 5000 });
  }
}
