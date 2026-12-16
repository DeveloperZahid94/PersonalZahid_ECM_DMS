import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { OrderDto } from '../../core/models';
import { OrderStepsComponent, payMethod } from './order-steps.component';
import { RupeePipe } from './rupee.pipe';
import { tintOf } from './tint';
import { TotalsComponent } from './totals.component';

/** Progress, items, address and sums of one order. Used by My orders and by guest tracking. */
@Component({
  selector: 'app-order-body',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OrderStepsComponent, RupeePipe, TotalsComponent],
  template: `
    @if (order(); as o) {
      @if (o.status === 'Cancelled') {
        <p class="sh-note sh-note--bad"><i class="bi bi-x-circle" aria-hidden="true"></i><span>This order was cancelled. If you had already paid, the money goes back to the way you paid.</span></p>
      } @else if (o.status === 'Refunded') {
        <p class="sh-note sh-note--ok"><i class="bi bi-arrow-return-left" aria-hidden="true"></i><span>This order was refunded to the way you paid.</span></p>
      } @else {
        <section class="sh-panel" aria-label="Progress"><app-order-steps [order]="o" /></section>
      }
      <ng-content />
      <div class="sh-split">
        <div class="sh-stack">
          <section class="sh-panel" aria-labelledby="items-title">
            <h2 id="items-title" class="sh-h3">{{ count() }} {{ count() === 1 ? 'item' : 'items' }}</h2>
            @for (item of o.items || []; track item.id) {
              <div class="sh-line" [class]="tint(item.productName)">
                @if (item.productImage) { <img [src]="item.productImage" alt=""> } @else { <span class="sh-noimg"><i class="bi bi-image" aria-hidden="true"></i></span> }
                <div><p class="name">{{ item.productName }}</p><p class="meta">@if (item.size || item.color) { {{ item.size }}{{ item.size && item.color ? ', ' : '' }}{{ item.color }}, }{{ item.quantity }} × {{ item.unitPrice | rupee }}</p></div>
                <p class="price">{{ item.totalPrice || item.unitPrice * item.quantity | rupee }}</p>
              </div>
            }
          </section>
          @if (o.notes) { <section class="sh-panel"><h2 class="sh-h3">Your note</h2><p>{{ o.notes }}</p></section> }
        </div>
        <aside class="sh-stack">
          <section class="sh-panel sh-panel--wash" aria-label="Payment">
            <app-totals [subtotal]="o.subtotal || 0" [delivery]="o.shippingAmount || 0" [taxes]="[{ label: 'GST', amount: o.taxAmount || 0 }]" [discount]="o.discountAmount || 0" [total]="o.totalAmount || 0" />
            <p class="pay"><span>{{ payMethod(o.paymentMethod) }}</span><span class="sh-status" [class]="o.paymentStatus.toLowerCase()">{{ payWords[o.paymentStatus] || o.paymentStatus }}</span></p>
          </section>
          @if (o.shippingAddress; as a) {
            <section class="sh-panel">
              <h2 class="sh-h3">Delivering to</h2>
              <address><strong>{{ a.fullName }}</strong>{{ a.addressLine1 }}@if (a.addressLine2) {<br>{{ a.addressLine2 }}}<br>{{ a.city }}, {{ a.state }} {{ a.postalCode }}@if (a.phone) {<br>{{ a.phone }}}</address>
            </section>
          }
        </aside>
      </div>
    }
  `,
  styles: `
    :host { display: grid; gap: 1rem; }
    .sh-split { gap: 1rem; }
    .sh-line:last-child { padding-bottom: 0; }
    .sh-line:first-of-type { padding-top: 0; }
    .pay { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-top: 1.25rem; padding-top: 1rem; border-top: 1px solid var(--sh-line-2); font-weight: 600; }
    address { margin: 0; font-style: normal; line-height: 1.6; color: var(--sh-ink-2); overflow-wrap: anywhere; }
    address strong { display: block; color: var(--sh-ink); }
  `,
})
export class OrderBodyComponent {
  readonly order = input.required<OrderDto>();
  protected readonly count = computed(() => (this.order().items ?? []).reduce((n, i) => n + i.quantity, 0));
  protected readonly tint = (name: string) => tintOf(name);
  protected readonly payMethod = payMethod;
  protected readonly payWords: Record<string, string> = { Pending: 'Not paid yet' };
}
