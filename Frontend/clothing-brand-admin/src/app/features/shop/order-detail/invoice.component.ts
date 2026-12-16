import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { OrderDto } from '../../../core/models';
import { ThemeService } from '../../../core/services/theme.service';
import { payMethod } from '../../../shared/shop/order-steps.component';
import { RupeePipe } from '../../../shared/shop/rupee.pipe';
import { TotalsComponent } from '../../../shared/shop/totals.component';

/** The bill, on screen and on paper. Seller details come from Brand Settings. */
@Component({
  selector: 'app-invoice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RupeePipe, TotalsComponent],
  template: `
    @if (order(); as o) {
      <div class="top">
        <div>
          @if (theme.getLogoUrl(); as logo) { <img [src]="logo" alt=""> }
          <p class="name">{{ theme.getBrandName() }}</p>
          @if (info(); as i) {
            <p>@if (i.storeAddress) {{{ i.storeAddress }}<br>}@if (i.supportPhone) {{{ i.supportPhone }}<br>}@if (i.supportEmail) {{{ i.supportEmail }}<br>}@if (i.businessRegistrationNumber) {Registration {{ i.businessRegistrationNumber }}}</p>
          }
        </div>
        <div class="right"><h2 class="sh-h2">Invoice</h2><p>INV-{{ o.orderNumber }}<br>{{ o.createdAt | date: 'd MMMM y' }}</p></div>
      </div>
      <div class="who">
        <div><h3>Billed and delivered to</h3><p>{{ o.shippingAddress.fullName }}<br>{{ o.shippingAddress.addressLine1 }}@if (o.shippingAddress.addressLine2) {<br>{{ o.shippingAddress.addressLine2 }}}<br>{{ o.shippingAddress.city }}, {{ o.shippingAddress.state }} {{ o.shippingAddress.postalCode }}@if (o.shippingAddress.phone) {<br>{{ o.shippingAddress.phone }}}</p></div>
        <div><h3>Payment</h3><p>{{ payMethod(o.paymentMethod) }}<br>{{ o.paymentStatus }}</p></div>
      </div>
      <table>
        <thead><tr><th>Item</th><th class="num">Qty</th><th class="num each">Each</th><th class="num">Amount</th></tr></thead>
        <tbody>
          @for (item of o.items || []; track item.id) {
            <tr><td>{{ item.productName }}<small>{{ item.size ? item.size + ', ' : '' }}{{ item.productSku }}</small></td><td class="num">{{ item.quantity }}</td><td class="num each">{{ item.unitPrice | rupee }}</td><td class="num">{{ item.totalPrice || item.unitPrice * item.quantity | rupee }}</td></tr>
          }
        </tbody>
      </table>
      <app-totals [subtotal]="o.subtotal || 0" [delivery]="o.shippingAmount || 0" [taxes]="[{ label: 'GST', amount: o.taxAmount || 0 }]" [discount]="o.discountAmount || 0" [total]="o.totalAmount || 0" />
    }
  `,
  styles: `
    @page { margin: 16mm; }
    :host { display: grid; gap: 1.75rem; font-size: 0.95rem; }
    .top, .who { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 1.25rem 2rem; }
    img { height: 44px; margin-bottom: 0.5rem; }
    .name { font-family: var(--sh-display); font-size: 1.5rem; font-weight: 850; letter-spacing: -0.005em; color: var(--sh-accent-text); }
    .top p, .who p { color: var(--sh-ink-2); overflow-wrap: anywhere; }
    h3 { margin-bottom: 0.25rem; font-family: var(--sh-body); font-size: 0.95rem; letter-spacing: 0; }
    @media (min-width: 560px) { .right { text-align: right; } }
    table { width: 100%; border-collapse: collapse; }
    th { padding: 0.5rem 0; border-bottom: 2px solid var(--sh-ink); text-align: left; font-weight: 650; }
    td { padding: 0.75rem 0; border-bottom: 1px solid var(--sh-line); vertical-align: top; }
    small { display: block; color: var(--sh-muted); }
    .num { padding-left: 0.75rem; text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    @media (max-width: 479.98px) { .each { display: none; } }
    app-totals { width: 100%; max-width: 320px; margin-left: auto; }
  `,
})
export class InvoiceComponent {
  readonly order = input.required<OrderDto>();
  protected readonly theme = inject(ThemeService);
  protected readonly info = this.theme.storeInfo;
  protected readonly payMethod = payMethod;
}
