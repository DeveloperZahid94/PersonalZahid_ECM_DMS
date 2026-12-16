import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OrderDto } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { OrderService } from '../../../core/services/order.service';
import { STATUS_WORDS } from '../../../shared/shop/order-steps.component';
import { RupeePipe } from '../../../shared/shop/rupee.pipe';

type Tab = 'all' | 'open' | 'Delivered' | 'Cancelled';
const OPEN = ['Pending', 'Confirmed', 'Processing', 'Shipped'];

@Component({
  selector: 'app-orders',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, RupeePipe],
  template: `
    <div class="sh-wrap sh-page">
      <nav class="sh-crumbs" aria-label="Breadcrumb"><a routerLink="/shop/account">Account</a><span aria-current="page">Orders</span></nav>
      <h1 class="sh-h1">My orders</h1>

      @if (orders().length) {
        <div class="tools">
          <div class="tabs" role="group" aria-label="Show">
            @for (t of tabs(); track t.id) { <button type="button" [attr.aria-pressed]="tab() === t.id" (click)="tab.set(t.id)">{{ t.name }} <span>{{ t.count }}</span></button> }
          </div>
          <label><span class="visually-hidden">Sort by</span>
            <select #by class="sh-input" [value]="sort()" (change)="sort.set($any(by.value))">
              <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="highest">Largest first</option><option value="lowest">Smallest first</option>
            </select>
          </label>
        </div>
      }

      @if (error()) {
        <div class="sh-empty"><i class="bi bi-wifi-off" aria-hidden="true"></i><h2 class="sh-h3">Your orders did not load</h2><p>{{ error() }}</p><button type="button" class="sh-btn" (click)="load()">Try again</button></div>
      } @else if (loading() && !orders().length) {
        <div class="list">@for (n of [1, 2, 3]; track n) { <div class="sh-skel" style="height: 168px"></div> }</div>
      } @else if (!orders().length) {
        <div class="sh-empty"><img src="nuts/kashmiri-walnuts.webp" alt=""><h2 class="sh-h2">No orders yet</h2><p>Once you buy something, you can follow it from here.</p><a class="sh-btn" routerLink="/shop/products">Browse the shop</a></div>
      } @else {
        <ul class="list">
          @for (o of shown(); track o.id) {
            <li class="sh-panel">
              <a class="open" [routerLink]="['/shop/orders', o.id]" [attr.aria-label]="'Order ' + o.orderNumber"></a>
              <div class="head">
                <div><h2 class="sh-h3">{{ words[o.status] || o.status }}</h2><p class="sh-muted">{{ o.createdAt | date: 'd MMM y' }}, {{ o.orderNumber }}</p></div>
                <strong class="sh-num">{{ o.totalAmount | rupee }}</strong>
              </div>
              @if (step(o); as n) { <div class="track" aria-hidden="true">@for (i of [1, 2, 3, 4, 5]; track i) { <i [class.on]="i <= n"></i> }</div> }
              <div class="foot">
                <div class="pics">
                  @for (item of (o.items || []).slice(0, 4); track item.id) { @if (item.productImage) { <img [src]="item.productImage" [alt]="item.productName" loading="lazy"> } @else { <span class="sh-noimg"><i class="bi bi-image" aria-hidden="true"></i></span> } }
                  <span>{{ names(o) }}</span>
                </div>
                @if (canCancel(o)) { <button type="button" class="sh-btn sh-btn--bad sh-btn--sm" [disabled]="cancelling() === o.id" (click)="cancel(o)">Cancel</button> }
                <i class="bi bi-chevron-right" aria-hidden="true"></i>
              </div>
            </li>
          } @empty { <li class="sh-empty"><h2 class="sh-h3">None of these</h2><p>You have no orders in this group.</p></li> }
        </ul>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .sh-h1 { margin-bottom: clamp(1.25rem, 3vw, 2rem); }
    .tools { display: grid; gap: 0.75rem; margin-bottom: 1.5rem; }
    .tabs { display: flex; gap: 0.5rem; overflow-x: auto; scrollbar-width: none; margin-inline: calc(-1 * clamp(1rem, 4vw, 2.5rem)); padding: 3px clamp(1rem, 4vw, 2.5rem); }
    .tabs button { flex: none; min-height: 44px; padding: 0.4rem 1.1rem; border: 0; border-radius: 99px; background: var(--sh-wash); font-weight: 600; cursor: pointer; }
    .tabs button span { margin-left: 0.25rem; color: var(--sh-muted); font-variant-numeric: tabular-nums; }
    .tabs button[aria-pressed='true'] { background: var(--sh-ink); color: var(--sh-bg); }
    .tabs button[aria-pressed='true'] span { color: inherit; opacity: 0.75; }
    select.sh-input { min-height: 44px; padding-block: 0.35rem; border-radius: 99px; font-weight: 600; }
    .list { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; }
    li { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.1rem; transition: border-color 0.2s ease; }
    li:hover { border-color: var(--sh-line-2); }
    .open { position: absolute; inset: 0; border-radius: inherit; }
    .head { display: flex; justify-content: space-between; gap: 1rem; }
    .head strong { font-family: var(--sh-display); line-height: 1; font-size: 1.9rem; letter-spacing: -0.005em; }
    .head p { font-size: 0.925rem; overflow-wrap: anywhere; }
    .track { display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; }
    .track i { height: 7px; border-radius: 9px; background: var(--sh-line); }
    .track i.on { background: var(--sh-accent); }
    .foot { display: flex; align-items: center; gap: 0.75rem; }
    .pics { flex: 1; min-width: 0; display: flex; align-items: center; }
    .pics img, .pics .sh-noimg { flex: none; width: 52px; height: 52px; object-fit: cover; border-radius: 14px; border: 3px solid var(--sh-bg); background: var(--sh-wash); }
    .pics img + img { margin-left: -16px; }
    .pics > span:last-child { margin-left: 0.6rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--sh-ink-2); }
    .foot .sh-btn { position: relative; }
    @media (min-width: 900px) { .tools { grid-template-columns: 1fr 200px; } .tabs { margin: 0; padding: 0; } }
  `,
})
export class OrdersComponent implements OnInit {
  private readonly api = inject(OrderService);
  private readonly auth = inject(AuthService);

  protected readonly words = STATUS_WORDS;
  protected readonly orders = signal<OrderDto[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly cancelling = signal<string | null>(null);
  protected readonly tab = signal<Tab>('all');
  protected readonly sort = signal<'newest' | 'oldest' | 'highest' | 'lowest'>('newest');

  private readonly inTab = (o: OrderDto, t: Tab) =>
    t === 'all' || (t === 'open' ? OPEN.includes(o.status) : t === 'Cancelled' ? ['Cancelled', 'Refunded'].includes(o.status) : o.status === t);
  protected readonly tabs = computed(() =>
    ([['all', 'All'], ['open', 'On the way'], ['Delivered', 'Delivered'], ['Cancelled', 'Cancelled']] as [Tab, string][]).map(([id, name]) => ({
      id, name, count: this.orders().filter((o) => this.inTab(o, id)).length,
    })),
  );
  protected readonly shown = computed(() => {
    const date = (o: OrderDto) => +new Date(o.createdAt || 0);
    return this.orders().filter((o) => this.inTab(o, this.tab())).sort((a, b) => {
      switch (this.sort()) {
        case 'oldest': return date(a) - date(b);
        case 'highest': return b.totalAmount - a.totalAmount;
        case 'lowest': return a.totalAmount - b.totalAmount;
        default: return date(b) - date(a);
      }
    });
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    const userId = this.auth.getUserId();
    if (!userId) return this.error.set('Please sign in to see your orders.');
    this.loading.set(true);
    this.error.set(null);
    this.api.getByUser(userId).subscribe({
      next: (r) => {
        const data = r.data as unknown as { orders?: OrderDto[] } | OrderDto[];
        this.loading.set(false);
        this.orders.set(Array.isArray(data) ? data : (data?.orders ?? []));
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Check your connection and try again.');
      },
    });
  }

  /** Steps reached out of five, for orders still moving. */
  protected step(o: OrderDto): number {
    return OPEN.indexOf(o.status) + 1;
  }

  protected names(o: OrderDto): string {
    const [first, ...rest] = o.items ?? [];
    return first ? first.productName + (rest.length ? ` and ${rest.length} more` : '') : '';
  }

  protected canCancel(o: OrderDto): boolean {
    return o.status === 'Pending' || o.status === 'Confirmed';
  }

  protected cancel(o: OrderDto): void {
    if (!confirm(`Cancel order ${o.orderNumber}?`)) return;
    this.cancelling.set(o.id);
    this.api.cancelOrder(o.id).subscribe({
      next: () => { this.cancelling.set(null); this.load(); },
      error: () => { this.cancelling.set(null); alert('The order could not be cancelled. Please try again.'); },
    });
  }
}
